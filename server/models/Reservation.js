const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  numberOfPeople: { type: Number, required: true },
  date: { type: Date, required: true },
  timeSlot: { type: String, required: true },
  contactNumber: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['Pending', 'Confirmed', 'Cancelled', 'Completed'],
    default: 'Pending' 
  },
  reservationCode: { type: String, unique: true },
  table: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Table' 
  },
  tables: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table'
  }],
  isSharedTable: {
    type: Boolean,
    default: false
  },
  specialRequests: { 
    type: String 
  },
  emailSent: { 
    type: Boolean, 
    default: false 
  },
  arrivalTime: {
    type: Date
  },
  noShow: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

// Generate reservation code before saving
reservationSchema.pre('save', async function (next) {
  if (!this.reservationCode) {
    const randomCode = Math.random().toString(36).substring(2, 8).toUpperCase(); // e.g., "X7K9P2"
    this.reservationCode = `RES-${randomCode}`;
  }
  
  next();
});

module.exports = mongoose.model('Reservation', reservationSchema);