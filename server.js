// server.js — Entry point of the application
// This file loads environment variables, imports the Express app,
// and starts the HTTP server.

require('dotenv').config();

const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 5000;

// Connect to MongoDB, then start the server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📚 Library Management System API`);
    console.log(`📡 Base URL: http://localhost:${PORT}/api\n`);
  });
});
