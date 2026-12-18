'use strict';
/**
 * Seeds a demo account with ~6 months of realistic activity.
 *   npm run seed            -> demo@ledger.test / demo12345
 * Re-running replaces the demo account's data only; other users are untouched.
 */
const { connectDatabase, disconnectDatabase } = require('../config/db');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');

const EMAIL = 'demo@ledger.test';
const PASSWORD = 'demo12345';

const EXPENSES = [
  ['Groceries', 4000, 18000, ['Market run', 'Weekly shop', 'Fruit and veg']],
  ['Transport', 1000, 6000, ['Trotro fare', 'Fuel', 'Ride share']],
  ['Rent', 120000, 120000, ['Monthly rent']],
  ['Utilities', 6000, 22000, ['Electricity top-up', 'Water bill', 'Internet']],
  ['Eating out', 2500, 14000, ['Lunch', 'Dinner with friends', 'Coffee']],
  ['Health', 3000, 25000, ['Pharmacy', 'Clinic visit']],
  ['Entertainment', 2000, 12000, ['Cinema', 'Streaming', 'Concert']],
  ['Education', 5000, 40000, ['Online course', 'Textbooks']],
];
const INCOMES = [
  ['Salary', 320000, 320000, ['Monthly salary']],
  ['Freelance', 20000, 90000, ['Client project', 'Design work']],
];

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

(async () => {
  await connectDatabase();

  let user = await User.findOne({ email: EMAIL });
  if (!user) {
    user = await User.create({
      name: 'Demo User', email: EMAIL, currency: 'GHS',
      passwordHash: await User.hashPassword(PASSWORD),
    });
    console.log('[seed] created demo user');
  }

  await Transaction.deleteMany({ user: user._id });
  await Budget.deleteMany({ user: user._id });

  const docs = [];
  const now = new Date();
  for (let back = 5; back >= 0; back -= 1) {
    const base = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const lastDay = back === 0 ? now.getDate() : daysInMonth;

    INCOMES.forEach(([category, min, max, notes]) => {
      if (category === 'Freelance' && Math.random() < 0.35) return;
      docs.push({
        user: user._id, type: 'income', category, amount: randInt(min, max),
        note: pick(notes), method: 'bank',
        date: new Date(base.getFullYear(), base.getMonth(), Math.min(randInt(1, 5), lastDay)),
      });
    });

    const count = randInt(22, 34);
    for (let i = 0; i < count; i += 1) {
      const [category, min, max, notes] = pick(EXPENSES);
      if (category === 'Rent' && docs.some((d) => d.category === 'Rent' && d.date.getMonth() === base.getMonth())) continue;
      docs.push({
        user: user._id, type: 'expense', category, amount: randInt(min, max),
        note: pick(notes), method: pick(['cash', 'card', 'mobile-money', 'bank', 'other']),
        date: new Date(base.getFullYear(), base.getMonth(), randInt(1, lastDay)),
      });
    }
  }
  await Transaction.insertMany(docs);

  await Budget.insertMany([
    { user: user._id, category: 'Groceries', limit: 90000, month: null },
    { user: user._id, category: 'Transport', limit: 45000, month: null },
    { user: user._id, category: 'Eating out', limit: 40000, month: null },
    { user: user._id, category: 'Utilities', limit: 60000, month: null },
  ]);

  console.log(`[seed] ${docs.length} transactions and 4 budgets created`);
  console.log(`[seed] sign in with ${EMAIL} / ${PASSWORD}`);
  await disconnectDatabase();
  process.exit(0);
})().catch((err) => { console.error('[seed] failed:', err); process.exit(1); });
