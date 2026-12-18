'use strict';
const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const monthKey = z.string().regex(/^\d{4}-\d{2}$/, 'Expected format YYYY-MM');
/** Money arrives as a decimal string/number and is stored as integer minor units. */
const money = z.coerce.number().positive('Amount must be greater than zero').max(1e11)
  .transform((n) => Math.round(n * 100));

const authSchemas = {
  register: z.object({
    name: z.string().trim().min(2, 'Name is too short').max(80),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters').max(128),
    currency: z.string().trim().length(3).toUpperCase().optional(),
  }),
  login: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
};

const transactionSchemas = {
  create: z.object({
    type: z.enum(['income', 'expense']),
    amount: money,
    category: z.string().trim().min(1, 'Pick a category').max(40),
    note: z.string().trim().max(200).optional().default(''),
    date: z.coerce.date({ invalid_type_error: 'Enter a valid date' }),
    method: z.enum(['cash', 'card', 'mobile-money', 'bank', 'other']).optional().default('other'),
  }),
  update: z.object({
    type: z.enum(['income', 'expense']).optional(),
    amount: money.optional(),
    category: z.string().trim().min(1).max(40).optional(),
    note: z.string().trim().max(200).optional(),
    date: z.coerce.date().optional(),
    method: z.enum(['cash', 'card', 'mobile-money', 'bank', 'other']).optional(),
  }).refine((o) => Object.keys(o).length > 0, { message: 'Nothing to update' }),
  list: z.object({
    q: z.string().trim().max(80).optional(),
    type: z.enum(['income', 'expense']).optional(),
    category: z.string().trim().max(40).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    min: z.coerce.number().nonnegative().optional(),
    max: z.coerce.number().nonnegative().optional(),
    sort: z.enum(['date', '-date', 'amount', '-amount']).optional().default('-date'),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
  idParam: z.object({ id: objectId }),
};

const budgetSchemas = {
  upsert: z.object({
    category: z.string().trim().min(1, 'Pick a category').max(40),
    limit: money,
    month: monthKey.nullable().optional().default(null),
  }),
  list: z.object({ month: monthKey.optional() }),
  idParam: z.object({ id: objectId }),
};

const reportSchemas = {
  monthly: z.object({ month: monthKey.optional() }),
  weekly: z.object({ date: z.coerce.date().optional() }),
  trend: z.object({ months: z.coerce.number().int().min(2).max(24).optional().default(6) }),
};

module.exports = { authSchemas, transactionSchemas, budgetSchemas, reportSchemas, objectId, monthKey };
