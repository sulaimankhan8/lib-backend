// src/routes/member.routes.js — Member API Routes
//
// Route overview:
//   POST   /api/members           → createMember
//   GET    /api/members           → getAllMembers
//   GET    /api/members/:id       → getMemberById
//   PATCH  /api/members/:id       → updateMember
//   DELETE /api/members/:id       → deleteMember
//   GET    /api/members/:id/borrowings → getMemberBorrowings

const express = require('express');
const router = express.Router();

const {
  createMember,
  getAllMembers,
  getMemberById,
  updateMember,
  deleteMember,
  getMemberBorrowings,
} = require('../controllers/member.controller');

router.post('/', createMember);
router.get('/', getAllMembers);
router.get('/:id', getMemberById);
router.patch('/:id', updateMember);
router.delete('/:id', deleteMember);
router.get('/:id/borrowings', getMemberBorrowings);

module.exports = router;
