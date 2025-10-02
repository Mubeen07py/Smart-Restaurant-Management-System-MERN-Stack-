const express = require('express');
const router = express.Router();
const Reservation = require('../models/Reservation');
const Table = require('../models/Table');
const { sendTemplatedEmail } = require('../utils/emailService');
require('dotenv').config();

// GET all reservations (this is an admin route, but kept for backward compatibility)
router.get('/', async (req, res) => {
  try {
    const reservations = await Reservation.find();
    res.json(reservations);
  } catch (err) {
    console.error('Error fetching reservations:', err);
    res.status(500).json({ message: 'Error fetching reservations' });
  }
});

// GET reservation by reservation code
router.get('/code/:reservationCode', async (req, res) => {
  try {
    const reservation = await Reservation.findOne({ reservationCode: req.params.reservationCode })
      .populate('table', 'tableNumber');
    
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    res.json(reservation);
  } catch (err) {
    console.error('Error fetching reservation by code:', err);
    res.status(500).json({ message: 'Error fetching reservation' });
  }
});

// GET available tables for a specific date and time slot
router.get('/available-tables', async (req, res) => {
  try {
    const { date, timeSlot, people, location } = req.query;
    
    if (!date || !timeSlot) {
      return res.status(400).json({ message: 'Please provide date and time slot' });
    }
    
    const numberOfPeople = parseInt(people) || 1;
    
    // Find reservations for the given date and time slot
    const reservations = await Reservation.find({
      date: new Date(date),
      timeSlot,
      status: { $in: ['Pending', 'Confirmed'] }
    }).populate('table');
    
    // Create a map of partially booked tables with their remaining capacity
    const partiallyBookedTables = {};
    const fullyReservedTableIds = [];
    
    // Process each reservation to track table usage
    reservations.forEach(reservation => {
      if (reservation.table) {
        const tableId = reservation.table._id.toString();
        const peopleCount = reservation.numberOfPeople || 0;
        const tableCapacity = reservation.table.capacity || 0;
        
        // If the table is already in our partial map, update the count
        if (partiallyBookedTables[tableId]) {
          partiallyBookedTables[tableId].occupiedSeats += peopleCount;
          
          // If the table is now fully booked, move it to fully reserved
          if (partiallyBookedTables[tableId].occupiedSeats >= tableCapacity) {
            fullyReservedTableIds.push(tableId);
            delete partiallyBookedTables[tableId];
          }
        } else {
          // First reservation for this table
          if (peopleCount < tableCapacity) {
            // Table still has room
            partiallyBookedTables[tableId] = {
              tableNumber: reservation.table.tableNumber,
              capacity: tableCapacity,
              occupiedSeats: peopleCount,
              availableSeats: tableCapacity - peopleCount
            };
          } else {
            // Table is fully booked
            fullyReservedTableIds.push(tableId);
          }
        }
      }
    });
    
    // Find available tables with appropriate capacity for the party size
    const availableTablesQuery = {
      capacity: { $gte: numberOfPeople }
    };
    
    // Add location filter if provided
    if (location) {
      availableTablesQuery.location = location;
    }
    
    const allPotentialTables = await Table.find(availableTablesQuery).sort({ tableNumber: 1 });
    
    // Filter out tables that are fully reserved for this time slot
    const availableTables = allPotentialTables.filter(
      table => !fullyReservedTableIds.includes(table._id.toString())
    );
    
    // Add partially booked tables that still have enough capacity
    const shareableTables = [];
    const tablesByLocation = {};
    
    // Process completely free tables
    availableTables.forEach(table => {
      const tableId = table._id.toString();
      
      // Check if this is a partially booked table
      if (partiallyBookedTables[tableId]) {
        // Only include if it has enough remaining seats
        if (partiallyBookedTables[tableId].availableSeats >= numberOfPeople) {
          const tableData = {
            id: table._id,
            tableNumber: table.tableNumber,
            capacity: table.capacity,
            location: table.location,
            isShared: true,
            availableSeats: partiallyBookedTables[tableId].availableSeats,
            occupiedSeats: partiallyBookedTables[tableId].occupiedSeats
          };
          
          shareableTables.push(tableData);
          
          // Group by location
          if (!tablesByLocation[table.location]) {
            tablesByLocation[table.location] = [];
          }
          tablesByLocation[table.location].push(tableData);
        }
      } else {
        // This is a completely free table
        const tableData = {
          id: table._id,
          tableNumber: table.tableNumber,
          capacity: table.capacity,
          location: table.location,
          isShared: false
        };
        
        // Add to location groups
        if (!tablesByLocation[table.location]) {
          tablesByLocation[table.location] = [];
        }
        tablesByLocation[table.location].push(tableData);
      }
    });
    
    // Combine complete tables and shareable tables
    const finalAvailableTables = availableTables
      .filter(table => !partiallyBookedTables[table._id.toString()])
      .map(table => ({
        id: table._id,
        tableNumber: table.tableNumber,
        capacity: table.capacity,
        location: table.location,
        isShared: false
      }))
      .concat(shareableTables);
    
    res.json({
      date,
      timeSlot,
      people: numberOfPeople,
      availableTables: finalAvailableTables,
      tablesByLocation,
      partiallyBookedTables
    });
  } catch (err) {
    console.error('Error fetching available tables:', err);
    res.status(500).json({ message: 'Error fetching available tables' });
  }
});

