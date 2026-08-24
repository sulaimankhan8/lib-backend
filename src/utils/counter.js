// src/utils/counter.js — Atomic sequence generator
//
// Race-safe sequential IDs backed by a dedicated `counters` collection.
// `findOneAndUpdate` with `$inc` executes atomically inside MongoDB, so two
// concurrent callers always receive DISTINCT values — this replaces the old
// `countDocuments()` approach, where simultaneous creates collided on the
// same count and produced duplicate membershipIds.
//
// Bootstrap behaviour: if the counter document doesn't exist yet but members
// already do (databases created before this helper existed), the counter is
// seeded just past the highest existing LIB-XXXX number so old and new IDs
// can never collide.

const mongoose = require('mongoose');

const COUNTER_ID = 'membershipId';

// Keeps the legacy numbering scheme: seq 1 → "LIB-1001"
const FIRST_MEMBER_NUMBER = 1001;

const getNextMembershipSequence = async () => {
  const counters = mongoose.connection.collection('counters');

  // ── One-time bootstrap for pre-existing databases ──────────────────────────
  const existing = await counters.findOne({ _id: COUNTER_ID });

  if (!existing) {
    const last = await mongoose
      .model('Member')
      .findOne({ membershipId: { $exists: true, $ne: null } })
      .sort({ createdAt: -1 }); // newest member holds the highest legacy ID

    let seed = 0;
    if (last && last.membershipId) {
      const parsed = parseInt(last.membershipId.split('-')[1], 10);
      if (!Number.isNaN(parsed)) {
        seed = parsed - (FIRST_MEMBER_NUMBER - 1);
      }
    }

    try {
      await counters.insertOne({ _id: COUNTER_ID, seq: Math.max(seed, 0) });
    } catch (insertError) {
      // 11000 = another concurrent request bootstrapped the counter first
      if (insertError.code !== 11000) throw insertError;
    }
  }

  // ── Atomic increment — the core of the race safety ─────────────────────────
  const result = await counters.findOneAndUpdate(
    { _id: COUNTER_ID },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );

  // Driver-dependent shape: newer drivers return the doc directly,
  // others wrap it as { value: doc }. Normalise both.
  const counter = result && result.value ? result.value : result;

  return counter.seq;
};

module.exports = { getNextMembershipSequence };
