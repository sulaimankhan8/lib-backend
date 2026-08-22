// src/config/db.js — MongoDB connection
// Uses Mongoose to connect to the database defined in the MONGO_URI env variable.
// This is the only place where the database connection is established.

const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error.message}`);
    process.exit(1); // Exit the process if we cannot connect — the server is useless without a DB
  }
};

module.exports = connectDB;
