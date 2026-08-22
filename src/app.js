// src/app.js — Express Application Setup
//
// This file:
//   1. Creates the Express app
//   2. Registers global middleware (JSON body parsing)
//   3. Mounts all route groups under /api
//   4. Handles 404 for unknown routes
//   5. Registers the global error handler (MUST be last)
//
// server.js is responsible for connecting to the DB and starting the HTTP server.
// Separating the app from the server makes testing and modularity easier.

const express = require('express');

const bookRoutes = require('./routes/book.routes');
const memberRoutes = require('./routes/member.routes');
const borrowRoutes = require('./routes/borrow.routes');
const libraryRoutes = require('./routes/library.routes');
const errorHandler = require('./middleware/error.middleware');

const app = express();

// ── Global Middleware ────────────────────────────────────────────────────────
// Parse incoming JSON request bodies so that req.body is populated
app.use(express.json());

// ── Health Check ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '📚 Library Management System API is running',
    version: '1.0.0',
    endpoints: {
      books: '/api/books',
      members: '/api/members',
      borrow: '/api/borrow',
      library: '/api/library',
    },
  });
});

// ── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/books', bookRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/borrow', borrowRoutes);
app.use('/api/library', libraryRoutes);

// ── 404 Handler ──────────────────────────────────────────────────────────────
// Catches any request that didn't match a route above
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ── Global Error Handler ─────────────────────────────────────────────────────
// Must be registered AFTER all routes and other middleware
app.use(errorHandler);

module.exports = app;
