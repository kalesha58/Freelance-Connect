// Runs before the app loads: point it at an in-memory MongoDB and a test JWT secret.
// dotenv never overrides variables that are already set, so the real .env values are ignored.
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

let mongod;

async function startTestApp() {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri('kaamhub_test');
    process.env.JWT_SECRET = 'test-secret';
    process.env.NODE_ENV = 'production'; // index.js only calls app.listen outside production
    const app = require('../index');
    await mongoose.connect(process.env.MONGO_URI);
    return app;
}

async function stopTestApp() {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
}

async function makeUser(overrides = {}) {
    const User = require('../models/User');
    const n = Math.random().toString(36).slice(2, 8);
    const user = await User.create({
        name: `User ${n}`,
        email: `u${n}@test.local`,
        password: 'hashed-not-used',
        role: 'freelancer',
        ...overrides,
    });
    return { user, token: jwt.sign({ id: user._id }, process.env.JWT_SECRET), id: String(user._id) };
}

module.exports = { startTestApp, stopTestApp, makeUser };