// GET available time slots for a specific date
router.get('/available-time-slots', async (req, res) => {
  try {
    const { date, people } = req.query;
    
    if (!date) {
      return res.status(400).json({ message: 'Please provide a date' });
    }
    
    const numberOfPeople = parseInt(people) || 1;
    
    // Normalize the date to midnight UTC for consistent comparison
    const normalizedDate = new Date(date);
    normalizedDate.setUTCHours(0, 0, 0, 0);

    // Get all time slots from the system
    const timeSlots = [
      'Breakfast: 7:00 AM - 8:00 AM',
      'Breakfast: 8:00 AM - 9:00 AM',
      'Breakfast: 9:00 AM - 10:00 AM',
      'Breakfast: 10:00 AM - 11:00 AM',
      'Lunch: 11:30 AM - 12:30 PM',
      'Lunch: 12:30 PM - 1:30 PM',
      'Lunch: 1:30 PM - 2:30 PM',
      'Lunch: 2:30 PM - 3:30 PM',
      'Dinner: 5:00 PM - 6:00 PM',
      'Dinner: 6:00 PM - 7:00 PM',
      'Dinner: 7:00 PM - 8:00 PM',
      'Dinner: 8:00 PM - 9:00 PM',
      'Dinner: 9:00 PM - 10:00 PM',
    ];
    
    // Find all existing reservations for the given date
    const reservations = await Reservation.find({
      date: normalizedDate,
      status: { $in: ['Pending', 'Confirmed'] }
    }).populate('table');
    
    // Get all tables
    const allTables = await Table.find({});
    const totalTableCount = allTables.length;
    
    // Calculate how many tables are needed for the party
    const tablesNeeded = Math.ceil(numberOfPeople / 5);
    
    // Check each time slot for availability
    const availableTimeSlots = [];
    
    for (const timeSlot of timeSlots) {
      // Filter reservations by this time slot
      const timeSlotReservations = reservations.filter(r => r.timeSlot === timeSlot);
      
      // Count reserved tables in this time slot
      const reservedTables = timeSlotReservations.reduce((count, reservation) => {
        return count + (reservation.table ? 1 : 0);
      }, 0);
      
      // Calculate available tables in this time slot
      const availableTableCount = totalTableCount - reservedTables;
      
      // If we have enough tables available, add this time slot to the available list
      if (availableTableCount >= tablesNeeded) {
        availableTimeSlots.push(timeSlot);
      }
    }
    
    // Check if current time makes some time slots unavailable for today
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    
    if (normalizedDate.getTime() === today.getTime()) {
      const currentHour = new Date().getHours();
      const currentMinutes = new Date().getMinutes();
      
      // Filter out time slots that have already passed for today
      return res.json({
        date,
        people: numberOfPeople,
        availableTimeSlots: availableTimeSlots.filter(timeSlot => {
          const timeStart = timeSlot.split(' - ')[0].split(' ').slice(-2).join(' ');
          const [time, period] = timeStart.split(' ');
          let [hours, minutes] = time.split(':').map(Number);
          
          if (period.toLowerCase() === 'pm' && hours !== 12) hours += 12;
          if (period.toLowerCase() === 'am' && hours === 12) hours = 0;
          
          // If this time slot has already passed for today, filter it out
          return !(hours < currentHour || (hours === currentHour && minutes <= currentMinutes));
        })
      });
    }
    
    return res.json({
      date,
      people: numberOfPeople,
      availableTimeSlots
    });
  } catch (err) {
    console.error('Error fetching available time slots:', err);
    res.status(500).json({ message: 'Error fetching available time slots' });
  }
});

