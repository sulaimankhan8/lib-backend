// src/routes/borrow.routes.js — Borrow API Routes
//
// Route overview:
//   POST  /api/borrow                    → issueBook
//   GET   /api/borrow                    → getBorrowRecords (supports ?status=BORROWED|RETURNED|OVERDUE)
//   GET   /api/borrow/overdue            → getOverdueRecords (bonus)
//   PATCH /api/borrow/:borrowId/return   → returnBook
//
// Note: /overdue must be defined BEFORE /:borrowId to avoid Express
// treating "overdue" as an ObjectId parameter.

const express = require('express');
const router = express.Router();

const {
  issueBook,
  returnBook,
  getBorrowRecords,
  getOverdueRecords,
} = require('../controllers/borrow.controller');

router.post('/', issueBook);
router.get('/', getBorrowRecords);
router.get('/overdue', getOverdueRecords);         // ← must be before /:borrowId
router.patch('/:borrowId/return', returnBook);

module.exports = router;
