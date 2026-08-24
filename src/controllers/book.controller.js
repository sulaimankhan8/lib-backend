// src/controllers/book.controller.js — Book CRUD + Search + Pagination
//
// Each function follows the same pattern:
//   1. Extract data from req (body, params, query)
//   2. Perform Mongoose operation
//   3. Return a consistent response using sendSuccess / sendError
//
// Errors are either handled locally (business-rule errors) or
// passed to the global error handler via next(error).

const Book = require('../models/Book');
const BorrowRecord = require('../models/BorrowRecord');
const { sendSuccess, sendError } = require('../utils/response');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/books
// Create a new book
// ─────────────────────────────────────────────────────────────────────────────
const createBook = async (req, res, next) => {
  try {
    const { title, author, isbn, category, publishedYear, totalCopies } = req.body;

    // Create the document — Mongoose validation runs automatically here.
    // If required fields are missing or types are wrong, an error is thrown
    // and caught by the global error handler (which returns a 400).
    const book = await Book.create({
      title,
      author,
      isbn,
      category,
      publishedYear,
      totalCopies,
    });

    return sendSuccess(res, 201, 'Book created successfully', book);
  } catch (error) {
    next(error); // pass to global error handler
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/books
// Retrieve all books.
// Supports:
//   ?search=<keyword>   — searches title (case-insensitive regex)
//   ?author=<name>      — filters by author (case-insensitive)
//   ?category=<cat>     — filters by category (case-insensitive)
//   ?page=<n>&limit=<n> — pagination
// ─────────────────────────────────────────────────────────────────────────────
const getAllBooks = async (req, res, next) => {
  try {
    const { search, author, category, page = 1, limit = 10 } = req.query;

    // Build a dynamic filter object based on whatever query params are present
    const filter = {};

    if (search) {
      // Case-insensitive regex search on the title field
      filter.title = { $regex: search, $options: 'i' };
    }
    if (author) {
      filter.author = { $regex: author, $options: 'i' };
    }
    if (category) {
      filter.category = { $regex: category, $options: 'i' };
    }

    // Convert page and limit to integers and guard against bad values
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    // Run the query and a count in parallel for efficiency
    const [books, total] = await Promise.all([
      Book.find(filter).skip(skip).limit(limitNum).sort({ createdAt: -1 }),
      Book.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, 'Books retrieved successfully', {
      books,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/books/:id
// Retrieve a single book by its MongoDB ObjectId
// ─────────────────────────────────────────────────────────────────────────────
const getBookById = async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return sendError(res, 404, 'Book not found');
    }

    return sendSuccess(res, 200, 'Book retrieved successfully', book);
  } catch (error) {
    next(error); // CastError (invalid ObjectId) is handled by error middleware → 400
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/books/:id
// Partially update a book's fields
// Note: availableCopies is NOT directly editable through this endpoint.
//       It is managed exclusively by the borrowing system.
// ─────────────────────────────────────────────────────────────────────────────
const updateBook = async (req, res, next) => {
  try {
    // Prevent clients from directly overriding availableCopies
    const { availableCopies, ...updateData } = req.body;

    // When totalCopies changes, shift availableCopies by the same delta so the
    // two counts stay consistent (e.g., totalCopies 5→3 puts 2 copies in stock).
    // Reductions larger than the number of borrowed copies are rejected.
    if (updateData.totalCopies !== undefined) {
      const current = await Book.findById(req.params.id);

      if (!current) {
        return sendError(res, 404, 'Book not found');
      }

      const delta = Number(updateData.totalCopies) - current.totalCopies;
      const projectedAvailable = current.availableCopies + delta;

      if (projectedAvailable < 0) {
        return sendError(
          res,
          400,
          `Cannot set totalCopies to ${updateData.totalCopies}: ${
            current.totalCopies - current.availableCopies
          } copies are currently borrowed`
        );
      }

      updateData.availableCopies = projectedAvailable;
    }

    const book = await Book.findByIdAndUpdate(
      req.params.id,
      updateData,
      {
        new: true,           // return the updated document
        runValidators: true, // run schema validators on the updated fields
      }
    );

    if (!book) {
      return sendError(res, 404, 'Book not found');
    }

    return sendSuccess(res, 200, 'Book updated successfully', book);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/books/:id
// Delete a book by its ObjectId
// ─────────────────────────────────────────────────────────────────────────────
const deleteBook = async (req, res, next) => {
  try {
    // Refuse to delete while copies are still checked out — doing so would
    // leave BorrowRecords pointing at a book that no longer exists.
    const activeLoans = await BorrowRecord.countDocuments({
      book: req.params.id,
      status: { $in: ['BORROWED', 'OVERDUE'] },
    });

    if (activeLoans > 0) {
      return sendError(
        res,
        409,
        `Cannot delete book: ${activeLoans} ${
          activeLoans === 1 ? 'copy is' : 'copies are'
        } still borrowed`
      );
    }

    const book = await Book.findByIdAndDelete(req.params.id);

    if (!book) {
      return sendError(res, 404, 'Book not found');
    }

    return sendSuccess(res, 200, 'Book deleted successfully', null);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/books/:id/borrowings
// Retrieve full borrowing history for a specific book
// The `populate()` call replaces the member ObjectId with the full member document
// ─────────────────────────────────────────────────────────────────────────────
const getBookBorrowings = async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return sendError(res, 404, 'Book not found');
    }

    const borrowings = await BorrowRecord.find({ book: req.params.id })
      .populate('member', 'name email membershipId') // select only relevant fields
      .sort({ issuedAt: -1 });

    return sendSuccess(res, 200, 'Book borrowing history retrieved', {
      book: { _id: book._id, title: book.title, author: book.author },
      borrowings,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBook,
  getAllBooks,
  getBookById,
  updateBook,
  deleteBook,
  getBookBorrowings,
};
