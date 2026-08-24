// src/controllers/member.controller.js — Member CRUD
//
// Handles all library member operations.
// membershipId and joinedAt are generated server-side — the client never provides them.

const Member = require('../models/Member');
const BorrowRecord = require('../models/BorrowRecord');
const { sendSuccess, sendError } = require('../utils/response');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/members
// Create a new library member
// The server auto-generates: membershipId, joinedAt, active
// ─────────────────────────────────────────────────────────────────────────────
const createMember = async (req, res, next) => {
  try {
    const { name, email, phone } = req.body;

    const member = await Member.create({ name, email, phone });

    return sendSuccess(res, 201, 'Member created successfully', member);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/members
// Retrieve all members, sorted by newest first
// ─────────────────────────────────────────────────────────────────────────────
const getAllMembers = async (req, res, next) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });

    return sendSuccess(res, 200, 'Members retrieved successfully', members);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/members/:id
// Retrieve a single member by their ObjectId
// ─────────────────────────────────────────────────────────────────────────────
const getMemberById = async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);

    if (!member) {
      return sendError(res, 404, 'Member not found');
    }

    return sendSuccess(res, 200, 'Member retrieved successfully', member);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/members/:id
// Partially update a member
// Clients can update: name, phone, active
// Clients CANNOT directly change: membershipId, joinedAt, email (prevents abuse)
// ─────────────────────────────────────────────────────────────────────────────
const updateMember = async (req, res, next) => {
  try {
    // Strip out fields that should not be updatable
    const { membershipId, joinedAt, email, ...updateData } = req.body;

    const member = await Member.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!member) {
      return sendError(res, 404, 'Member not found');
    }

    return sendSuccess(res, 200, 'Member updated successfully', member);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/members/:id
// Delete a member by ObjectId
// ─────────────────────────────────────────────────────────────────────────────
const deleteMember = async (req, res, next) => {
  try {
    // Refuse to delete a member who still holds books — their borrowed copies
    // would silently disappear from the library's inventory forever.
    const unreturnedBooks = await BorrowRecord.countDocuments({
      member: req.params.id,
      status: { $in: ['BORROWED', 'OVERDUE'] },
    });

    if (unreturnedBooks > 0) {
      return sendError(
        res,
        409,
        `Cannot delete member: ${unreturnedBooks} book${
          unreturnedBooks === 1 ? '' : 's'
        } still unreturned`
      );
    }

    const member = await Member.findByIdAndDelete(req.params.id);

    if (!member) {
      return sendError(res, 404, 'Member not found');
    }

    return sendSuccess(res, 200, 'Member deleted successfully', null);
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/members/:id/borrowings
// Retrieve complete borrowing history for a specific member.
// Uses populate() to replace the book ObjectId with the full book document,
// so the response shows the book title/author instead of a raw ObjectId.
// ─────────────────────────────────────────────────────────────────────────────
const getMemberBorrowings = async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);

    if (!member) {
      return sendError(res, 404, 'Member not found');
    }

    const borrowings = await BorrowRecord.find({ member: req.params.id })
      .populate('book', 'title author isbn category') // only select relevant book fields
      .sort({ issuedAt: -1 });

    return sendSuccess(res, 200, 'Member borrowing history retrieved', {
      member: {
        _id: member._id,
        name: member.name,
        membershipId: member.membershipId,
      },
      borrowings,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMember,
  getAllMembers,
  getMemberById,
  updateMember,
  deleteMember,
  getMemberBorrowings,
};
