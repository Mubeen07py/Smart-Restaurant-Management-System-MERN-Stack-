const mongoose = require('mongoose');

const emailTemplateSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    enum: [
      'reservation_confirmation',
      'reservation_update',
      'reservation_cancellation',
      'waiting_list_notification',
      'order_confirmation',
      'order_status_update'
    ]
  },
  subject: {
    type: String,
    required: true
  },
  body: {
    type: String,
    required: true
  },
  isHtml: {
    type: Boolean,
    default: true
  },
  variables: [{
    name: String,
    description: String
  }],
  lastModified: {
    type: Date,
    default: Date.now
  },
  modifiedBy: {
    type: String
  }
}, { timestamps: true });

// Set default templates when creating new ones
emailTemplateSchema.pre('save', function(next) {
  if (this.isNew) {
    this.lastModified = Date.now();
    
    // Set default variables based on template type
    if (this.name === 'reservation_confirmation') {
      this.variables = [
        { name: 'customerName', description: 'Name of the customer' },
        { name: 'reservationCode', description: 'Unique reservation code' },
        { name: 'reservationDate', description: 'Date of the reservation' },
        { name: 'reservationTime', description: 'Time slot of the reservation' },
        { name: 'numberOfPeople', description: 'Number of people in the reservation' },
        { name: 'tableNumber', description: 'Table number assigned (if available)' }
      ];
    } else if (this.name === 'order_confirmation') {
      this.variables = [
        { name: 'customerName', description: 'Name of the customer' },
        { name: 'orderNumber', description: 'Unique order number' },
        { name: 'orderItems', description: 'List of ordered items' },
        { name: 'totalAmount', description: 'Total order amount' },
        { name: 'orderDate', description: 'Date and time of the order' }
      ];
    }
  }
  next();
});

module.exports = mongoose.model('EmailTemplate', emailTemplateSchema); 