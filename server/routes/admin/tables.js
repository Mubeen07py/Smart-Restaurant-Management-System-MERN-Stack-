const express = require('express');
const router = express.Router();
const Table = require('../../models/Table');

// @route   GET /api/admin/tables
// @desc    Get all tables
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const tables = await Table.find()
      .sort({ tableNumber: 1 })
      .populate('currentReservation', 'name contactNumber status reservationCode');
    res.json(tables);
  } catch (error) {
    console.error('Error fetching tables:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/tables/:id
// @desc    Get table by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }
    res.json(table);
  } catch (error) {
    console.error('Error fetching table:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/tables/:id
// @desc    Update table
// @access  Private (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { capacity, notes, location } = req.body;
    
    // Find the table
    const table = await Table.findById(req.params.id);
    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }
    
    // Update fields if provided
    if (capacity !== undefined) table.capacity = capacity;
    if (notes !== undefined) table.notes = notes;
    if (location !== undefined) table.location = location;
    
    await table.save();
    res.json(table);
  } catch (error) {
    console.error('Error updating table:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 