/**
 * Fix subscriptions.razorpaySubscriptionId unique-index collisions for prepaid checkout.
 *
 * Prepaid subscriptions leave razorpaySubscriptionId empty. A non-sparse unique index
 * only allows one document with "" — blocking every checkout after the first.
 *
 * Usage: node server/scripts/migrate-subscription-razorpay-index.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Subscription = require('../models/Subscription');

async function run() {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!uri) {
        console.error('MONGODB_URI is required');
        process.exit(1);
    }

    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    const collection = Subscription.collection;

    const indexes = await collection.indexes();
    const existing = indexes.find((idx) => idx.name === 'razorpaySubscriptionId_1');
    if (existing) {
        const isSparseUnique = existing.unique && existing.sparse;
        if (!isSparseUnique) {
            console.log('Dropping incompatible razorpaySubscriptionId_1 index:', existing);
            await collection.dropIndex('razorpaySubscriptionId_1');
        } else {
            console.log('razorpaySubscriptionId_1 already sparse+unique — skipping drop');
        }
    }

    const unsetResult = await collection.updateMany(
        { razorpaySubscriptionId: { $in: ['', null] } },
        { $unset: { razorpaySubscriptionId: '' } }
    );
    console.log(`Unset empty razorpaySubscriptionId on ${unsetResult.modifiedCount} subscription(s)`);

    await Subscription.syncIndexes();
    console.log('Synced Subscription indexes');

    const finalIndexes = await collection.indexes();
    console.log(
        'razorpaySubscriptionId index:',
        finalIndexes.find((idx) => idx.key?.razorpaySubscriptionId === 1)
    );

    await mongoose.disconnect();
    console.log('Done');
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
