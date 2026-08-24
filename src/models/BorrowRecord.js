// src/models/BorrowRecord.js — Borrow Record Mongoose Schema
//
// This model is the heart of the library system. It represents a single
// borrowing transaction — which member borrowed which book, when, and
// whether it has been returned.
//
// RELATIONSHIPS:
//   book   → references Book._id   (ObjectId ref)
//   member → references Member._id (ObjectId ref)
//
// These ObjectId references allow Mongoose's populate() to "join" the
// documents when querying, replacing the raw IDs with the full documents.
//
// STATUS values:
//   BORROWED — the book is currently out with the member
//   RETURNED — the book has been returned
//   OVERDUE  — the book was not returned by its due date (bonus feature)

const mongoose = require('mongoose');

const borrowRecordSchema = new mongoose.Schema(
  {
    // ObjectId reference to the Book collection
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: [true, 'Book reference is required'],
    },

    // ObjectId reference to the Member collection
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member reference is required'],
    },

    // When the book was issued (set automatically by the server)
    issuedAt: {
      type: Date,
      default: Date.now,
    },

    // Due date is set to 14 days after issuedAt by the controller
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },

    // Set when the book is returned (null while still borrowed)
    returnedAt: {
      type: Date,
      default: null,
    },

    // Current status of this borrowing record
    status: {
      type: String,
      enum: {
        values: ['BORROWED', 'RETURNED', 'OVERDUE'],
        message: 'Status must be BORROWED, RETURNED, or OVERDUE',
      },
      default: 'BORROWED',
    },
  },
  {
    timestamps: true,
  }
);

// Race-safe duplicate-loan protection: at most ONE active (BORROWED) record
// may exist per (book, member) pair. The partial filter leaves RETURNED and
// OVERDUE history untouched. Concurrent duplicate issues fail at the DB level
// with Mongo error 11000, which issueBook translates into a friendly 400.
borrowRecordSchema.index(
  { book: 1, member: 1 },
  { unique: true, partialFilterExpression: { status: 'BORROWED' } }
);

module.exports = mongoose.model('BorrowRecord', borrowRecordSchema);
