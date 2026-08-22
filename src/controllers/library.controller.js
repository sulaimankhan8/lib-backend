// src/controllers/library.controller.js — Library Statistics
//
// This controller provides aggregate statistics about the entire library.
// It uses a combination of countDocuments() and Mongoose aggregate() to
// compute the numbers efficiently in a single round trip to MongoDB.
//
// Teaches:
//   - countDocuments() with filters
//   - aggregate() with $match and $group
//   - Running multiple async operations in parallel with Promise.all()

const Book = require('../models/Book');
const Member = require('../models/Member');
const BorrowRecord = require('../models/BorrowRecord');
const { sendSuccess } = require('../utils/response');

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/library/stats
// Return high-level library statistics
// ─────────────────────────────────────────────────────────────────────────────
const getLibraryStats = async (req, res, next) => {
  try {
    const now = new Date();

    // Run all DB queries in parallel — much faster than sequential awaits
    const [
      totalBooks,
      totalMembers,
      activeMembers,
      currentlyBorrowed,
      bookAggregation,
    ] = await Promise.all([
      // Total distinct book titles
      Book.countDocuments(),

      // Total registered members
      Member.countDocuments(),

      // Members with active = true
      Member.countDocuments({ active: true }),

      // Records that are currently BORROWED
      BorrowRecord.countDocuments({ status: 'BORROWED' }),

      // Aggregate total copies and available copies across all books
      Book.aggregate([
        {
          $group: {
            _id: null,                          // group ALL documents together
            totalCopies: { $sum: '$totalCopies' },
            availableCopies: { $sum: '$availableCopies' },
          },
        },
      ]),
    ]);

    // Also mark and count overdue records
    await BorrowRecord.updateMany(
      { status: 'BORROWED', dueDate: { $lt: now } },
      { $set: { status: 'OVERDUE' } }
    );
    const overdueBooks = await BorrowRecord.countDocuments({ status: 'OVERDUE' });

    const totalCopies = bookAggregation[0]?.totalCopies ?? 0;
    const availableCopies = bookAggregation[0]?.availableCopies ?? 0;

    const stats = {
      totalBooks,
      totalCopies,
      availableCopies,
      borrowedCopies: totalCopies - availableCopies,
      totalMembers,
      activeMembers,
      currentlyBorrowed,
      overdueBooks,
    };

    return sendSuccess(res, 200, 'Library statistics retrieved', stats);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/library/popular-books  (Bonus)
// Returns the top 10 most borrowed books using the aggregation pipeline
// ─────────────────────────────────────────────────────────────────────────────
const getPopularBooks = async (req, res, next) => {
  try {
    const popularBooks = await BorrowRecord.aggregate([
      // Stage 1: Group all borrow records by book, counting how many times each was borrowed
      {
        $group: {
          _id: '$book',
          borrowCount: { $sum: 1 },
        },
      },
      // Stage 2: Sort descending by borrowCount (most popular first)
      {
        $sort: { borrowCount: -1 },
      },
      // Stage 3: Keep only the top 10
      {
        $limit: 10,
      },
      // Stage 4: Look up the full book document from the books collection
      {
        $lookup: {
          from: 'books',
          localField: '_id',
          foreignField: '_id',
          as: 'bookDetails',
        },
      },
      // Stage 5: Unwind the array produced by $lookup into a single object
      {
        $unwind: '$bookDetails',
      },
      // Stage 6: Shape the output document
      {
        $project: {
          _id: 0,
          book: '$bookDetails',
          borrowCount: 1,
        },
      },
    ]);

    return sendSuccess(res, 200, 'Popular books retrieved', popularBooks);
  } catch (error) {
    next(error);
  }
};

module.exports = { getLibraryStats, getPopularBooks };
