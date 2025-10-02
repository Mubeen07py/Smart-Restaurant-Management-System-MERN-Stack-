const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  accountNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  type: {
    type: String,
    required: true,
    enum: ['Cash', 'Bank', 'Credit Card', 'Savings', 'Expense', 'Income', 'Other'],
    default: 'Cash'
  },
  balance: {
    type: Number,
    default: 0
  },
  description: {
    type: String,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

// Generate account number before saving if not provided
accountSchema.pre('save', async function (next) {
  if (!this.accountNumber) {
    const randomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.accountNumber = `ACC-${randomCode}-${Date.now().toString().slice(-4)}`;
  }
  next();
});

module.exports = mongoose.model('Account', accountSchema); 