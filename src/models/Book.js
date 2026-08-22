// src/models/Book.js — Book Mongoose Schema
//
// Represents a book in the library. A book can have multiple physical copies,
// tracked via `totalCopies` and `availableCopies`.
//
// Key fields:
//   totalCopies     — how many copies the library owns
//   availableCopies — how many are currently not checked out
//
// availableCopies is managed by the borrowing system (never edited directly by the client).

const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
    },

    author: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
    },

    isbn: {
      type: String,
      required: [true, 'ISBN is required'],
      unique: true,       // enforced at the DB index level — duplicates return a 409
      trim: true,
    },

    category: {
      type: String,
      trim: true,
      default: 'General',
    },

    publishedYear: {
      type: Number,
    },

    totalCopies: {
      type: Number,
      required: [true, 'Total copies is required'],
      min: [1, 'A book must have at least 1 copy'],
    },

    // availableCopies starts equal to totalCopies when a book is first created.
    // It is decremented when a book is borrowed and incremented when returned.
    availableCopies: {
      type: Number,
      min: [0, 'Available copies cannot be negative'],
    },
  },
  {
    timestamps: true, // automatically adds createdAt and updatedAt
  }
);

// Before saving a new book, set availableCopies = totalCopies
// (only for new documents, not for updates)
bookSchema.pre('save', function (next) {
  if (this.isNew) {
    this.availableCopies = this.totalCopies;
  }
  next();
});

module.exports = mongoose.model('Book', bookSchema);
