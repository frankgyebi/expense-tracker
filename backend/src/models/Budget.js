'use strict';
const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, required: true, trim: true, maxlength: 40 },
    /** 'YYYY-MM' for a one-off month budget, or null for a recurring monthly budget. */
    month: { type: String, default: null, match: /^\d{4}-\d{2}$/ },
    limit: { type: Number, required: true, min: 1 }, // minor units
  },
  { timestamps: true }
);

// One budget per category per month (and one recurring budget per category).
budgetSchema.index({ user: 1, category: 1, month: 1 }, { unique: true });

budgetSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    ret.user = ret.user?.toString();
    delete ret._id; delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Budget', budgetSchema);
