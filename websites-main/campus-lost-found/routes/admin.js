const router = require('express').Router();
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const User = require('../models/User');
const { auth, adminOnly, wrap } = require('../middleware/auth');

router.use(auth, adminOnly);

router.get('/stats', wrap(async (req, res) => {
  const [totalItems, lost, found, open, claimed, returned, totalClaims, pendingClaims, users, byCategory] = await Promise.all([
    Item.countDocuments(), Item.countDocuments({ type: 'lost' }), Item.countDocuments({ type: 'found' }),
    Item.countDocuments({ status: 'open' }), Item.countDocuments({ status: 'claimed' }), Item.countDocuments({ status: 'returned' }),
    Claim.countDocuments(), Claim.countDocuments({ status: 'pending' }), User.countDocuments(),
    Item.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }])
  ]);
  res.json({ totalItems, lost, found, open, claimed, returned, totalClaims, pendingClaims, users, byCategory });
}));

router.get('/claims', wrap(async (req, res) =>
  res.json(await Claim.find().sort({ createdAt: -1 }).populate('item', 'title').populate('claimant', 'name email'))));

module.exports = router;
