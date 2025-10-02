const express = require('express');
const router = express.Router();
const Inventory = require('../../models/Inventory');
const InventoryActivity = require('../../models/InventoryActivity');
const { generateKitchenIssueReport } = require('../../utils/pdfGenerator');
const fs = require('fs');

// @route   GET /api/admin/kitchen/inventory
// @desc    Get all inventory items for kitchen use
// @access  Private (Admin)
router.get('/inventory', async (req, res) => {
  try {
    const inventoryItems = await Inventory.find().sort({ category: 1, itemName: 1 });
    res.json(inventoryItems);
  } catch (error) {
    console.error('Error fetching kitchen inventory:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/kitchen/issue-stock
// @desc    Issue (reduce) stock quantities from inventory
// @access  Private (Admin)
router.put('/issue-stock', async (req, res) => {
  try {
    const { items } = req.body;
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Please provide valid items to issue' });
    }
    
    const updatedItems = [];
    const errors = [];
    
    // Process each item
    for (const item of items) {
      try {
        const { inventoryId, quantity, notes } = item;
        
        if (!inventoryId || quantity === undefined || quantity <= 0) {
          errors.push(`Invalid data for item: ${inventoryId || 'unknown'}`);
          continue;
        }
        
        // Find the inventory item
        const inventoryItem = await Inventory.findById(inventoryId);
        if (!inventoryItem) {
          errors.push(`Inventory item not found: ${inventoryId}`);
          continue;
        }
        
        // Check if there's enough stock
        if (inventoryItem.quantity < quantity) {
          errors.push(`Not enough stock for ${inventoryItem.itemName}. Available: ${inventoryItem.quantity}, Requested: ${quantity}`);
          continue;
        }
        
        // Record previous quantity for the activity log
        const previousQuantity = inventoryItem.quantity;
        
        // Update the quantity
        inventoryItem.quantity -= quantity;
        inventoryItem.lastUpdated = Date.now();
        
        await inventoryItem.save();
        
        // Create activity record
        const activity = new InventoryActivity({
          inventoryItem: inventoryItem._id,
          type: 'Reduction',
          previousQuantity,
          newQuantity: inventoryItem.quantity,
          change: -quantity,
          reason: 'Kitchen Issue',
          notes: notes || 'Kitchen usage',
          performedBy: req.user ? req.user.email : 'Admin'
        });
        
        await activity.save();
        
        updatedItems.push({
          id: inventoryItem._id,
          name: inventoryItem.itemName,
          previousQuantity,
          newQuantity: inventoryItem.quantity,
          issued: quantity
        });
      } catch (err) {
        errors.push(`Error processing item: ${err.message}`);
      }
    }
    
    res.json({
      success: updatedItems.length > 0,
      updatedItems,
      errors: errors.length > 0 ? errors : null,
      message: updatedItems.length > 0 
        ? `Successfully issued stock for ${updatedItems.length} item(s)` 
        : 'No items were updated'
    });
  } catch (error) {
    console.error('Error issuing stock:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/kitchen/low-stock
// @desc    Get all low stock inventory items for kitchen
// @access  Private (Admin)
router.get('/low-stock', async (req, res) => {
  try {
    const lowStockItems = await Inventory.find({
      $expr: { $lte: ["$quantity", "$lowStockThreshold"] }
    });
    res.json(lowStockItems);
  } catch (error) {
    console.error('Error fetching low stock items for kitchen:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/kitchen/issue-history
// @desc    Get kitchen stock issue history
// @access  Private (Admin)
router.get('/issue-history', async (req, res) => {
  try {
    // Get optional query parameters
    const { startDate, endDate, limit = 100 } = req.query;
    
    // Build query
    const query = { reason: 'Kitchen Issue' };
    
    // Add date filtering if provided
    if (startDate || endDate) {
      query.createdAt = {};
      
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      
      if (endDate) {
        const endDateObj = new Date(endDate);
        endDateObj.setHours(23, 59, 59, 999); // Set to end of day
        query.createdAt.$lte = endDateObj;
      }
    }
    
    const activities = await InventoryActivity.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('inventoryItem', 'itemName unit category');
    
    res.json(activities);
  } catch (error) {
    console.error('Error fetching kitchen issue history:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/kitchen/issue-report
// @desc    Generate PDF report of kitchen stock issues
// @access  Private (Admin)
router.get('/issue-report', async (req, res) => {
  try {
    // Get optional query parameters
    const { startDate, endDate, format } = req.query;
    
    // Build query
    const query = { reason: 'Kitchen Issue' };
    
    // Add date filtering if provided
    if (startDate || endDate) {
      query.createdAt = {};
      
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      
      if (endDate) {
        const endDateObj = new Date(endDate);
        endDateObj.setHours(23, 59, 59, 999); // Set to end of day
        query.createdAt.$lte = endDateObj;
      }
    }
    
    const activities = await InventoryActivity.find(query)
      .sort({ createdAt: -1 })
      .populate('inventoryItem', 'itemName unit category');
    
    // Generate PDF report using utility function
    const reportTitle = 'Kitchen Stock Issue Report';
    const dateRange = startDate && endDate 
      ? `${new Date(startDate).toLocaleDateString()} to ${new Date(endDate).toLocaleDateString()}`
      : 'All Time';
    
    const report = await generateKitchenIssueReport(activities, reportTitle, dateRange);
    
    // If format=json query param is provided, return JSON response with the URL
    if (format === 'json') {
      return res.json({
        success: true,
        reportUrl: `/temp/${report.filename}`,
        message: 'Kitchen stock issue report generated successfully'
      });
    }
    
    // Set headers for direct download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${report.filename}"`);
    
    // Stream the file directly to client
    const fileStream = fs.createReadStream(report.path);
    fileStream.on('error', (error) => {
      console.error('Error streaming file:', error);
      // Only send error if headers haven't been sent yet
      if (!res.headersSent) {
        res.status(500).json({ message: 'Error streaming report file' });
      } else {
        res.end();
      }
    });
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error generating kitchen issue report:', error);
    res.status(500).json({ message: 'Error generating report' });
  }
});

// @route   GET /api/admin/kitchen/activities
// @desc    Get recent kitchen inventory activities
// @access  Private (Admin)
router.get('/activities', async (req, res) => {
  try {
    const activities = await InventoryActivity.find({ reason: 'Kitchen Issue' })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('inventoryItem', 'itemName');
    
    res.json(activities);
  } catch (error) {
    console.error('Error fetching kitchen activities:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/kitchen/issued-items
// @desc    Get items that have been issued to the kitchen for menu ingredients
// @access  Private (Admin)
router.get('/issued-items', async (req, res) => {
  try {
    // Get all inventory items that have kitchen issue activities
    const kitchenIssueActivities = await InventoryActivity.find({ reason: 'Kitchen Issue' })
      .sort({ createdAt: -1 })
      .populate('inventoryItem');
    
    // Create a map to track unique inventory items and their issued quantities
    const issuedItemsMap = new Map();
    
    // Process each activity to sum up quantities for each inventory item
    kitchenIssueActivities.forEach(activity => {
      if (!activity.inventoryItem) return;
      
      const itemId = activity.inventoryItem._id.toString();
      
      if (!issuedItemsMap.has(itemId)) {
        issuedItemsMap.set(itemId, {
          _id: itemId,
          itemName: activity.inventoryItem.itemName,
          category: activity.inventoryItem.category,
          issuedQuantity: Math.abs(activity.change), // Issue records have negative change
          lastIssued: activity.createdAt
        });
      } else {
        // Update existing record
        const existingItem = issuedItemsMap.get(itemId);
        existingItem.issuedQuantity += Math.abs(activity.change);
        
        // Update lastIssued only if this activity is more recent
        if (activity.createdAt > existingItem.lastIssued) {
          existingItem.lastIssued = activity.createdAt;
        }
      }
    });
    
    // Convert map to array
    const issuedItems = Array.from(issuedItemsMap.values());
    
    // Sort by most recently issued
    issuedItems.sort((a, b) => b.lastIssued - a.lastIssued);
    
    res.json(issuedItems);
  } catch (error) {
    console.error('Error fetching kitchen issued items:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 