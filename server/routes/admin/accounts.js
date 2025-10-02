const express = require('express');
const router = express.Router();
const Account = require('../../models/Account');
const Transaction = require('../../models/Transaction');
const { authMiddleware } = require('../../middleware/auth');

// @route   GET /api/admin/accounts
// @desc    Get all accounts
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const accounts = await Account.find()
      .sort({ name: 1 });
    res.json(accounts);
  } catch (error) {
    console.error('Error fetching accounts:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/accounts/:id
// @desc    Get account by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }
    
    res.json(account);
  } catch (error) {
    console.error('Error fetching account:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/accounts
// @desc    Create a new account
// @access  Private (Admin)
router.post('/', async (req, res) => {
  try {
    const { name, accountNumber, type, balance, description } = req.body;
    
    // Basic validation
    if (!name || !type) {
      return res.status(400).json({ message: 'Please provide account name and type' });
    }
    
    if (!accountNumber) {
      return res.status(400).json({ message: 'Account number is required' });
    }
    
    // Create account
    const newAccount = new Account({
      name,
      accountNumber,
      type,
      balance: balance || 0,
      description,
      createdBy: req.user?.id
    });
    
    await newAccount.save();
    
    res.status(201).json({
      message: 'Account created successfully',
      account: newAccount
    });
  } catch (error) {
    console.error('Error creating account:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/accounts/:id
// @desc    Update an account
// @access  Private (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { name, type, description, isActive } = req.body;
    
    // Find account
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }
    
    // Update fields
    if (name) account.name = name;
    if (type) account.type = type;
    if (description !== undefined) account.description = description;
    if (isActive !== undefined) account.isActive = isActive;
    
    await account.save();
    
    res.json({
      message: 'Account updated successfully',
      account
    });
  } catch (error) {
    console.error('Error updating account:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/admin/accounts/:id
// @desc    Delete an account
// @access  Private (Admin)
router.delete('/:id', async (req, res) => {
  try {
    // Check if account exists
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }
    
    // Check if account has transactions
    const transactionCount = await Transaction.countDocuments({
      $or: [{ account: req.params.id }, { toAccount: req.params.id }]
    });
    
    if (transactionCount > 0) {
      // Don't delete accounts with transactions, just deactivate
      account.isActive = false;
      await account.save();
      
      return res.json({
        message: 'Account has transactions and cannot be deleted. It has been deactivated instead.',
        account
      });
    }
    
    // Delete account if no transactions
    await Account.deleteOne({ _id: req.params.id });
    
    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Error deleting account:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/accounts/:id/transactions
// @desc    Get all transactions for an account
// @access  Private (Admin)
router.get('/:id/transactions', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const queryConditions = {
      $or: [
        { account: req.params.id },
        { toAccount: req.params.id }
      ]
    };
    
    // Add date filters if provided
    if (startDate || endDate) {
      queryConditions.date = {};
      if (startDate) queryConditions.date.$gte = new Date(startDate);
      if (endDate) queryConditions.date.$lte = new Date(endDate);
    }
    
    const transactions = await Transaction.find(queryConditions)
      .sort({ date: -1 })
      .populate('account', 'name accountNumber')
      .populate('toAccount', 'name accountNumber')
      .populate('createdBy', 'name');
    
    res.json(transactions);
  } catch (error) {
    console.error('Error fetching account transactions:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/accounts/:id/adjust-balance
// @desc    Adjust account balance
// @access  Private (Admin)
router.post('/:id/adjust-balance', async (req, res) => {
  try {
    const { newBalance, reason } = req.body;
    
    if (newBalance === undefined) {
      return res.status(400).json({ message: 'New balance is required' });
    }
    
    const account = await Account.findById(req.params.id);
    
    if (!account) {
      return res.status(404).json({ message: 'Account not found' });
    }
    
    const oldBalance = account.balance;
    const adjustmentAmount = newBalance - oldBalance;
    
    // Update account balance
    account.balance = newBalance;
    await account.save();
    
    // Create adjustment transaction
    const adjustmentTransaction = new Transaction({
      date: new Date(),
      description: `Balance adjustment: ${reason || 'Manual adjustment'}`,
      amount: Math.abs(adjustmentAmount),
      type: adjustmentAmount >= 0 ? 'Income' : 'Expense',
      category: 'Other',
      account: account._id,
      paymentMethod: 'Other',
      reference: 'Balance Adjustment',
      notes: `Balance adjusted from ${oldBalance} to ${newBalance}. Reason: ${reason || 'Not provided'}`,
      createdBy: req.user?.id
    });
    
    await adjustmentTransaction.save();
    
    res.json({
      message: 'Balance adjusted successfully',
      account,
      adjustment: adjustmentTransaction
    });
  } catch (error) {
    console.error('Error adjusting account balance:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 