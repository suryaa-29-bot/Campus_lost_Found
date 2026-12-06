require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Item = require('./models/Item');
const Claim = require('./models/Claim');

const daysAgo = n => new Date(Date.now() - n * 864e5);
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const mk = async (name, email, password, role) =>
    (await User.findOne({ email })) || User.create({ name, email, password: await bcrypt.hash(password, 10), role });
  const admin = await mk('Campus Admin', 'admin@sai.edu', 'Admin@123', 'admin');
  const stu = await mk('Demo Student', 'student@sai.edu', 'Student@123', 'user');
  const stu2 = await mk('Priya Nair', 'priya@sai.edu', 'Student@123', 'user');
  await Item.deleteMany({}); await Claim.deleteMany({});
  const rows = [
    ['lost', 'Black Dell Laptop Bag', 'Bags', 'Black bag with a Dell laptop and charger inside.', 'Library', 1, 'open', stu],
    ['found', 'Blue Water Bottle', 'Accessories', 'Steel bottle with a sticker of a mountain.', 'Cafeteria', 2, 'open', stu2],
    ['lost', 'Student ID Card', 'ID Cards', 'ID card in a red lanyard, name starts with R.', 'Main Gate', 3, 'open', stu],
    ['found', 'Casio Scientific Calculator', 'Electronics', 'FX-991EX found on a desk after the exam.', 'Block A - Room 204', 4, 'open', stu2],
    ['lost', 'Bike Key with Keychain', 'Keys', 'Honda key with a football keychain.', 'Parking Lot', 5, 'open', stu],
    ['found', 'Grey Hoodie', 'Clothing', 'Medium grey hoodie left on a bench.', 'Sports Ground', 6, 'open', admin],
    ['lost', 'Data Structures Textbook', 'Books', 'Textbook with handwritten notes on the first page.', 'Block B - Room 110', 7, 'claimed', stu2],
    ['found', 'AirPods Case', 'Electronics', 'White AirPods charging case, no earbuds.', 'Library', 8, 'open', stu],
    ['lost', 'Prescription Glasses', 'Accessories', 'Black rectangular frame in a brown case.', 'Auditorium', 9, 'open', stu2],
    ['found', 'Umbrella', 'Other', 'Large black umbrella with wooden handle.', 'Block C Entrance', 10, 'returned', admin],
    ['lost', 'Wired Earphones', 'Electronics', 'White earphones wrapped in a small pouch.', 'Bus Stop', 11, 'open', stu],
    ['found', 'Set of Three Keys', 'Keys', 'Three keys on a steel ring with a red tag.', 'Hostel Lobby', 12, 'open', stu2]
  ];
  const items = await Item.insertMany(rows.map(([type, title, category, description, location, d, status, o]) =>
    ({ type, title, category, description, location, date: daysAgo(d), status, owner: o._id })));
  await Claim.create({ item: items[1]._id, claimant: stu._id, message: 'This is mine, it has a mountain sticker and a dent at the base.' });
  await Claim.create({ item: items[6]._id, claimant: stu._id, message: 'My name is written inside the cover.', status: 'approved' });
  console.log(`Seeded ${items.length} items.\nAdmin: admin@sai.edu / Admin@123\nStudent: student@sai.edu / Student@123`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
