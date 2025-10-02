const express = require('express');
const router = express.Router();
const Reservation = require('../../models/Reservation');
const Table = require('../../models/Table');
const { sendTemplatedEmail } = require('../../utils/emailService');

// @route   GET /api/admin/reservations
// @desc    Get all reservations with pagination
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Apply filters if provided
    const filter = {};
    if (req.query.date) {
      const date = new Date(req.query.date);
      const nextDay = new Date(date);
      nextDay.setDate(date.getDate() + 1);
      filter.date = { $gte: date, $lt: nextDay };
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.isWaitlisted) {
      filter.isWaitlisted = req.query.isWaitlisted === 'true';
    }
    if (req.query.search) {
      const search = req.query.search;
      filter.$or = [
        { 'name': { $regex: search, $options: 'i' } },
        { 'email': { $regex: search, $options: 'i' } },
        { 'contactNumber': { $regex: search, $options: 'i' } },
        { 'reservationCode': { $regex: search, $options: 'i' } }
      ];
    }
    
    const reservations = await Reservation.find(filter)
      .sort({ date: 1, timeSlot: 1 })
      .skip(skip)
      .limit(limit)
      .populate('table', 'tableNumber capacity status location');
    
    const total = await Reservation.countDocuments(filter);
    
    res.json({
      reservations,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching reservations:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/reservations/:id
// @desc    Get reservation by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id)
      .populate('table', 'tableNumber');
    
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    res.json(reservation);
  } catch (error) {
    console.error('Error fetching reservation:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/reservations/:id/confirm
// @desc    Confirm a reservation and assign a table
// @access  Private (Admin)
router.put('/:id/confirm', async (req, res) => {
  try {
    const { tableId } = req.body;
    
    if (!tableId) {
      return res.status(400).json({ message: 'Please provide a table ID' });
    }
    
    // Find the reservation
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Check if reservation is already confirmed
    if (reservation.status === 'Confirmed') {
      return res.status(400).json({ message: 'Reservation is already confirmed' });
    }
    
    // Check if table exists and is available
    const table = await Table.findById(tableId);
    if (!table) {
      return res.status(404).json({ message: 'Table not found' });
    }
    
    if (table.status !== 'Available') {
      return res.status(400).json({ message: 'Table is not available' });
    }
    
    // Update reservation
    reservation.status = 'Confirmed';
    reservation.table = tableId;
    if (reservation.isWaitlisted) {
      reservation.isWaitlisted = false;
      reservation.waitlistPosition = null;
      reservation.notifiedFromWaitlist = false;
    }
    
    // Update table
    table.status = 'Reserved';
    table.currentReservation = reservation._id;
    
    await reservation.save();
    await table.save();
    
    // Send confirmation email if it hasn't been sent already
    if (!reservation.emailSent) {
      try {
        await sendTemplatedEmail(
          reservation.email,
          'reservation_confirmation',
          {
            customerName: reservation.name,
            reservationCode: reservation.reservationCode,
            reservationDate: new Date(reservation.date).toLocaleDateString(),
            reservationTime: reservation.timeSlot,
            numberOfPeople: reservation.numberOfPeople.toString(),
            tableNumber: table.tableNumber.toString()
          }
        );
        reservation.emailSent = true;
        await reservation.save();
      } catch (emailError) {
        console.error('Error sending confirmation email:', emailError);
        // Continue with response even if email fails
      }
    }
    
    // Populate the table for response
    const updatedReservation = await Reservation.findById(reservation._id)
      .populate('table', 'tableNumber');
    
    res.json(updatedReservation);
  } catch (error) {
    console.error('Error confirming reservation:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/reservations/:id/cancel
// @desc    Cancel a reservation and free up the table
// @access  Private (Admin)
router.put('/:id/cancel', async (req, res) => {
  try {
    // Find the reservation
    const reservation = await Reservation.findById(req.params.id)
      .populate('table', 'tableNumber status');
    
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Check if reservation is already cancelled
    if (reservation.status === 'Cancelled') {
      return res.status(400).json({ message: 'Reservation is already cancelled' });
    }
    
    // Update reservation
    reservation.status = 'Cancelled';
    
    // If reservation had a table, free it up
    if (reservation.table) {
      const table = await Table.findById(reservation.table._id);
      
      if (table && table.status === 'Reserved' && table.currentReservation.equals(reservation._id)) {
        table.status = 'Available';
        table.currentReservation = null;
        await table.save();
        
        // Check waitlist for this time slot and date
        await processWaitlist(reservation.date, reservation.timeSlot);
      }
    }
    
    await reservation.save();
    
    res.json({
      id: reservation._id,
      status: reservation.status,
      message: 'Reservation cancelled successfully'
    });
  } catch (error) {
    console.error('Error cancelling reservation:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/reservations/:id/complete
// @desc    Mark a reservation as completed
// @access  Private (Admin)
router.put('/:id/complete', async (req, res) => {
  try {
    // Find the reservation
    const reservation = await Reservation.findById(req.params.id)
      .populate('table', 'tableNumber status');
    
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Check if reservation is already completed
    if (reservation.status === 'Completed') {
      return res.status(400).json({ message: 'Reservation is already completed' });
    }
    
    // Update reservation
    reservation.status = 'Completed';
    
    // If reservation had a table, free it up
    if (reservation.table) {
      const table = await Table.findById(reservation.table._id);
      
      if (table && table.status === 'Reserved' && table.currentReservation.equals(reservation._id)) {
        table.status = 'Available';
        table.currentReservation = null;
        await table.save();
        
        // Check waitlist for this time slot and date
        await processWaitlist(reservation.date, reservation.timeSlot);
      }
    }
    
    await reservation.save();
    
    res.json({
      id: reservation._id,
      status: reservation.status,
      message: 'Reservation marked as completed'
    });
  } catch (error) {
    console.error('Error completing reservation:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/reservations/:id
// @desc    Update a reservation
// @access  Private (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { name, email, numberOfPeople, date, timeSlot, contactNumber, status, tableId } = req.body;
    
    // Find the reservation
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Update fields if provided
    if (name) reservation.name = name;
    if (email) reservation.email = email;
    if (numberOfPeople) reservation.numberOfPeople = numberOfPeople;
    if (contactNumber) reservation.contactNumber = contactNumber;
    
    // If changing date or timeSlot, check for conflicts
    let dateChanged = false;
    if (date && new Date(date).getTime() !== new Date(reservation.date).getTime()) {
      reservation.date = date;
      dateChanged = true;
    }
    
    if (timeSlot && timeSlot !== reservation.timeSlot) {
      reservation.timeSlot = timeSlot;
      dateChanged = true;
    }
    
    // If status is changed to 'Confirmed' and a table is provided, assign the table
    if (status && status !== reservation.status) {
      const oldStatus = reservation.status;
      reservation.status = status;
      
      if (status === 'Confirmed' && tableId && (!reservation.table || !reservation.table.equals(tableId))) {
        // Check if table exists and is available
        const table = await Table.findById(tableId);
        if (!table) {
          return res.status(404).json({ message: 'Table not found' });
        }
        
        if (table.status !== 'Available' && (!table.currentReservation || !table.currentReservation.equals(reservation._id))) {
          return res.status(400).json({ message: 'Table is not available' });
        }
        
        // If reservation already had a table, free it up
        if (reservation.table) {
          const oldTable = await Table.findById(reservation.table);
          if (oldTable && oldTable.status === 'Reserved' && oldTable.currentReservation.equals(reservation._id)) {
            oldTable.status = 'Available';
            oldTable.currentReservation = null;
            await oldTable.save();
          }
        }
        
        // Assign new table
        reservation.table = tableId;
        table.status = 'Reserved';
        table.currentReservation = reservation._id;
        await table.save();
      } else if (status === 'Cancelled' || status === 'Completed') {
        // If status is changed to 'Cancelled' or 'Completed', free up the table
        if (reservation.table) {
          const table = await Table.findById(reservation.table);
          if (table && table.status === 'Reserved' && table.currentReservation.equals(reservation._id)) {
            table.status = 'Available';
            table.currentReservation = null;
            await table.save();
            
            // Check waitlist for this time slot and date if coming from non-cancelled state
            if (oldStatus !== 'Cancelled') {
              await processWaitlist(reservation.date, reservation.timeSlot);
            }
          }
        }
      }
    }
    
    await reservation.save();
    
    // Populate the table for response
    const updatedReservation = await Reservation.findById(reservation._id)
      .populate('table', 'tableNumber');
    
    res.json(updatedReservation);
  } catch (error) {
    console.error('Error updating reservation:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/reservations/waitlist
// @desc    Get all waitlisted reservations
// @access  Private (Admin)
router.get('/waitlist', async (req, res) => {
  try {
    const waitlistedReservations = await Reservation.find({ isWaitlisted: true })
      .sort({ date: 1, timeSlot: 1, waitlistPosition: 1 });
    
    res.json(waitlistedReservations);
  } catch (error) {
    console.error('Error fetching waitlisted reservations:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/reservations/tables/status
// @desc    Get all tables with their status
// @access  Private (Admin)
router.get('/tables/status', async (req, res) => {
  try {
    const tables = await Table.find()
      .sort({ tableNumber: 1 })
      .populate('currentReservation', 'name contactNumber reservationCode');
    
    res.json(tables);
  } catch (error) {
    console.error('Error fetching tables status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/reservations/date/:date
// @desc    Get reservations for a specific date
// @access  Private (Admin)
router.get('/date/:date', async (req, res) => {
  try {
    const date = new Date(req.params.date);
    const nextDay = new Date(date);
    nextDay.setDate(date.getDate() + 1);
    
    const reservations = await Reservation.find({
      date: { $gte: date, $lt: nextDay }
    }).sort({ timeSlot: 1 }).populate('table', 'tableNumber');
    
    res.json(reservations);
  } catch (error) {
    console.error('Error fetching reservations by date:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/reservations/:id/status
// @desc    Update reservation status
// @access  Private (Admin)
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({ message: 'Please provide a status' });
    }
    
    // Validate status value
    const validStatuses = ['Pending', 'Confirmed', 'Cancelled', 'Completed', 'Waitlisted'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ 
        message: `Invalid status. Status must be one of: ${validStatuses.join(', ')}` 
      });
    }
    
    // Find the reservation
    const reservation = await Reservation.findById(req.params.id)
      .populate('table', 'tableNumber status');
    
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Update reservation status
    const oldStatus = reservation.status;
    reservation.status = status;
    
    // If status is changing to Confirmed and reservation was waitlisted
    if (status === 'Confirmed' && reservation.isWaitlisted) {
      reservation.isWaitlisted = false;
      reservation.waitlistPosition = null;
      reservation.notifiedFromWaitlist = false;
    }
    
    // If status is changing to Cancelled or Completed and reservation had a table
    if ((status === 'Cancelled' || status === 'Completed') && reservation.table) {
      const table = await Table.findById(reservation.table._id);
      
      if (table && table.status === 'Reserved' && 
          table.currentReservation && 
          table.currentReservation.equals(reservation._id)) {
        table.status = 'Available';
        table.currentReservation = null;
        await table.save();
        
        // Process waitlist for this time slot if a reservation is cancelled
        if (status === 'Cancelled') {
          await processWaitlist(reservation.date, reservation.timeSlot);
        }
      }
    }
    
    await reservation.save();
    
    // Send confirmation email if status changed to Confirmed
    if (oldStatus !== 'Confirmed' && status === 'Confirmed' && !reservation.emailSent) {
      try {
        const tableDetails = reservation.table 
          ? `Table ${reservation.table.tableNumber}`
          : 'To be assigned';
          
        await sendTemplatedEmail(
          reservation.email,
          'reservation_confirmation',
          {
            customerName: reservation.name,
            reservationCode: reservation.reservationCode,
            reservationDate: new Date(reservation.date).toLocaleDateString(),
            reservationTime: reservation.timeSlot,
            numberOfPeople: reservation.numberOfPeople.toString(),
            tableNumber: tableDetails
          }
        );
        reservation.emailSent = true;
        await reservation.save();
      } catch (emailError) {
        console.error('Error sending confirmation email:', emailError);
        // Continue with response even if email fails
      }
    }
    
    res.json({
      id: reservation._id,
      status: reservation.status,
      message: `Reservation status updated to ${status}`
    });
  } catch (error) {
    console.error('Error updating reservation status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to process waitlist when a table becomes available
const processWaitlist = async (date, timeSlot) => {
  try {
    // Find the next waitlisted reservation for this date and time slot
    const waitlistedReservation = await Reservation.findOne({
      date: date,
      timeSlot: timeSlot,
      isWaitlisted: true,
      status: { $nin: ['Cancelled', 'Completed'] }
    }).sort({ waitlistPosition: 1 });
    
    if (!waitlistedReservation) {
      console.log('No waitlisted reservations found for this slot');
      return;
    }
    
    // Find an available table
    const availableTable = await Table.findOne({ status: 'Available' });
    if (!availableTable) {
      console.log('No available tables found');
      return;
    }
    
    // Notify customer from waitlist
    if (!waitlistedReservation.notifiedFromWaitlist) {
      waitlistedReservation.notifiedFromWaitlist = true;
      await waitlistedReservation.save();
      
      // Send waitlist notification email
      try {
        await sendTemplatedEmail(
          waitlistedReservation.email,
          'waiting_list_notification',
          {
            customerName: waitlistedReservation.name,
            reservationCode: waitlistedReservation.reservationCode,
            reservationDate: new Date(waitlistedReservation.date).toLocaleDateString(),
            reservationTime: waitlistedReservation.timeSlot,
            numberOfPeople: waitlistedReservation.numberOfPeople.toString(),
            tableNumber: availableTable.tableNumber.toString()
          }
        );
        console.log(`Waitlist notification email sent to ${waitlistedReservation.email}`);
      } catch (emailError) {
        console.error('Error sending waitlist notification email:', emailError);
      }
    }
  } catch (error) {
    console.error('Error processing waitlist:', error);
  }
};

module.exports = router; 