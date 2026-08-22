// src/utils/response.js — Centralised response helpers
// Every controller uses these helpers to ensure a consistent response shape
// throughout the entire API.
//
// Success shape:  { success: true,  message: "...", data: {...} }
// Error shape:    { success: false, message: "..." }

/**
 * Send a successful response.
 * @param {import('express').Response} res - Express response object
 * @param {number} statusCode             - HTTP status code (200, 201, etc.)
 * @param {string} message                - Human-readable message
 * @param {*}      data                   - Payload to send back (object, array, null)
 */
const sendSuccess = (res, statusCode, message, data = null) => {
  const response = { success: true, message };
  if (data !== null) response.data = data;
  return res.status(statusCode).json(response);
};

/**
 * Send an error response.
 * @param {import('express').Response} res - Express response object
 * @param {number} statusCode             - HTTP status code (400, 404, 409, 500, etc.)
 * @param {string} message                - Human-readable error message
 */
const sendError = (res, statusCode, message) => {
  return res.status(statusCode).json({ success: false, message });
};

module.exports = { sendSuccess, sendError };
