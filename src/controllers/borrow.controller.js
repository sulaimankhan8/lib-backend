// src/controllers/borrow.controller.js — Borrowing & Return Business Logic
//
// This is the most important controller. It contains the core library rules.
//
// ISSUE BOOK flow:
//   1. Parse bookId and memberId from the request body
//   2. Find the Book document — return 404 if it doesn't exist
//   3. Find the Member document — return 404 if they don't exist
//   4. Verify the member is active — return 400 if inactive
//   5. Verify availableCopies > 0 — return 400 if no copies available
//   6. Check for duplicate borrowing (same book, same member, status=BORROWED)
//   7. Create a BorrowRecord (dueDate = issuedAt + 14 days)
//   8. Decrement book.availableCopies and save
//   9. Return the populated borrow record
//
// RETURN BOOK flow:
//   1. Find the BorrowRecord by its ID
//   2. Check it exists — 404 if not
//   3. Check status === 'BORROWED' — 400 if already returned
//   4. Set returnedAt = now, status = 'RETURNED'
//   5. Increment book.availableCopies and save
//   6. Return the updated record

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

    // ── Rule 4: Book must have available copies ───────────────────────────────
    if (book.availableCopies < 1) {
      return sendError(res, 400, 'No copies of this book are currently available');
    }

    // ── Rule 5: No duplicate active borrowing ─────────────────────────────────
    // A member cannot borrow the same book twice while they still have a copy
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

    // ── Create the borrow record ──────────────────────────────────────────────
    const issuedAt = new Date();
    const dueDate = new Date(issuedAt);
    dueDate.setDate(dueDate.getDate() + 14); // 14-day loan period

    const borrowRecord = await BorrowRecord.create({
      book: bookId,
      member: memberId,
      issuedAt,
      dueDate,
    });

    // ── Rule 6: Decrement availableCopies ────────────────────────────────────
    book.availableCopies -= 1;
    await book.save();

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

    // ── Find the borrow record ────────────────────────────────────────────────
    const borrowRecord = await BorrowRecord.findById(borrowId);

    if (!borrowRecord) {
      return sendError(res, 404, 'Borrow record not found');
    }

    // ── Rule 8: Cannot return an already-returned book ────────────────────────
    if (borrowRecord.status === 'RETURNED') {
      return sendError(res, 400, 'This book has already been returned');
    }

    // ── Update the borrow record ──────────────────────────────────────────────
    borrowRecord.returnedAt = new Date();
    borrowRecord.status = 'RETURNED';
    await borrowRecord.save();

    // ── Rule 7: Increment availableCopies ────────────────────────────────────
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
