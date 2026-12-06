const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { auth, wrap } = require('../middleware/auth');

const dir = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(dir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: dir,
    filename: (req, f, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(f.originalname).toLowerCase())
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, f, cb) => /^image\/(png|jpe?g|gif|webp)$/.test(f.mimetype) ? cb(null, true) : cb(Object.assign(new Error('Only image files are allowed'), { status: 400 }))
});
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function validate(b, partial = false) {
  const need = (k, max) => (!partial || b[k] !== undefined) && (!b[k] || String(b[k]).trim().length < 2 || String(b[k]).length > max);
  if (!partial && !['lost', 'found'].includes(b.type)) return 'Type must be lost or found';
  if (need('title', 80)) return 'Item name is required (2-80 characters)';
  if (need('description', 500)) return 'Description is required (2-500 characters)';
  if (need('location', 80)) return 'Location is required';
  if ((!partial || b.category !== undefined) && !Item.CATEGORIES.includes(b.category)) return 'Invalid category';
  if ((!partial || b.date !== undefined) && (isNaN(new Date(b.date)) || new Date(b.date) > new Date(Date.now() + 864e5))) return 'Enter a valid date (not in the future)';
  return null;
}
const canEdit = (item, user) => user.role === 'admin' || String(item.owner) === String(user._id);

// Search + filter + sort (public)
router.get('/', wrap(async (req, res) => {
  const { q, category, location, type, status, sort } = req.query;
  const f = {};
  if (['lost', 'found'].includes(type)) f.type = type;
  if (category) f.category = String(category);
  if (status) f.status = String(status);
  if (location) f.location = new RegExp(esc(location), 'i');
  if (q) { const r = new RegExp(esc(q), 'i'); f.$or = [{ title: r }, { description: r }]; }
  const order = { date_desc: { date: -1 }, date_asc: { date: 1 } }[sort] || { createdAt: -1 };
  const limit = Math.min(parseInt(req.query.limit) || 30, 100);
  res.json(await Item.find(f).sort(order).limit(limit).populate('owner', 'name'));
}));

// CUSTOM FEATURE: duplicate-item alert (matches opposite-type, open items with similar title)
router.get('/duplicates', wrap(async (req, res) => {
  const words = String(req.query.title || '').toLowerCase().split(/\W+/).filter(w => w.length > 2).slice(0, 6);
  if (!words.length) return res.json([]);
  const f = { status: 'open', $or: words.map(w => ({ title: new RegExp(esc(w), 'i') })) };
  if (['lost', 'found'].includes(req.query.type)) f.type = req.query.type === 'lost' ? 'found' : 'lost';
  if (req.query.category) f.category = String(req.query.category);
  res.json(await Item.find(f).sort({ createdAt: -1 }).limit(5).select('title type location date'));
}));

router.get('/mine', auth, wrap(async (req, res) =>
  res.json(await Item.find({ owner: req.user._id }).sort({ createdAt: -1 }))));

router.get('/:id', wrap(async (req, res) => {
  const item = await Item.findById(req.params.id).populate('owner', 'name');
  if (!item) return res.status(404).json({ message: 'Item not found' });
  res.json(item);
}));

router.post('/', auth, upload.single('image'), wrap(async (req, res) => {
  const err = validate(req.body);
  if (err) return res.status(400).json({ message: err });
  const { type, title, category, description, location, date } = req.body;
  const item = await Item.create({
    type, title: title.trim(), category, description: description.trim(), location: location.trim(), date,
    imageUrl: req.file ? '/uploads/' + req.file.filename : '', owner: req.user._id
  });
  res.status(201).json(item);
}));

router.put('/:id', auth, wrap(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (!canEdit(item, req.user)) return res.status(403).json({ message: 'Not allowed' });
  const err = validate(req.body, true);
  if (err) return res.status(400).json({ message: err });
  if (req.body.status !== undefined && !['open', 'claimed', 'returned'].includes(req.body.status))
    return res.status(400).json({ message: 'Invalid status' });
  for (const k of ['title', 'category', 'description', 'location', 'date', 'status'])
    if (req.body[k] !== undefined) item[k] = req.body[k];
  await item.save();
  res.json(item);
}));

router.delete('/:id', auth, wrap(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  if (!canEdit(item, req.user)) return res.status(403).json({ message: 'Not allowed' });
  await Claim.deleteMany({ item: item._id });
  await item.deleteOne();
  res.json({ message: 'Item deleted' });
}));

module.exports = router;