// GET direct available tables (for the new table card selection UI)
router.get('/direct-available-tables', async (req, res) => {
  try {
    const { date, people, location } = req.query;
    
    if (!date) {
      return res.status(400).json({ message: 'Please provide a date' });
    }
    
    const numberOfPeople = parseInt(people) || 1;
    
    // Find all existing reservations for the given date
    const allReservations = await Reservation.find({
      date: new Date(date),
      status: { $in: ['Pending', 'Confirmed'] }
    }).populate('table');
    
    // Get all tables
    let availableTablesQuery = {};
    
    // Add location filter if provided
    if (location) {
      availableTablesQuery.location = location;
    }
    
    const allTables = await Table.find(availableTablesQuery);
    
    // Track partial bookings
    const partiallyBookedTables = {};
    const tablesWithCurrentBookingCount = {};
    
    // Calculate each table's current booking count from reservations
    allReservations.forEach(reservation => {
      if (reservation.table) {
        const tableId = reservation.table._id.toString();
        if (!tablesWithCurrentBookingCount[tableId]) {
          tablesWithCurrentBookingCount[tableId] = 0;
        }
        tablesWithCurrentBookingCount[tableId] += reservation.numberOfPeople;
      }
    });
    
    // Filter tables based on availability and capacity
    const availableTables = allTables.filter(table => {
      const tableId = table._id.toString();
      const currentBookingCount = tablesWithCurrentBookingCount[tableId] || 0;
      const remainingCapacity = table.capacity - currentBookingCount;
      
      // If table is fully booked
      if (remainingCapacity <= 0) return false;
      
      // If this table has enough space for the entire party
      if (remainingCapacity >= numberOfPeople) {
        // Check if it's partially booked
        if (currentBookingCount > 0) {
          partiallyBookedTables[tableId] = currentBookingCount;
        }
        return true;
      }
      
      // If the party is small enough, it could join a partially booked table
      if (numberOfPeople <= remainingCapacity && currentBookingCount > 0) {
        partiallyBookedTables[tableId] = currentBookingCount;
        return true;
      }
      
      return false;
    });
    
    // Convert tables to a more friendly format for the frontend
    const formattedTables = availableTables.map(table => ({
      id: table._id,
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      remainingCapacity: table.capacity - (tablesWithCurrentBookingCount[table._id.toString()] || 0),
      location: table.location
    }));
    
    // Group tables by location for UI display
    const tablesByLocation = {};
    formattedTables.forEach(table => {
      if (!tablesByLocation[table.location]) {
        tablesByLocation[table.location] = [];
      }
      tablesByLocation[table.location].push(table);
    });
    
    res.json({
      date,
      people: numberOfPeople,
      availableTables: formattedTables,
      tablesByLocation,
      partiallyBookedTables
    });
  } catch (err) {
    console.error('Error fetching direct available tables:', err);
    res.status(500).json({ message: 'Error fetching available tables' });
  }
});

