// src/routes/library.routes.js — Library Statistics Routes
//
// Route overview:
//   GET /api/library/stats          → getLibraryStats
//   GET /api/library/popular-books  → getPopularBooks (bonus)

const express = require('express');
const router = express.Router();

const {
  getLibraryStats,
  getPopularBooks,
} = require('../controllers/library.controller');

router.get('/stats', getLibraryStats);
router.get('/popular-books', getPopularBooks);

module.exports = router;
