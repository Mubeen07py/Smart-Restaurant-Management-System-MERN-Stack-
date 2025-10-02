const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const FinancialReport = require('../../models/FinancialReport');
const Transaction = require('../../models/Transaction');
const Account = require('../../models/Account');
const Order = require('../../models/Order');
const { authMiddleware } = require('../../middleware/auth');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Helper to format currency
const formatCurrency = (amount) => {
  return `Rs. ${parseFloat(amount).toFixed(2)}`;
};

// Helper to generate PDF report
const generatePDF = async (report, filePath) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filePath);
      
      // Handle stream error
      stream.on('error', (err) => {
        console.error('PDF write stream error:', err);
        reject(err);
      });
      
      // When PDF is completed
      doc.on('end', () => {
        resolve(filePath);
      });
      
      // Pipe PDF to file
      doc.pipe(stream);
      
      // Add header
      doc.fontSize(20).text('RASAPIYASA Restaurant', { align: 'center' });
      doc.fontSize(16).text(report.title, { align: 'center' });
      doc.moveDown();
      
      // Add report details
      doc.fontSize(12).text(`Report ID: ${report.reportId}`);
      doc.text(`Period: ${new Date(report.period.startDate).toLocaleDateString()} to ${new Date(report.period.endDate).toLocaleDateString()}`);
      doc.text(`Generated: ${new Date().toLocaleString()}`);
      doc.moveDown();
      
      // Add report data based on report type
      if (report.type === 'Income Statement') {
        // Income section
        doc.fontSize(14).text('REVENUE', { underline: true });
        doc.moveDown(0.5);
        
        let totalRevenue = 0;
        if (report.data.revenue) {
          Object.entries(report.data.revenue).forEach(([category, amount]) => {
            doc.fontSize(12).text(`${category}: ${formatCurrency(amount)}`, { indent: 20 });
            totalRevenue += parseFloat(amount);
          });
        }
        
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Total Revenue: ${formatCurrency(totalRevenue)}`, { bold: true });
        doc.moveDown();
        
        // Expenses section
        doc.fontSize(14).text('EXPENSES', { underline: true });
        doc.moveDown(0.5);
        
        let totalExpenses = 0;
        if (report.data.expenses) {
          Object.entries(report.data.expenses).forEach(([category, amount]) => {
            doc.fontSize(12).text(`${category}: ${formatCurrency(amount)}`, { indent: 20 });
            totalExpenses += parseFloat(amount);
          });
        }
        
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Total Expenses: ${formatCurrency(totalExpenses)}`, { bold: true });
        doc.moveDown();
        
        // Summary section
        const netProfit = totalRevenue - totalExpenses;
        doc.fontSize(14).text('SUMMARY', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Total Revenue: ${formatCurrency(totalRevenue)}`);
        doc.fontSize(12).text(`Total Expenses: ${formatCurrency(totalExpenses)}`);
        doc.fontSize(12).text(`Net Profit/Loss: ${formatCurrency(netProfit)}`, { bold: true });
      } else if (report.type === 'Cash Flow') {
        // Cash flow statement
        doc.fontSize(14).text('CASH INFLOWS', { underline: true });
        doc.moveDown(0.5);
        
        let totalInflow = 0;
        if (report.data.inflows) {
          Object.entries(report.data.inflows).forEach(([source, amount]) => {
            doc.fontSize(12).text(`${source}: ${formatCurrency(amount)}`, { indent: 20 });
            totalInflow += parseFloat(amount);
          });
        }
        
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Total Cash Inflow: ${formatCurrency(totalInflow)}`, { bold: true });
        doc.moveDown();
        
        // Cash outflows
        doc.fontSize(14).text('CASH OUTFLOWS', { underline: true });
        doc.moveDown(0.5);
        
        let totalOutflow = 0;
        if (report.data.outflows) {
          Object.entries(report.data.outflows).forEach(([usage, amount]) => {
            doc.fontSize(12).text(`${usage}: ${formatCurrency(amount)}`, { indent: 20 });
            totalOutflow += parseFloat(amount);
          });
        }
        
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Total Cash Outflow: ${formatCurrency(totalOutflow)}`, { bold: true });
        doc.moveDown();
        
        // Net cash flow
        const netCashFlow = totalInflow - totalOutflow;
        doc.fontSize(14).text('NET CASH FLOW', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(12).text(`Net Cash Flow: ${formatCurrency(netCashFlow)}`, { bold: true });
      }
      
      // Add notes if present
      if (report.notes) {
        doc.moveDown();
        doc.fontSize(14).text('NOTES', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(12).text(report.notes);
      }
      
      // Add footer
      doc.moveDown(2);
      doc.fontSize(10).text('RASAPIYASA Restaurant - Financial Report', { align: 'center', color: 'gray' });
      doc.text(`Generated on ${new Date().toLocaleString()}`, { align: 'center', color: 'gray' });
      
      // Finalize PDF
      doc.end();
    } catch (error) {
      console.error('Error generating PDF:', error);
      reject(error);
    }
  });
};

// @route   GET /api/admin/finance-reports
// @desc    Get all financial reports
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const reports = await FinancialReport.find()
      .sort({ createdAt: -1 })
      .populate('generatedBy', 'name');
    
    res.json(reports);
  } catch (error) {
    console.error('Error fetching financial reports:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/finance-reports/:id
// @desc    Get financial report by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const report = await FinancialReport.findById(req.params.id)
      .populate('generatedBy', 'name');
    
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    
    res.json(report);
  } catch (error) {
    console.error('Error fetching financial report:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/finance-reports/generate
// @desc    Generate a new financial report
// @access  Private (Admin)
router.post('/generate', async (req, res) => {
  try {
    const { 
      title, type, startDate, endDate, notes
    } = req.body;
    
    // Validation
    if (!title || !type || !startDate || !endDate) {
      return res.status(400).json({ 
        message: 'Please provide title, report type, start date, and end date' 
      });
    }
    
    // Parse dates
    const parsedStartDate = new Date(startDate);
    const parsedEndDate = new Date(endDate);
    parsedEndDate.setHours(23, 59, 59, 999); // End of day
    
    // Ensure end date is after start date
    if (parsedEndDate < parsedStartDate) {
      return res.status(400).json({ message: 'End date must be after start date' });
    }
    
    // Prepare report data structure
    let reportData = {};
    let summary = {
      totalRevenue: 0,
      totalExpenses: 0,
      netProfit: 0
    };
    
    // Gather data based on report type
    if (type === 'Income Statement') {
      // Get transactions for the period
      const transactions = await Transaction.find({
        date: { $gte: parsedStartDate, $lte: parsedEndDate }
      });
      
      // Get sales from orders
      const orders = await Order.find({
        createdAt: { $gte: parsedStartDate, $lte: parsedEndDate }
      });
      
      // Prepare data structure
      reportData = {
        revenue: {},
        expenses: {}
      };
      
      // Process transactions for revenue and expenses
      transactions.forEach(transaction => {
        if (transaction.type === 'Income') {
          // Add to revenue
          const category = transaction.category || 'Other';
          reportData.revenue[category] = (reportData.revenue[category] || 0) + transaction.amount;
          summary.totalRevenue += transaction.amount;
        } else if (transaction.type === 'Expense') {
          // Add to expenses
          const category = transaction.category || 'Other';
          reportData.expenses[category] = (reportData.expenses[category] || 0) + transaction.amount;
          summary.totalExpenses += transaction.amount;
        }
      });
      
      // Add sales from orders if not already counted in transactions
      const salesFromTransactions = Object.values(reportData.revenue).reduce((sum, val) => sum + val, 0);
      const totalOrderSales = orders.reduce((sum, order) => sum + order.totalAmount, 0);
      
      // Only add sales if they're not already accounted for in transactions
      if (totalOrderSales > salesFromTransactions) {
        reportData.revenue['Sales'] = totalOrderSales;
        summary.totalRevenue = totalOrderSales + (summary.totalRevenue - salesFromTransactions);
      }
      
      // Calculate net profit
      summary.netProfit = summary.totalRevenue - summary.totalExpenses;
    } else if (type === 'Cash Flow') {
      // Get transactions for cash flow
      const transactions = await Transaction.find({
        date: { $gte: parsedStartDate, $lte: parsedEndDate }
      }).populate('account');
      
      // Prepare data structure
      reportData = {
        inflows: {},
        outflows: {},
        accountBalances: {}
      };
      
      // Process transactions for cash flow
      transactions.forEach(transaction => {
        if (transaction.type === 'Income') {
          // Add to inflows
          const category = transaction.category || 'Other Income';
          reportData.inflows[category] = (reportData.inflows[category] || 0) + transaction.amount;
        } else if (transaction.type === 'Expense') {
          // Add to outflows
          const category = transaction.category || 'Other Expenses';
          reportData.outflows[category] = (reportData.outflows[category] || 0) + transaction.amount;
        }
      });
      
      // Get account balances
      const accounts = await Account.find({ isActive: true });
      accounts.forEach(account => {
        reportData.accountBalances[account.name] = account.balance;
      });
    }
    
    // Create new report
    const newReport = new FinancialReport({
      title,
      type,
      period: {
        startDate: parsedStartDate,
        endDate: parsedEndDate
      },
      data: reportData,
      summary,
      notes,
      generatedBy: req.user?.id,
      status: 'Draft'
    });
    
    await newReport.save();
    
    // Generate PDF
    const reportDir = path.join(__dirname, '../../public/uploads/reports');
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    
    const pdfFileName = `report-${newReport.reportId}.pdf`;
    const pdfPath = path.join(reportDir, pdfFileName);
    
    await generatePDF(newReport, pdfPath);
    
    // Update report with file path
    newReport.generatedFilePath = `uploads/reports/${pdfFileName}`;
    newReport.status = 'Final';
    await newReport.save();
    
    res.status(201).json({
      message: 'Financial report generated successfully',
      report: newReport
    });
  } catch (error) {
    console.error('Error generating financial report:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/finance-reports/:id/download
// @desc    Download PDF of a financial report
// @access  Private (Admin)
router.get('/:id/download', async (req, res) => {
  try {
    const report = await FinancialReport.findById(req.params.id);
    
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    
    // Check if PDF exists
    if (!report.generatedFilePath) {
      return res.status(404).json({ message: 'PDF file not found for this report' });
    }
    
    const filePath = path.join(__dirname, '../../public', report.generatedFilePath);
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'PDF file not found on server' });
    }
    
    // Get file stats
    const stat = fs.statSync(filePath);
    
    // Set headers for file download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=financial-report-${report.reportId}.pdf`);
    res.setHeader('Content-Length', stat.size);
    
    // Stream file to response
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error downloading financial report:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/admin/finance-reports/:id
// @desc    Delete a financial report
// @access  Private (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const report = await FinancialReport.findById(req.params.id);
    
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    
    // Delete PDF file if exists
    if (report.generatedFilePath) {
      const filePath = path.join(__dirname, '../../public', report.generatedFilePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    
    // Delete report from database
    await FinancialReport.deleteOne({ _id: report._id });
    
    res.json({ message: 'Financial report deleted successfully' });
  } catch (error) {
    console.error('Error deleting financial report:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 