const mongoose = require('mongoose');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function parseLimit(raw, defaultLimit = DEFAULT_LIMIT) {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 1) return defaultLimit;
    return Math.min(n, MAX_LIMIT);
}

/**
 * Cursor is an ISO date string (createdAt/postedAt) or Mongo ObjectId string.
 * Returns filter fragment: { createdAt: { $lt: date } } or { _id: { $lt: oid } } when field is _id.
 */
function buildCursorFilter(cursor, dateField = 'createdAt') {
    if (!cursor || typeof cursor !== 'string') return {};

    const trimmed = cursor.trim();
    if (!trimmed) return {};

    const asDate = new Date(trimmed);
    if (!Number.isNaN(asDate.getTime()) && trimmed.includes('-')) {
        return { [dateField]: { $lt: asDate } };
    }

    if (mongoose.Types.ObjectId.isValid(trimmed)) {
        return { _id: { $lt: new mongoose.Types.ObjectId(trimmed) } };
    }

    return {};
}

function encodeCursor(doc, dateField = 'createdAt') {
    if (!doc) return null;
    const d = doc[dateField];
    if (d) return new Date(d).toISOString();
    if (doc._id) return doc._id.toString();
    return null;
}

function paginatedResponse(items, dateField = 'createdAt') {
    const last = items.length > 0 ? items[items.length - 1] : null;
    const nextCursor = encodeCursor(last, dateField);
    return {
        items,
        nextCursor,
        hasMore: items.length > 0,
    };
}

module.exports = {
    DEFAULT_LIMIT,
    MAX_LIMIT,
    parseLimit,
    buildCursorFilter,
    paginatedResponse,
};
