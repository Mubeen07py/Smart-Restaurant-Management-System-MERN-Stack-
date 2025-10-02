const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  transactionId: {
    type: String,
    unique: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  amount: {
    type: Number,
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['Income', 'Expense', 'Transfer'],
    default: 'Expense'
  },
  category: {
    type: String,
    enum: [
      'Food', 'Utilities', 'Rent', 'Salaries', 'Inventory', 
      'Sales', 'Marketing', 'Maintenance', 'Equipment', 
      'Taxes', 'Insurance', 'Other'
    ],
    default: 'Other'
  },
  account: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: true
  },
  toAccount: { // For transfers between accounts
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account'
  },
  paymentMethod: {
    type: String,
    enum: ['Cash', 'Bank Transfer', 'Credit Card', 'Check', 'Other'],
    default: 'Cash'
  },
  reference: {
    type: String,
    trim: true
  },
  attachments: [{
    name: String,
    path: String,
    mimeType: String
  }],
  notes: {
    type: String,
    trim: true
  },
  relatedOrder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

// Generate transaction ID before saving
transactionSchema.pre('save', async function(next) {
  if (!this.transactionId) {
    const prefix = this.type === 'Income' ? 'INC' : 
                  this.type === 'Expense' ? 'EXP' : 'TRF';
    const randomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.transactionId = `${prefix}-${randomCode}-${Date.now().toString().slice(-4)}`;
  }
  next();
});

module.exports = mongoose.model('Transaction', transactionSchema); 