const express = require('express');
const router = express.Router();
const Reservation = require('../../models/Reservation');
const Order = require('../../models/Order');
const Inventory = require('../../models/Inventory');
const Table = require('../../models/Table');
const mongoose = require('mongoose');

// @route   GET /api/admin/dashboard/summary
// @desc    Get dashboard summary statistics
// @access  Private (Admin)
router.get('/summary', async (req, res) => {
  try {
    // Get today's date
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Get tomorrow's date
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    // Get counts
    const reservationsToday = await Reservation.countDocuments({
      date: { $gte: today, $lt: tomorrow }
    });
    
    const reservationsPending = await Reservation.countDocuments({
      status: 'Pending'
    });
    
    const ordersToday = await Order.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow }
    });
    
    const revenue = await Order.aggregate([
      { $match: { createdAt: { $gte: today, $lt: tomorrow } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    const waitlistedReservations = await Reservation.countDocuments({
      isWaitlisted: true
    });
    
    const lowStockItems = await Inventory.countDocuments({
      $expr: { $lte: ["$quantity", "$lowStockThreshold"] }
    });
    
    const availableTables = await Table.countDocuments({ status: 'Available' });
    
    // Format response
    const summary = {
      reservations: {
        today: reservationsToday,
        pending: reservationsPending,
        waitlisted: waitlistedReservations
      },
      orders: {
        today: ordersToday,
        revenue: revenue.length > 0 ? revenue[0].total : 0
      },
      inventory: {
        lowStock: lowStockItems
      },
      tables: {
        available: availableTables,
        total: 10
      }
    };
    
    res.json(summary);
  } catch (error) {
    console.error('Error fetching dashboard summary:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/dashboard/recent-reservations
// @desc    Get recent reservations for dashboard
// @access  Private (Admin)
router.get('/recent-reservations', async (req, res) => {
  try {
    const reservations = await Reservation.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('table', 'tableNumber');
    
    res.json(reservations);
  } catch (error) {
    console.error('Error fetching recent reservations:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/dashboard/recent-orders
// @desc    Get recent orders for dashboard
// @access  Private (Admin)
router.get('/recent-orders', async (req, res) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('items.menuItem', 'name');
    
    res.json(orders);
  } catch (error) {
    console.error('Error fetching recent orders:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/dashboard/low-stock
// @desc    Get low stock items for dashboard
// @access  Private (Admin)
router.get('/low-stock', async (req, res) => {
  try {
    const lowStockItems = await Inventory.find({
      $expr: { $lte: ["$quantity", "$lowStockThreshold"] }
    })
      .sort({ quantity: 1 })
      .limit(5);
    
    res.json(lowStockItems);
  } catch (error) {
    console.error('Error fetching low stock items:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/dashboard/tables-status
// @desc    Get tables status for dashboard
// @access  Private (Admin)
router.get('/tables-status', async (req, res) => {
  try {
    const tables = await Table.find()
      .sort({ tableNumber: 1 })
      .populate('currentReservation', 'name contactNumber');
    
    res.json(tables);
  } catch (error) {
    console.error('Error fetching tables status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/dashboard/revenue
// @desc    Get revenue statistics
// @access  Private (Admin)
router.get('/revenue', async (req, res) => {
  try {
    // Today's revenue
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayRevenue = await Order.aggregate([
      { $match: { createdAt: { $gte: today, $lt: tomorrow } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    // This week's revenue
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay()); // Sunday
    
    const weekRevenue = await Order.aggregate([
      { $match: { createdAt: { $gte: startOfWeek, $lt: tomorrow } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    // This month's revenue
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    
    const monthRevenue = await Order.aggregate([
      { $match: { createdAt: { $gte: startOfMonth, $lt: tomorrow } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    
    res.json({
      today: todayRevenue.length > 0 ? todayRevenue[0].total : 0,
      week: weekRevenue.length > 0 ? weekRevenue[0].total : 0,
      month: monthRevenue.length > 0 ? monthRevenue[0].total : 0
    });
  } catch (error) {
    console.error('Error fetching revenue statistics:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 