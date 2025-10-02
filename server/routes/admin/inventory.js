const express = require('express');
const router = express.Router();
const Inventory = require('../../models/Inventory');
const InventoryActivity = require('../../models/InventoryActivity');
const { generateInventoryAuditReport } = require('../../utils/pdfGenerator');

// @route   GET /api/admin/inventory
// @desc    Get all inventory items
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const inventoryItems = await Inventory.find().sort({ category: 1, itemName: 1 });
    res.json(inventoryItems);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/inventory/low-stock
// @desc    Get all low stock inventory items
// @access  Private (Admin)
router.get('/low-stock', async (req, res) => {
  try {
    const lowStockItems = await Inventory.find({
      $expr: { $lte: ["$quantity", "$lowStockThreshold"] }
    });
    res.json(lowStockItems);
  } catch (error) {
    console.error('Error fetching low stock items:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/inventory/:id
// @desc    Get inventory item by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const inventoryItem = await Inventory.findById(req.params.id);
    if (!inventoryItem) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }
    res.json(inventoryItem);
  } catch (error) {
    console.error('Error fetching inventory item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/inventory
// @desc    Create a new inventory item
// @access  Private (Admin)
router.post('/', async (req, res) => {
  try {
    const { itemName, quantity, category, lowStockThreshold } = req.body;

    // Validation
    if (!itemName || !category) {
      return res.status(400).json({ message: 'Please provide item name and category' });
    }

    if (quantity === undefined || quantity < 0) {
      return res.status(400).json({ message: 'Please provide a valid quantity (>= 0)' });
    }

    // Check if item already exists
    const existingItem = await Inventory.findOne({ itemName: { $regex: new RegExp(`^${itemName.trim()}$`, 'i') } });
    if (existingItem) {
      return res.status(400).json({ message: 'An item with this name already exists' });
    }

    // Create new inventory item
    const newItem = new Inventory({
      itemName: itemName.trim(),
      quantity,
      category,
      lowStockThreshold: lowStockThreshold || 5
    });

    await newItem.save();

    // Create activity record
    const activity = new InventoryActivity({
      inventoryItem: newItem._id,
      type: 'Addition',
      previousQuantity: 0,
      newQuantity: quantity,
      change: quantity,
      reason: 'Stock Entry',
      performedBy: req.user ? req.user.email : 'Admin'
    });

    await activity.save();

    res.status(201).json(newItem);
  } catch (error) {
    console.error('Error creating inventory item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/inventory/:id
// @desc    Update an inventory item
// @access  Private (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { itemName, quantity, category, lowStockThreshold } = req.body;

    // Find the inventory item
    const inventoryItem = await Inventory.findById(req.params.id);
    if (!inventoryItem) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }

    // Validation
    if (quantity !== undefined && quantity < 0) {
      return res.status(400).json({ message: 'Quantity cannot be negative' });
    }

    // Record previous quantity for the activity log
    const previousQuantity = inventoryItem.quantity;

    // Update fields if provided
    if (itemName) inventoryItem.itemName = itemName.trim();
    if (category) inventoryItem.category = category;
    if (lowStockThreshold !== undefined) inventoryItem.lowStockThreshold = lowStockThreshold;

    // Handle quantity change
    if (quantity !== undefined && quantity !== previousQuantity) {
      inventoryItem.quantity = quantity;
      inventoryItem.lastUpdated = Date.now();

      // Create activity record for quantity change
      const activity = new InventoryActivity({
        inventoryItem: inventoryItem._id,
        type: quantity > previousQuantity ? 'Addition' : 'Reduction',
        previousQuantity,
        newQuantity: quantity,
        change: quantity - previousQuantity,
        reason: 'Stock Entry',
        performedBy: req.user ? req.user.email : 'Admin'
      });

      await activity.save();
    }

    await inventoryItem.save();
    res.json(inventoryItem);
  } catch (error) {
    console.error('Error updating inventory item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/admin/inventory/:id
// @desc    Delete an inventory item
// @access  Private (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const result = await Inventory.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({ message: 'Inventory item not found' });
    }
    
    // Delete associated activities
    await InventoryActivity.deleteMany({ inventoryItem: req.params.id });
    
    res.json({ message: 'Inventory item deleted successfully' });
  } catch (error) {
    console.error('Error deleting inventory item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/inventory/activities/:itemId
// @desc    Get activities for a specific inventory item
// @access  Private (Admin)
router.get('/activities/:itemId', async (req, res) => {
  try {
    const activities = await InventoryActivity.find({ inventoryItem: req.params.itemId })
      .sort({ createdAt: -1 })
      .limit(50);
    
    res.json(activities);
  } catch (error) {
    console.error('Error fetching inventory activities:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/inventory/activities
// @desc    Get all inventory activities (with pagination)
// @access  Private (Admin)
router.get('/activities', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    const activities = await InventoryActivity.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('inventoryItem', 'itemName');
    
    const total = await InventoryActivity.countDocuments();
    
    res.json({
      activities,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching inventory activities:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/inventory/report/audit
// @desc    Generate inventory audit report
// @access  Private (Admin)
router.get('/report/audit', async (req, res) => {
  try {
    // Get all inventory items
    const inventoryItems = await Inventory.find().sort({ category: 1, itemName: 1 });
    
    // Get recent activities (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const activities = await InventoryActivity.find({
      createdAt: { $gte: thirtyDaysAgo }
    }).sort({ createdAt: -1 });
    
    // Generate PDF report
    const report = await generateInventoryAuditReport(inventoryItems, activities);
    
    // Provide the report URL for download
    res.json({
      message: 'Inventory audit report generated successfully',
      reportUrl: `/temp/${report.filename}`
    });
  } catch (error) {
    console.error('Error generating inventory audit report:', error);
    res.status(500).json({ message: 'Error generating report' });
  }
});

module.exports = router; 