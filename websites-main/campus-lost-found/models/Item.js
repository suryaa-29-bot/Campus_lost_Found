const mongoose = require('mongoose');
const CATEGORIES = ['Electronics', 'Books', 'ID Cards', 'Keys', 'Clothing', 'Bags', 'Accessories', 'Other'];
const schema = new mongoose.Schema({
  type: { type: String, enum: ['lost', 'found'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, enum: CATEGORIES, required: true },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  location: { type: String, required: true, trim: true, maxlength: 80 },
  date: { type: Date, required: true },
  imageUrl: { type: String, default: '' },
  status: { type: String, enum: ['open', 'claimed', 'returned'], default: 'open' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
schema.index({ title: 'text', description: 'text' });
module.exports = mongoose.model('Item', schema);
module.exports.CATEGORIES = CATEGORIES;
