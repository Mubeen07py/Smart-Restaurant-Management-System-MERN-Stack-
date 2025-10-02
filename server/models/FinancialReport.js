const mongoose = require('mongoose');

const financialReportSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  reportId: {
    type: String,
    unique: true
  },
  type: {
    type: String,
    required: true,
    enum: ['Income Statement', 'Balance Sheet', 'Cash Flow', 'Sales', 'Expense', 'Custom'],
    default: 'Income Statement'
  },
  period: {
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date, 
      required: true
    }
  },
  data: {
    type: mongoose.Schema.Types.Mixed
  },
  summary: {
    totalRevenue: Number,
    totalExpenses: Number,
    netProfit: Number,
    taxAmount: Number
  },
  generatedFilePath: {
    type: String
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  notes: {
    type: String
  },
  status: {
    type: String,
    enum: ['Draft', 'Final', 'Archived'],
    default: 'Draft'
  }
}, { timestamps: true });

// Generate report ID before saving
financialReportSchema.pre('save', async function(next) {
  if (!this.reportId) {
    const date = new Date();
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const randomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.reportId = `FIN-${year}${month}-${randomCode}`;
  }
  next();
});

module.exports = mongoose.model('FinancialReport', financialReportSchema); 