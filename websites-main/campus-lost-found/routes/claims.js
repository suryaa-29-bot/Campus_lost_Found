const router = require('express').Router();
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { auth, wrap } = require('../middleware/auth');

// Submit a claim
router.post('/', auth, wrap(async (req, res) => {
  const message = String(req.body.message || '').trim();
  if (message.length < 5) return res.status(400).json({ message: 'Explain your claim in at least 5 characters' });
  const item = await Item.findById(req.body.itemId);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (item.status !== 'open') return res.status(400).json({ message: 'Item is no longer open for claims' });
  if (String(item.owner) === String(req.user._id)) return res.status(400).json({ message: 'You cannot claim your own listing' });
  if (await Claim.findOne({ item: item._id, claimant: req.user._id, status: 'pending' }))
    return res.status(409).json({ message: 'You already have a pending claim on this item' });
  res.status(201).json(await Claim.create({ item: item._id, claimant: req.user._id, message }));
}));

router.get('/mine', auth, wrap(async (req, res) =>
  res.json(await Claim.find({ claimant: req.user._id }).sort({ createdAt: -1 }).populate('item', 'title type'))));

router.get('/received', auth, wrap(async (req, res) => {
  const ids = (await Item.find({ owner: req.user._id }).select('_id')).map(i => i._id);
  res.json(await Claim.find({ item: { $in: ids } }).sort({ createdAt: -1 })
    .populate('item', 'title').populate('claimant', 'name email'));
}));

router.get('/item/:itemId', auth, wrap(async (req, res) => {
  const item = await Item.findById(req.params.itemId);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (req.user.role !== 'admin' && String(item.owner) !== String(req.user._id))
    return res.status(403).json({ message: 'Not allowed' });
  res.json(await Claim.find({ item: item._id }).sort({ createdAt: -1 }).populate('claimant', 'name email'));
}));

// Approve / reject (item owner or admin)
router.patch('/:id', auth, wrap(async (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Status must be approved or rejected' });
  const claim = await Claim.findById(req.params.id);
  if (!claim) return res.status(404).json({ message: 'Claim not found' });
  const item = await Item.findById(claim.item);
  if (req.user.role !== 'admin' && String(item.owner) !== String(req.user._id))
    return res.status(403).json({ message: 'Only the item owner or an admin can review claims' });
  claim.status = status;
  await claim.save();
  if (status === 'approved') {
    item.status = 'claimed';
    await item.save();
    await Claim.updateMany({ item: item._id, _id: { $ne: claim._id }, status: 'pending' }, { status: 'rejected' });
  }
  res.json(claim);
}));

router.delete('/:id', auth, wrap(async (req, res) => {
  const claim = await Claim.findById(req.params.id);
  if (!claim) return res.status(404).json({ message: 'Claim not found' });
  if (String(claim.claimant) !== String(req.user._id)) return res.status(403).json({ message: 'Not allowed' });
  if (claim.status !== 'pending') return res.status(400).json({ message: 'Only pending claims can be withdrawn' });
  await claim.deleteOne();
  res.json({ message: 'Claim withdrawn' });
}));

module.exports = router;
