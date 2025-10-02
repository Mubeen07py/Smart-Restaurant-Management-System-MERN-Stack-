const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  customer: {
    name: { type: String, required: true },
    email: { type: String },
    phone: { type: String, required: true }
  },
  items: [{
    menuItemId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'MenuItem'
    },
    name: { type: String, required: true },
    quantity: { 
      type: Number, 
      required: true, 
      min: 1 
    },
    price: { 
      type: Number, 
      required: true 
    }
  }],
  orderType: {
    type: String,
    enum: ['dine-in', 'takeaway', 'delivery'],
    required: true
  },
  tableNumber: { 
    type: String 
  },
  deliveryAddress: {
    type: String
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card'],
    required: true,
    default: 'cash'
  },
  notes: {
    type: String
  },
  status: { 
    type: String, 
    required: true, 
    enum: ['Pending', 'Preparing', 'Ready', 'Completed', 'Cancelled'], 
    default: 'Pending' 
  },
  totalAmount: { 
    type: Number, 
    required: true 
  },
  orderNumber: { 
    type: String, 
    unique: true 
  },
  reservationId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Reservation' 
  }
}, { timestamps: true });

// Generate order number before saving
orderSchema.pre('save', async function(next) {
  if (!this.orderNumber) {
    const randomCode = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.orderNumber = `ORD-${randomCode}-${Date.now().toString().slice(-4)}`;
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema); 