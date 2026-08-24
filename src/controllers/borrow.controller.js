// src/controllers/borrow.controller.js — Borrowing & Return Business Logic
//
// This is the most important controller. It contains the core library rules.
// All state changes are CONCURRENCY-SAFE: availability checks happen inside
// atomic MongoDB updates, never as a separate read-then-write.
//
// ISSUE BOOK flow:
//   1. Parse bookId and memberId from the request body
//   2. Find the Book document — return 404 if it doesn't exist
//   3. Find the Member document — return 404 if they don't exist
//   4. Verify the member is active — return 400 if inactive
//   5. Duplicate-borrow pre-check (friendly message; the partial unique index
//      on BorrowRecord is the real enforcement)
//   6. ATOMICALLY claim a copy (findOneAndUpdate matches only when a copy is free)
//   7. Create a BorrowRecord (dueDate = issuedAt + 14 days) — restore the copy
//      if creation fails, so inventory can't drift
//
// RETURN BOOK flow:
//   1. Conditionally update the BorrowRecord (status != RETURNED) — only ONE
//      concurrent return can match, preventing double copy-restores
//   2. Increment book.availableCopies exactly once
//   3. Return the populated record

const BorrowRecord = require('../models/BorrowRecord');
const Book = require('../models/Book');
const Member = require('../models/Member');
const { sendSuccess, sendError } = require('../utils/response');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/borrow
// Issue a book to a member
// ─────────────────────────────────────────────────────────────────────────────
const issueBook = async (req, res, next) => {
  try {
    const { bookId, memberId } = req.body;

    // ── Validate input presence ──────────────────────────────────────────────
    if (!bookId || !memberId) {
      return sendError(res, 400, 'Both bookId and memberId are required');
    }

    // ── Rule 1 & 2: Find book and member ─────────────────────────────────────
    const book = await Book.findById(bookId);
    if (!book) {
      return sendError(res, 404, 'Book not found');
    }

    const member = await Member.findById(memberId);
    if (!member) {
      return sendError(res, 404, 'Member not found');
    }

    // ── Rule 3: Member must be active ────────────────────────────────────────
    if (!member.active) {
      return sendError(res, 400, 'Inactive members cannot borrow books');
    }

    // ── Rule 5: No duplicate active borrowing ─────────────────────────────────
    // Fast pre-check for a friendly error message. The real guarantee is the
    // partial unique index — a true race surfaces as Mongo 11000 below.
    const existingBorrow = await BorrowRecord.findOne({
      book: bookId,
      member: memberId,
      status: 'BORROWED',
    });

    if (existingBorrow) {
      return sendError(
        res,
        400,
        'This member already has an active borrowing for this book'
      );
    }

    // ── Rule 4: Atomically claim a free copy ──────────────────────────────────
    // The filter re-checks availability INSIDE MongoDB, so two concurrent
    // requests can never both claim the last copy (no read-then-write gap).
    const claimedBook = await Book.findOneAndUpdate(
      { _id: bookId, availableCopies: { $gt: 0 } },
      { $inc: { availableCopies: -1 } },
      { new: true }
    );

    if (!claimedBook) {
      return sendError(res, 400, 'No copies of this book are currently available');
    }

    // ── Create the borrow record ──────────────────────────────────────────────
    const issuedAt = new Date();
    const dueDate = new Date(issuedAt);
    dueDate.setDate(dueDate.getDate() + 14); // 14-day loan period

    let borrowRecord;
    try {
      borrowRecord = await BorrowRecord.create({
        book: bookId,
        member: memberId,
        issuedAt,
        dueDate,
      });
    } catch (createError) {
      // Compensate: put the claimed copy back so inventory stays accurate
      await Book.findByIdAndUpdate(bookId, { $inc: { availableCopies: 1 } });

      if (createError.code === 11000) {
        // Lost the race against a concurrent identical issue (unique index)
        return sendError(
          res,
          400,
          'This member already has an active borrowing for this book'
        );
      }
      throw createError;
    }

    // Populate book and member details in the response so the client
    // sees full objects instead of raw ObjectIds
    const populatedRecord = await BorrowRecord.findById(borrowRecord._id)
      .populate('book', 'title author isbn')
      .populate('member', 'name email membershipId');

    return sendSuccess(res, 201, 'Book issued successfully', populatedRecord);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/borrow/:borrowId/return
// Return a borrowed book
// No request body needed — the borrowId in the URL is sufficient
// ─────────────────────────────────────────────────────────────────────────────
const returnBook = async (req, res, next) => {
  try {
    const { borrowId } = req.params;

    // ── Conditional update: only succeeds if not already RETURNED ─────────────
    // Matching happens INSIDE MongoDB, so two simultaneous returns cannot both
    // pass a status check — the loser gets null instead of double-incrementing
    // availableCopies. OVERDUE records are still returnable.
    const borrowRecord = await BorrowRecord.findOneAndUpdate(
      { _id: borrowId, status: { $ne: 'RETURNED' } },
      { $set: { returnedAt: new Date(), status: 'RETURNED' } },
      { new: true }
    );

    if (!borrowRecord) {
      // Distinguish "never existed" (404) from "already returned" (400)
      const exists = await BorrowRecord.findById(borrowId);
      if (!exists) {
        return sendError(res, 404, 'Borrow record not found');
      }
      return sendError(res, 400, 'This book has already been returned');
    }

    // ── Rule 7: Increment availableCopies — runs exactly once per return ──────
    await Book.findByIdAndUpdate(borrowRecord.book, {
      $inc: { availableCopies: 1 },
    });

    // Populate for a rich response
    const populatedRecord = await BorrowRecord.findById(borrowId)
      .populate('book', 'title author isbn')
      .populate('member', 'name email membershipId');

    return sendSuccess(res, 200, 'Book returned successfully', populatedRecord);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/borrow
// List borrow records, with optional status filter
//   ?status=BORROWED  → only currently borrowed books
//   ?status=RETURNED  → only returned books
//   ?status=OVERDUE   → only overdue books
// ─────────────────────────────────────────────────────────────────────────────
const getBorrowRecords = async (req, res, next) => {
  try {
    const { status } = req.query;

    const filter = {};
    if (status) {
      const validStatuses = ['BORROWED', 'RETURNED', 'OVERDUE'];
      if (!validStatuses.includes(status.toUpperCase())) {
        return sendError(
          res,
          400,
          `Invalid status. Use one of: ${validStatuses.join(', ')}`
        );
      }
      filter.status = status.toUpperCase();
    }

    const records = await BorrowRecord.find(filter)
      .populate('book', 'title author isbn')
      .populate('member', 'name email membershipId')
      .sort({ issuedAt: -1 });

    return sendSuccess(res, 200, 'Borrow records retrieved successfully', records);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/borrow/overdue
// Bonus endpoint: list all overdue books (BORROWED status past dueDate)
// Also marks them as OVERDUE in the database
// ─────────────────────────────────────────────────────────────────────────────
const getOverdueRecords = async (req, res, next) => {
  try {
    const now = new Date();

    // Mark any BORROWED records past their dueDate as OVERDUE
    await BorrowRecord.updateMany(
      { status: 'BORROWED', dueDate: { $lt: now } },
      { $set: { status: 'OVERDUE' } }
    );

    const overdueRecords = await BorrowRecord.find({ status: 'OVERDUE' })
      .populate('book', 'title author isbn')
      .populate('member', 'name email membershipId')
      .sort({ dueDate: 1 });

    return sendSuccess(res, 200, 'Overdue records retrieved', overdueRecords);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  issueBook,
  returnBook,
  getBorrowRecords,
  getOverdueRecords,
};
