'use strict';
const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['income', 'expense'], required: true },
    // Stored in minor units (pesewas/cents) so arithmetic never hits float drift.
    amount: { type: Number, required: true, min: 1 },
    category: { type: String, required: true, trim: true, maxlength: 40 },
    note: { type: String, trim: true, maxlength: 200, default: '' },
    date: { type: Date, required: true },
    method: { type: String, enum: ['cash', 'card', 'mobile-money', 'bank', 'other'], default: 'other' },
  },
  { timestamps: true }
);

// Listing + reporting is always scoped to one user and ordered by date.
transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1, date: -1 });

transactionSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    ret.user = ret.user?.toString();
    delete ret._id; delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Transaction', transactionSchema);
