const express = require('express');
const router = express.Router();
const Table = require('../models/Table');

// GET all tables
router.get('/', async (req, res) => {
  try {
    const tables = await Table.find({}).sort({ tableNumber: 1 });
    res.json(tables);
  } catch (err) {
    console.error('Error fetching tables:', err);
    res.status(500).json({ message: 'Error fetching tables' });
  }
});

// GET tables by location
router.get('/:location', async (req, res) => {
  try {
    const tables = await Table.find({ location: req.params.location }).sort({ tableNumber: 1 });
    if (tables.length === 0) {
      return res.status(404).json({ message: `No tables found in ${req.params.location} location` });
    }
    res.json(tables);
  } catch (err) {
    console.error('Error fetching tables by location:', err);
    res.status(500).json({ message: 'Error fetching tables' });
  }
});

// GET a specific table by ID
router.get('/id/:id', async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }
    res.json(table);
  } catch (err) {
    console.error('Error fetching table:', err);
    res.status(500).json({ message: 'Error fetching table' });
  }
});

module.exports = router; 