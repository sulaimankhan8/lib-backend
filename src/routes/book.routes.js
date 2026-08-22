// src/routes/book.routes.js — Book API Routes
//
// Maps HTTP verbs + paths to controller functions.
// The route file is intentionally thin — all logic lives in the controller.
//
// Route overview:
//   POST   /api/books              → createBook
//   GET    /api/books              → getAllBooks  (supports ?search, ?author, ?category, ?page, ?limit)
//   GET    /api/books/:id          → getBookById
//   PATCH  /api/books/:id          → updateBook
//   DELETE /api/books/:id          → deleteBook
//   GET    /api/books/:id/borrowings → getBookBorrowings

const express = require('express');
const router = express.Router();

const {
  createBook,
  getAllBooks,
  getBookById,
  updateBook,
  deleteBook,
  getBookBorrowings,
} = require('../controllers/book.controller');

router.post('/', createBook);
router.get('/', getAllBooks);
router.get('/:id', getBookById);
router.patch('/:id', updateBook);
router.delete('/:id', deleteBook);
router.get('/:id/borrowings', getBookBorrowings);

module.exports = router;
