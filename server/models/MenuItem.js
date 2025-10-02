const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true 
  },
  description: { 
    type: String, 
    required: true 
  },
  price: { 
    type: Number, 
    required: true, 
    min: 0 
  },
  category: { 
    type: String, 
    required: true, 
    enum: ['Appetizer', 'Main Course', 'Dessert', 'Beverage', 'Special'] 
  },
  imageUrl: { 
    type: String 
  },
  isAvailable: { 
    type: Boolean, 
    default: true 
  },
  ingredients: [{ 
    inventoryItem: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Inventory' 
    },
    quantity: { 
      type: Number, 
      required: true, 
      min: 0 
    }
  }]
}, { timestamps: true });

module.exports = mongoose.model('MenuItem', menuItemSchema); 