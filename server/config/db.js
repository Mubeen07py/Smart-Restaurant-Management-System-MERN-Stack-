const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  try {
    // Get MongoDB URI from environment variables or use default
    const mongoURI = process.env.MONGO_URI ;
    
    const conn = await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    
    // Initialize tables when connected
    await initializeTables();
    
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    process.exit(1);
  }
};

// Initialize tables in the database (10 fixed tables)
const initializeTables = async () => {
  try {
    const Table = require('../models/Table');
    
    // Check if tables already exist
    const tableCount = await Table.countDocuments();
    if (tableCount > 0) {
      console.log(`Tables already initialized (${tableCount} tables)`);
      return;
    }
    
    // Define table capacities
    const tableCapacities = [
      2, 2, 4, 4, 4, 6, 6, 8, 8, 10
    ];
    
    // Create tables
    const tables = [];
    for (let i = 0; i < 10; i++) {
      tables.push({
        tableNumber: i + 1,
        capacity: tableCapacities[i],
        status: 'Available'
      });
    }
    
    await Table.insertMany(tables);
    console.log(`Initialized ${tables.length} tables`);
  } catch (error) {
    console.error(`Error initializing tables: ${error.message}`);
  }
};

module.exports = connectDB;