// POST a new reservation
router.post('/', async (req, res) => {
  try {
    const { name, email, numberOfPeople, date, timeSlot, contactNumber, tableId, specialRequests } = req.body;

    // Normalize the date to midnight UTC for consistent comparison
    const normalizedDate = new Date(date);
    normalizedDate.setUTCHours(0, 0, 0, 0);

    // BACKEND VALIDATION
    const existingReservation = await Reservation.findOne({
      email: email.toLowerCase(), // Case-insensitive email comparison
      date: normalizedDate,
      timeSlot,
      status: { $nin: ['Cancelled'] }
    });

    if (existingReservation) {
      console.log(`Duplicate reservation found for email: ${email}, date: ${normalizedDate}, timeSlot: ${timeSlot}`);
      return res.status(400).json({
        message: 'You already have a reservation for this date and time slot. Please choose a different time slot or cancel your existing reservation.',
      });
    }

    // Validation checks
    if (!name || name.length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters long' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }
    if (!numberOfPeople || numberOfPeople < 1 || numberOfPeople > 10) {
      return res.status(400).json({ message: 'Number of people must be between 1 and 10' });
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (!date || normalizedDate < today) {
      return res.status(400).json({ message: 'Date must be today or in the future' });
    }

    if (!timeSlot) {
      return res.status(400).json({ message: 'Time slot is required' });
    }

    const currentTime = new Date();
    const isToday = normalizedDate.toDateString() === today.toDateString();
    if (isToday) {
      const timeSlotStart = timeSlot.split(' - ')[0].split(' ').slice(-2).join(' ');
      const [time, period] = timeSlotStart.split(' ');
      let [hours, minutes] = time.split(':').map(Number);

      if (period.toLowerCase() === 'pm' && hours !== 12) hours += 12;
      if (period.toLowerCase() === 'am' && hours === 12) hours = 0;

      const slotStartTime = new Date(normalizedDate);
      slotStartTime.setHours(hours, minutes, 0, 0);

      if (slotStartTime < currentTime) {
        return res.status(400).json({ message: 'This time slot has already passed for today.' });
      }
    }

    if (!contactNumber || !/^[0-9]{10}$/.test(contactNumber)) {
      return res.status(400).json({ message: 'Contact number must be a valid 10-digit number' });
    }

    // Get the table data
    let table = null;
    if (tableId) {
      table = await Table.findById(tableId);
      if (!table) {
        return res.status(404).json({ message: 'Table not found' });
      }
      
      // Check if this table is already booked for this time slot
      const existingTableReservation = await Reservation.find({
        table: tableId,
        date: normalizedDate,
        timeSlot,
        status: { $in: ['Pending', 'Confirmed'] }
      });
      
      // If there are existing reservations for this table, check if it can accommodate partial booking
      if (existingTableReservation.length > 0) {
        // Calculate current occupancy
        const currentOccupancy = existingTableReservation.reduce((sum, res) => sum + res.numberOfPeople, 0);
        const remainingCapacity = table.capacity - currentOccupancy;
        
        // If there's not enough space, reject the reservation
        if (remainingCapacity < numberOfPeople) {
          return res.status(400).json({ 
            message: `This table does not have enough remaining capacity. It currently has ${remainingCapacity} seats available.`
          });
        }
      }
    }

    // Create the reservation
    const reservation = new Reservation({
      name,
      email: email.toLowerCase(), // Store email in lowercase
      numberOfPeople,
      date: normalizedDate,
      timeSlot,
      contactNumber,
      table: tableId,
      specialRequests,
      status: 'Pending'
    });

    await reservation.save();
    
    // Update table status
    if (table) {
      table.status = 'Reserved';
      await table.save();
    }

    // Send confirmation email
    try {
      await sendTemplatedEmail(
        email.toLowerCase(),
        'reservation_confirmation',
        {
          customerName: name,
          reservationCode: reservation.reservationCode,
          reservationDate: normalizedDate.toLocaleDateString(),
          reservationTime: timeSlot,
          numberOfPeople: numberOfPeople.toString(),
          tableNumber: table ? table.tableNumber.toString() : 'To be assigned'
        }
      );
    } catch (emailError) {
      console.error('Error sending reservation email:', emailError);
      // Continue even if email fails
    }

    res.status(201).json(reservation);
  } catch (err) {
    console.error('Error creating reservation:', err);
    res.status(500).json({ message: 'Error creating reservation' });
  }
});

// POST a new reservation with table selection
router.post('/with-tables', async (req, res) => {
  try {
    const { 
      name, 
      email, 
      numberOfPeople, 
      date, 
      timeSlot, 
      contactNumber, 
      specialRequests,
      selectedTables 
    } = req.body;

    // Validate input
    if (!name || !email || !numberOfPeople || !date || !timeSlot || !contactNumber || !selectedTables || selectedTables.length === 0) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    // Normalize the date to midnight UTC for consistent comparison
    const normalizedDate = new Date(date);
    normalizedDate.setUTCHours(0, 0, 0, 0);

    // Check for duplicate reservation
    const existingReservation = await Reservation.findOne({
      email: email.toLowerCase(),
      date: normalizedDate,
      timeSlot,
      status: { $nin: ['Cancelled'] }
    });

    if (existingReservation) {
      return res.status(400).json({
        message: 'You already have a reservation for this date and time slot. Please choose a different time slot or cancel your existing reservation.',
      });
    }

    // Validate each selected table
    for (const tableId of selectedTables) {
      const table = await Table.findById(tableId);
      
      if (!table) {
        return res.status(404).json({ message: `Table with ID ${tableId} not found` });
      }
      
      // Check if this table already has reservations for this time slot
      const existingTableReservations = await Reservation.find({
        table: tableId,
        date: normalizedDate,
        timeSlot,
        status: { $in: ['Pending', 'Confirmed'] }
      });
      
      // If there are existing reservations, make sure there's enough capacity for this new reservation
      if (existingTableReservations.length > 0) {
        const currentOccupancy = existingTableReservations.reduce((sum, res) => sum + res.numberOfPeople, 0);
        const remainingCapacity = table.capacity - currentOccupancy;
        
        if (remainingCapacity < numberOfPeople) {
          return res.status(400).json({ 
            message: `Table ${table.tableNumber} does not have enough remaining capacity. It currently has ${remainingCapacity} seats available.`
          });
        }
      }
    }

    // Create the reservation with the first table (if we need to support multiple tables for large parties)
    const reservation = new Reservation({
      name,
      email: email.toLowerCase(),
      numberOfPeople,
      date: normalizedDate,
      timeSlot,
      contactNumber,
      specialRequests: specialRequests || '',
      table: selectedTables[0], // Primary table (first selected)
      tables: selectedTables, // All selected tables (for future use with multiple tables)
      status: 'Pending'
    });

    await reservation.save();

    // Update tables' status
    for (const tableId of selectedTables) {
      const table = await Table.findById(tableId);
      if (table) {
        // Mark the table as reserved if it wasn't already
        if (table.status === 'Available') {
          table.status = 'Reserved';
          await table.save();
        }
      }
    }

    // Send confirmation email
    try {
      await sendTemplatedEmail(
        email.toLowerCase(),
        'reservation_confirmation',
        {
          customerName: name,
          reservationDate: new Date(normalizedDate).toLocaleDateString(),
          reservationTime: timeSlot,
          numberOfPeople,
          tableNumber: await getTableNumbers(selectedTables),
          reservationCode: reservation.reservationCode
        }
      );
    } catch (emailError) {
      console.error('Error sending reservation email:', emailError);
      // Continue with the reservation process even if email fails
    }

    res.status(201).json({
      message: 'Reservation created successfully',
      reservation: {
        ...reservation.toObject(),
        table: await getTableDetails(selectedTables[0]) // Include table details in response
      }
    });
  } catch (err) {
    console.error('Error creating reservation with tables:', err);
    res.status(500).json({ message: 'Error creating reservation' });
  }
});

// Helper function to get table numbers for email
const getTableNumbers = async (tableIds) => {
  const tables = await Table.find({ _id: { $in: tableIds } });
  return tables.map(t => t.tableNumber).join(', ');
};

// Helper function to get table details
const getTableDetails = async (tableId) => {
  return await Table.findById(tableId);
};

// PUT to update a reservation
router.put('/:id', async (req, res) => {
  try {
    const { name, email, numberOfPeople, date, timeSlot, contactNumber, tableId, specialRequests } = req.body;

    // Find the reservation
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Don't allow updating cancelled reservations
    if (reservation.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cannot update a cancelled reservation' });
    }
    
    // Don't allow updating completed reservations
    if (reservation.status === 'Completed') {
      return res.status(400).json({ message: 'Cannot update a completed reservation' });
    }

    // Normalize the date to midnight UTC for consistent comparison
    const normalizedDate = date ? new Date(date) : reservation.date;
    if (date) {
      normalizedDate.setUTCHours(0, 0, 0, 0);
    }

    // Check for existing reservation with the same email, date, and time slot, excluding the current reservation
    if (date || timeSlot || email) {
      const existingReservation = await Reservation.findOne({
        email: email ? email.toLowerCase() : reservation.email,
        date: normalizedDate,
        timeSlot: timeSlot || reservation.timeSlot,
        _id: { $ne: req.params.id },
        status: { $nin: ['Cancelled'] }
      });

      if (existingReservation) {
        return res.status(400).json({
          message: 'You already have a reservation for this date and time slot. Please choose a different time slot or cancel your existing reservation.',
        });
      }
    }

    // Validation checks
    if (name && name.length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters long' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }
    if (numberOfPeople && (numberOfPeople < 1 || numberOfPeople > 10)) {
      return res.status(400).json({ message: 'Number of people must be between 1 and 10' });
    }

    if (date) {
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      if (normalizedDate < today) {
        return res.status(400).json({ message: 'Date must be today or in the future' });
      }
    }

    if (date || timeSlot) {
      const currentTime = new Date();
      const checkDate = normalizedDate;
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const isToday = checkDate.toDateString() === today.toDateString();
      
      if (isToday) {
        const timeToCheck = timeSlot || reservation.timeSlot;
        const timeSlotStart = timeToCheck.split(' - ')[0].split(' ').slice(-2).join(' ');
        const [time, period] = timeSlotStart.split(' ');
        let [hours, minutes] = time.split(':').map(Number);

        if (period.toLowerCase() === 'pm' && hours !== 12) hours += 12;
        if (period.toLowerCase() === 'am' && hours === 12) hours = 0;

        const slotStartTime = new Date(checkDate);
        slotStartTime.setHours(hours, minutes, 0, 0);

        if (slotStartTime < currentTime) {
          return res.status(400).json({ message: 'This time slot has already passed for today.' });
        }
      }
    }

    if (contactNumber && !/^[0-9]{10}$/.test(contactNumber)) {
      return res.status(400).json({ message: 'Contact number must be a valid 10-digit number' });
    }
    
    // Handle table change
    let isWaitlisted = reservation.isWaitlisted;
    let oldTableId = reservation.table ? reservation.table.toString() : null;
    let newTableId = tableId || oldTableId;
    
    if (tableId && tableId !== oldTableId) {
      // Verify the new table exists
      const table = await Table.findById(tableId);
      
      if (!table) {
        return res.status(404).json({ message: 'Table not found' });
      }
      
      // Check if the table is already reserved for this time slot
      const existingTableReservation = await Reservation.findOne({
        date: normalizedDate,
        timeSlot: timeSlot || reservation.timeSlot,
        table: tableId,
        _id: { $ne: req.params.id },
        status: { $in: ['Pending', 'Confirmed'] }
      });
      
      if (existingTableReservation) {
        // Table is taken, move to waitlist
        isWaitlisted = true;
        newTableId = null;
        
        // Calculate waitlist position if changing to waitlist
        if (!reservation.isWaitlisted) {
          // Find the highest current waitlist position for this date and time slot
          const highestWaitlist = await Reservation.findOne({
            date: normalizedDate,
            timeSlot: timeSlot || reservation.timeSlot,
            isWaitlisted: true
          }).sort({ waitlistPosition: -1 });
          
          const waitlistPosition = highestWaitlist ? highestWaitlist.waitlistPosition + 1 : 1;
          reservation.waitlistPosition = waitlistPosition;
        }
      } else {
        // Table is available
        isWaitlisted = false;
        reservation.waitlistPosition = null;
        
        // Check table capacity
        if (table.capacity < (numberOfPeople || reservation.numberOfPeople)) {
          return res.status(400).json({ 
            message: `Table capacity (${table.capacity}) is not enough for ${numberOfPeople || reservation.numberOfPeople} people` 
          });
        }
      }
    }
    
    // Update the fields
    if (name) reservation.name = name;
    if (email) reservation.email = email.toLowerCase();
    if (numberOfPeople) reservation.numberOfPeople = numberOfPeople;
    if (date) reservation.date = normalizedDate;
    if (timeSlot) reservation.timeSlot = timeSlot;
    if (contactNumber) reservation.contactNumber = contactNumber;
    if (specialRequests !== undefined) reservation.specialRequests = specialRequests;
    
    reservation.table = newTableId;
    reservation.isWaitlisted = isWaitlisted;
    if (!isWaitlisted) {
      reservation.status = 'Pending';
    } else {
      reservation.status = 'Waitlisted';
    }

    await reservation.save();
    
    // If the table has changed, update the old table status if needed
    if (oldTableId && oldTableId !== newTableId) {
      const oldTable = await Table.findById(oldTableId);
      if (oldTable && oldTable.currentReservation && oldTable.currentReservation.toString() === req.params.id) {
        oldTable.status = 'Available';
        oldTable.currentReservation = null;
        await oldTable.save();
      }
    }

    // Populate the table for response
    const updatedReservation = await Reservation.findById(reservation._id)
      .populate('table', 'tableNumber');
      
    res.json(updatedReservation);
  } catch (err) {
    console.error('Error updating reservation:', err);
    res.status(400).json({ message: err.message });
  }
});

// DELETE to cancel a reservation
router.delete('/:id', async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    
    // Don't allow cancelling completed reservations
    if (reservation.status === 'Completed') {
      return res.status(400).json({ message: 'Cannot cancel a completed reservation' });
    }
    
    // Update status instead of actually deleting
    reservation.status = 'Cancelled';
    
    // If the reservation had a table, free it up
    if (reservation.table) {
      const table = await Table.findById(reservation.table);
      if (table && table.currentReservation && table.currentReservation.toString() === req.params.id) {
        table.status = 'Available';
        table.currentReservation = null;
        await table.save();
        
        // Check waitlist for this time slot and date
        await processWaitlist(reservation.date, reservation.timeSlot);
      }
    }
    
    await reservation.save();
    
    res.json({ message: 'Reservation cancelled successfully' });
  } catch (err) {
    console.error('Error cancelling reservation:', err);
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
    
    // Find an available table with enough capacity
    const availableTable = await Table.findOne({ 
      status: 'Available',
      capacity: { $gte: waitlistedReservation.numberOfPeople }
    });
    
    if (!availableTable) {
      console.log('No suitable available tables found');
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