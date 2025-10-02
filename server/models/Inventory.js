const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema({
  itemName: { 
    type: String, 
    required: true, 
    trim: true 
  },
  quantity: { 
    type: Number, 
    required: true, 
    min: 0 
  },
  category: { 
    type: String, 
    required: true,
    trim: true
  },
  lastUpdated: { 
    type: Date, 
    default: Date.now 
  },
  lowStockThreshold: { 
    type: Number, 
    default: 5 
  }
}, { timestamps: true });

// Virtual property to check if stock is low
inventorySchema.virtual('isLowStock').get(function() {
  return this.quantity <= this.lowStockThreshold;
});

// Method to create inventory audit entry when quantity changes
inventorySchema.pre('save', function(next) {
  // If this is new or quantity is being modified
  if (this.isNew || this.isModified('quantity')) {
    this.lastUpdated = Date.now();
  }
  next();
});

module.exports = mongoose.model('Inventory', inventorySchema); 