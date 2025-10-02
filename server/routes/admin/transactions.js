const express = require('express');
const router = express.Router();
const Transaction = require('../../models/Transaction');
const Account = require('../../models/Account');
const { authMiddleware } = require('../../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Set up file storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../public/uploads/transactions');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'transaction-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedFileTypes = /jpeg|jpg|png|gif|pdf|doc|docx|xls|xlsx/;
    const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, PDF, DOC, DOCX, XLS, XLSX are allowed.'));
    }
  }
});

// @route   GET /api/admin/transactions
// @desc    Get all transactions with filtering
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    // Parse query parameters
    const { 
      startDate, endDate, type, category, account, 
      paymentMethod, minAmount, maxAmount, limit 
    } = req.query;
    
    // Build query conditions
    const queryConditions = {};
    
    // Date range filter
    if (startDate || endDate) {
      queryConditions.date = {};
      if (startDate) queryConditions.date.$gte = new Date(startDate);
      if (endDate) {
        const endDateObj = new Date(endDate);
        endDateObj.setHours(23, 59, 59, 999); // Set to end of day
        queryConditions.date.$lte = endDateObj;
      }
    }
    
    // Type filter
    if (type) queryConditions.type = type;
    
    // Category filter
    if (category) queryConditions.category = category;
    
    // Account filter
    if (account) queryConditions.account = account;
    
    // Payment method filter
    if (paymentMethod) queryConditions.paymentMethod = paymentMethod;
    
    // Amount range filter
    if (minAmount !== undefined || maxAmount !== undefined) {
      queryConditions.amount = {};
      if (minAmount !== undefined) queryConditions.amount.$gte = parseFloat(minAmount);
      if (maxAmount !== undefined) queryConditions.amount.$lte = parseFloat(maxAmount);
    }
    
    // Query with pagination
    const transactions = await Transaction.find(queryConditions)
      .sort({ date: -1 })
      .limit(parseInt(limit) || 100)
      .populate('account', 'name accountNumber')
      .populate('toAccount', 'name accountNumber')
      .populate('createdBy', 'name');
    
    res.json(transactions);
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/transactions/:id
// @desc    Get transaction by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id)
      .populate('account', 'name accountNumber')
      .populate('toAccount', 'name accountNumber')
      .populate('createdBy', 'name')
      .populate('relatedOrder');
    
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    
    res.json(transaction);
  } catch (error) {
    console.error('Error fetching transaction:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/transactions
// @desc    Create a new transaction
// @access  Private (Admin)
router.post('/', upload.array('attachments', 5), async (req, res) => {
  try {
    const { 
      date, description, amount, type, category, 
      account, toAccount, paymentMethod, reference, notes, relatedOrder 
    } = req.body;
    
    // Validation
    if (!description || !amount || !type || !account) {
      // Delete uploaded files if validation fails
      if (req.files && req.files.length > 0) {
        req.files.forEach(file => {
          fs.unlink(file.path, (err) => {
            if (err) console.error('Error deleting file:', err);
          });
        });
      }
      
      return res.status(400).json({ 
        message: 'Please provide description, amount, type, and account' 
      });
    }
    
    // For transfers, ensure toAccount is provided
    if (type === 'Transfer' && !toAccount) {
      // Delete uploaded files if validation fails
      if (req.files && req.files.length > 0) {
        req.files.forEach(file => {
          fs.unlink(file.path, (err) => {
            if (err) console.error('Error deleting file:', err);
          });
        });
      }
      
      return res.status(400).json({ 
        message: 'Transfer requires a destination account (toAccount)' 
      });
    }
    
    // Prepare attachments data
    const attachments = req.files ? req.files.map(file => ({
      name: file.originalname,
      path: file.path.replace(/^.*[\\\/]/, 'uploads/transactions/'),
      mimeType: file.mimetype
    })) : [];
    
    // Create transaction
    const newTransaction = new Transaction({
      date: date ? new Date(date) : new Date(),
      description,
      amount: parseFloat(amount),
      type,
      category,
      account,
      toAccount: type === 'Transfer' ? toAccount : undefined,
      paymentMethod,
      reference,
      attachments,
      notes,
      relatedOrder,
      createdBy: req.user?.id
    });
    
    await newTransaction.save();
    
    // Update account balances
    const sourceAccount = await Account.findById(account);
    
    if (!sourceAccount) {
      return res.status(404).json({ message: 'Source account not found' });
    }
    
    if (type === 'Income') {
      sourceAccount.balance += parseFloat(amount);
    } else if (type === 'Expense') {
      sourceAccount.balance -= parseFloat(amount);
    } else if (type === 'Transfer') {
      sourceAccount.balance -= parseFloat(amount);
      
      const destinationAccount = await Account.findById(toAccount);
      
      if (!destinationAccount) {
        // Rollback source account update
        sourceAccount.balance += parseFloat(amount);
        await sourceAccount.save();
        
        return res.status(404).json({ message: 'Destination account not found' });
      }
      
      destinationAccount.balance += parseFloat(amount);
      await destinationAccount.save();
    }
    
    await sourceAccount.save();
    
    // Return new transaction with populated fields
    const populatedTransaction = await Transaction.findById(newTransaction._id)
      .populate('account', 'name accountNumber')
      .populate('toAccount', 'name accountNumber')
      .populate('createdBy', 'name');
    
    res.status(201).json({
      message: 'Transaction created successfully',
      transaction: populatedTransaction
    });
  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/transactions/:id
// @desc    Update a transaction
// @access  Private (Admin)
router.put('/:id', upload.array('newAttachments', 5), async (req, res) => {
  try {
    const { 
      date, description, type, category, paymentMethod, 
      reference, notes, keepAttachments 
    } = req.body;
    
    // Find transaction
    const transaction = await Transaction.findById(req.params.id);
    
    if (!transaction) {
      // Delete uploaded files if transaction not found
      if (req.files && req.files.length > 0) {
        req.files.forEach(file => {
          fs.unlink(file.path, (err) => {
            if (err) console.error('Error deleting file:', err);
          });
        });
      }
      
      return res.status(404).json({ message: 'Transaction not found' });
    }
    
    // Update basic fields
    if (date) transaction.date = new Date(date);
    if (description) transaction.description = description;
    if (type) transaction.type = type;
    if (category) transaction.category = category;
    if (paymentMethod) transaction.paymentMethod = paymentMethod;
    if (reference !== undefined) transaction.reference = reference;
    if (notes !== undefined) transaction.notes = notes;
    
    // Update attachments
    const keepAttachmentsArray = keepAttachments ? JSON.parse(keepAttachments) : [];
    
    // Filter existing attachments based on which ones to keep
    if (Array.isArray(keepAttachmentsArray)) {
      transaction.attachments = transaction.attachments.filter(
        (attachment) => keepAttachmentsArray.includes(attachment._id.toString())
      );
    }
    
    // Add new attachments
    if (req.files && req.files.length > 0) {
      const newAttachments = req.files.map(file => ({
        name: file.originalname,
        path: file.path.replace(/^.*[\\\/]/, 'uploads/transactions/'),
        mimeType: file.mimetype
      }));
      
      transaction.attachments = [...transaction.attachments, ...newAttachments];
    }
    
    await transaction.save();
    
    // Return updated transaction with populated fields
    const updatedTransaction = await Transaction.findById(transaction._id)
      .populate('account', 'name accountNumber')
      .populate('toAccount', 'name accountNumber')
      .populate('createdBy', 'name');
    
    res.json({
      message: 'Transaction updated successfully',
      transaction: updatedTransaction
    });
  } catch (error) {
    console.error('Error updating transaction:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/admin/transactions/:id
// @desc    Delete a transaction
// @access  Private (Admin)
router.delete('/:id', async (req, res) => {
  try {
    // Find transaction
    const transaction = await Transaction.findById(req.params.id);
    
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    
    // Update account balances
    const sourceAccount = await Account.findById(transaction.account);
    
    if (sourceAccount) {
      if (transaction.type === 'Income') {
        sourceAccount.balance -= transaction.amount;
      } else if (transaction.type === 'Expense') {
        sourceAccount.balance += transaction.amount;
      } else if (transaction.type === 'Transfer') {
        sourceAccount.balance += transaction.amount;
        
        // Update destination account if applicable
        if (transaction.toAccount) {
          const destinationAccount = await Account.findById(transaction.toAccount);
          
          if (destinationAccount) {
            destinationAccount.balance -= transaction.amount;
            await destinationAccount.save();
          }
        }
      }
      
      await sourceAccount.save();
    }
    
    // Delete attachments files
    if (transaction.attachments && transaction.attachments.length > 0) {
      transaction.attachments.forEach(attachment => {
        const filePath = path.join(__dirname, '../../public', attachment.path);
        fs.unlink(filePath, (err) => {
          if (err) console.error(`Error deleting attachment file ${filePath}:`, err);
        });
      });
    }
    
    // Delete transaction record
    await Transaction.deleteOne({ _id: transaction._id });
    
    res.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    console.error('Error deleting transaction:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/transactions/summary/types
// @desc    Get transaction summary by type
// @access  Private (Admin)
router.get('/summary/types', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    // Build date query
    const dateQuery = {};
    if (startDate || endDate) {
      dateQuery.date = {};
      if (startDate) dateQuery.date.$gte = new Date(startDate);
      if (endDate) {
        const endDateObj = new Date(endDate);
        endDateObj.setHours(23, 59, 59, 999);
        dateQuery.date.$lte = endDateObj;
      }
    }
    
    // Aggregate data by type
    const summary = await Transaction.aggregate([
      { $match: dateQuery },
      { 
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    res.json(summary);
  } catch (error) {
    console.error('Error fetching transaction summary by type:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/transactions/summary/categories
// @desc    Get transaction summary by category
// @access  Private (Admin)
router.get('/summary/categories', async (req, res) => {
  try {
    const { startDate, endDate, type } = req.query;
    
    // Build query
    const query = {};
    
    // Add date filter
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const endDateObj = new Date(endDate);
        endDateObj.setHours(23, 59, 59, 999);
        query.date.$lte = endDateObj;
      }
    }
    
    // Add type filter if specified
    if (type) query.type = type;
    
    // Aggregate data by category
    const summary = await Transaction.aggregate([
      { $match: query },
      { 
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { total: -1 } }
    ]);
    
    res.json(summary);
  } catch (error) {
    console.error('Error fetching transaction summary by category:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 