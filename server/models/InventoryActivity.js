const mongoose = require('mongoose');

const inventoryActivitySchema = new mongoose.Schema({
  inventoryItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Inventory',
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['Addition', 'Reduction', 'Adjustment']
  },
  previousQuantity: {
    type: Number,
    required: true
  },
  newQuantity: {
    type: Number,
    required: true
  },
  change: {
    type: Number,
    required: true
  },
  reason: {
    type: String,
    required: true,
    enum: ['Stock Entry', 'Kitchen Issue', 'Order', 'Adjustment', 'Audit']
  },
  referenceId: {
    type: mongoose.Schema.Types.ObjectId,
    // Can be Order ID or other reference
  },
  notes: {
    type: String
  },
  performedBy: {
    type: String,
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('InventoryActivity', inventoryActivitySchema); 