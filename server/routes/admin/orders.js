const express = require('express');
const router = express.Router();
const Order = require('../../models/Order');
const MenuItem = require('../../models/MenuItem');
const Inventory = require('../../models/Inventory');
const InventoryActivity = require('../../models/InventoryActivity');
const { generateOrderBill } = require('../../utils/pdfGenerator');

// @route   GET /api/admin/orders
// @desc    Get all orders with pagination
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Apply filters if provided
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const search = req.query.search;
      filter.$or = [
        { 'customer.name': { $regex: search, $options: 'i' } },
        { 'customer.phone': { $regex: search, $options: 'i' } },
        { 'orderNumber': { $regex: search, $options: 'i' } }
      ];
    }
    
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const total = await Order.countDocuments(filter);
    
    res.json({
      orders,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/orders/:id
// @desc    Get order by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/orders
// @desc    Create a new order
// @access  Private (Admin)
router.post('/', async (req, res) => {
  try {
    const { customerName, customerEmail, customerPhone, items, table, reservationId } = req.body;
    
    // Validation
    if (!customerName || !customerEmail || !customerPhone || !items || items.length === 0) {
      return res.status(400).json({ message: 'Please provide customer details and order items' });
    }
    
    // Validate and calculate total
    let totalAmount = 0;
    const orderItems = [];
    const inventoryUpdates = [];
    
    for (const item of items) {
      if (!item.menuItemId || !item.quantity || item.quantity <= 0) {
        return res.status(400).json({ message: 'Each order item must have a valid menu item and quantity' });
      }
      
      // Get menu item details
      const menuItem = await MenuItem.findById(item.menuItemId);
      if (!menuItem) {
        return res.status(400).json({ message: `Menu item not found: ${item.menuItemId}` });
      }
      
      if (!menuItem.isAvailable) {
        return res.status(400).json({ message: `Menu item is not available: ${menuItem.name}` });
      }
      
      // Check if there are enough ingredients in inventory
      if (menuItem.ingredients && menuItem.ingredients.length > 0) {
        for (const ingredient of menuItem.ingredients) {
          const inventoryItem = await Inventory.findById(ingredient.inventoryItem);
          if (!inventoryItem) {
            return res.status(400).json({ message: `Inventory item not found for menu item: ${menuItem.name}` });
          }
          
          const requiredQuantity = ingredient.quantity * item.quantity;
          if (inventoryItem.quantity < requiredQuantity) {
            return res.status(400).json({ 
              message: `Not enough inventory for ${menuItem.name}. Need ${requiredQuantity} ${inventoryItem.unit} of ${inventoryItem.itemName}` 
            });
          }
          
          // Add to inventory updates
          inventoryUpdates.push({
            inventoryItem: inventoryItem._id,
            previousQuantity: inventoryItem.quantity,
            newQuantity: inventoryItem.quantity - requiredQuantity,
            change: -requiredQuantity,
            itemName: inventoryItem.itemName
          });
        }
      }
      
      const itemTotal = menuItem.price * item.quantity;
      totalAmount += itemTotal;
      
      orderItems.push({
        menuItem: menuItem._id,
        quantity: item.quantity,
        price: menuItem.price,
        specialInstructions: item.specialInstructions || ''
      });
    }
    
    // Create the order
    const newOrder = new Order({
      customerName,
      customerEmail,
      customerPhone,
      items: orderItems,
      totalAmount,
      status: 'Pending',
      table,
      reservationId
    });
    
    await newOrder.save();
    
    // Update inventory
    for (const update of inventoryUpdates) {
      const inventoryItem = await Inventory.findById(update.inventoryItem);
      inventoryItem.quantity = update.newQuantity;
      inventoryItem.lastUpdated = Date.now();
      await inventoryItem.save();
      
      // Create activity record
      const activity = new InventoryActivity({
        inventoryItem: update.inventoryItem,
        type: 'Reduction',
        previousQuantity: update.previousQuantity,
        newQuantity: update.newQuantity,
        change: update.change,
        reason: 'Order',
        referenceId: newOrder._id,
        notes: `Used for order #${newOrder.orderNumber}`,
        performedBy: req.user.username
      });
      
      await activity.save();
    }
    
    // Populate order for response
    const populatedOrder = await Order.findById(newOrder._id)
      .populate('items.menuItem', 'name price category');
    
    res.status(201).json(populatedOrder);
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/orders/:id/status
// @desc    Update order status
// @access  Private (Admin)
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!status || !['Pending', 'Preparing', 'Ready', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Please provide a valid status' });
    }
    
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Don't allow changing status of cancelled orders
    if (order.status === 'Cancelled' && status !== 'Cancelled') {
      return res.status(400).json({ message: 'Cannot change status of cancelled orders' });
    }
    
    order.status = status;
    await order.save();
    
    res.json({ 
      id: order._id, 
      orderNumber: order.orderNumber,
      status: order.status 
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/admin/orders/:id
// @desc    Cancel an order
// @access  Private (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // If order is already completed, don't allow cancellation
    if (order.status === 'Completed') {
      return res.status(400).json({ message: 'Cannot cancel a completed order' });
    }
    
    order.status = 'Cancelled';
    await order.save();
    
    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/orders/:id/bill
// @desc    Generate bill for an order
// @access  Private (Admin)
router.get('/:id/bill', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('items.menuItem', 'name price category');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    // Customer details for the bill
    const customerDetails = {
      name: order.customerName,
      email: order.customerEmail,
      phone: order.customerPhone
    };
    
    // Generate PDF bill
    const bill = await generateOrderBill(order, customerDetails);
    
    // Provide the bill URL for download
    res.json({
      message: 'Order bill generated successfully',
      billUrl: `/temp/${bill.filename}`
    });
  } catch (error) {
    console.error('Error generating order bill:', error);
    res.status(500).json({ message: 'Error generating bill' });
  }
});

module.exports = router; 