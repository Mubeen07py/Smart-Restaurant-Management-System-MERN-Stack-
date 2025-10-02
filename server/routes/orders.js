const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Inventory = require('../models/Inventory');
const InventoryActivity = require('../models/InventoryActivity');
const { sendTemplatedEmail } = require('../utils/emailService');

// @route   POST /api/orders
// @desc    Create a new order
// @access  Public
router.post('/', async (req, res) => {
  try {
    const { customer, items, orderType, tableNumber, deliveryAddress, paymentMethod, notes, totalAmount } = req.body;
    
    // Validation
    if (!customer?.name || !customer?.phone || !items || items.length === 0 || !orderType) {
      return res.status(400).json({ message: 'Please provide customer details, order type, and order items' });
    }
    
    // Check order type specific requirements
    if (orderType === 'dine-in' && !tableNumber) {
      return res.status(400).json({ message: 'Table number is required for dine-in orders' });
    }
    
    if (orderType === 'delivery' && !deliveryAddress) {
      return res.status(400).json({ message: 'Delivery address is required for delivery orders' });
    }
    
    // Create the order with validated data
    const newOrder = new Order({
      customer,
      items,
      orderType,
      tableNumber,
      deliveryAddress,
      paymentMethod: paymentMethod || 'cash',
      notes,
      totalAmount,
      status: 'Pending'
    });
    
    await newOrder.save();
    
    // Send order confirmation email if email is provided
    if (customer.email) {
      try {
        // Format order items for email
        let orderItemsHtml = '';
        items.forEach(item => {
          const itemTotal = item.price * item.quantity;
          orderItemsHtml += `
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.name}</td>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.quantity}</td>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">Rs. ${item.price.toFixed(2)}</td>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">Rs. ${itemTotal.toFixed(2)}</td>
            </tr>
          `;
        });
        
        await sendTemplatedEmail(
          customer.email,
          'order_confirmation',
          {
            customerName: customer.name,
            orderNumber: newOrder.orderNumber,
            orderDate: new Date().toLocaleString(),
            orderType: orderType.charAt(0).toUpperCase() + orderType.slice(1),
            totalAmount: totalAmount.toFixed(2),
            orderItems: `
              <table style="width: 100%; border-collapse: collapse;">
                <tr style="background-color: #f8f8f8;">
                  <th style="padding: 8px; text-align: left; border-bottom: 2px solid #ddd;">Item</th>
                  <th style="padding: 8px; text-align: left; border-bottom: 2px solid #ddd;">Qty</th>
                  <th style="padding: 8px; text-align: left; border-bottom: 2px solid #ddd;">Price</th>
                  <th style="padding: 8px; text-align: left; border-bottom: 2px solid #ddd;">Total</th>
                </tr>
                ${orderItemsHtml}
                <tr style="font-weight: bold;">
                  <td colspan="3" style="padding: 8px; text-align: right;">Total:</td>
                  <td style="padding: 8px;">Rs. ${totalAmount.toFixed(2)}</td>
                </tr>
              </table>
            `
          }
        );
        console.log(`Order confirmation email sent to ${customer.email}`);
      } catch (emailError) {
        console.error('Error sending order confirmation email:', emailError);
        // Continue with response even if email fails
      }
    }
    
    // Return only the necessary order information
    res.status(201).json({
      message: 'Order placed successfully',
      order: {
        orderNumber: newOrder.orderNumber,
        _id: newOrder._id,
        status: newOrder.status,
        totalAmount: newOrder.totalAmount,
        orderType: newOrder.orderType,
        createdAt: newOrder.createdAt
      }
    });
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/orders/status/:orderNumber
// @desc    Get order status by order number
// @access  Public
router.get('/status/:orderNumber', async (req, res) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber })
      .select('orderNumber status customerName createdAt totalAmount');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Error fetching order status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/orders/:orderNumber
// @desc    Get order details by order number
// @access  Public
router.get('/:orderNumber', async (req, res) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber });
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    console.error('Error fetching order details:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 