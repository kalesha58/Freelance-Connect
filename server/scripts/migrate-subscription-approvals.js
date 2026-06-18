/**
 * One-time migration: grandfather existing active paid subscriptions as admin-approved
 * so current subscribers are not blocked by the new approval gate.
 *
 * Usage: node server/scripts/migrate-subscription-approvals.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Subscription = require('../models/Subscription');
const User = require('../models/User');

const ACTIVE_STATUSES = ['authenticated', 'active', 'pending'];

async function run() {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!uri) {
        console.error('MONGODB_URI is required');
        process.exit(1);
    }

    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    const filter = {
        planKey: { $in: ['monthly', 'quarterly', 'annually'] },
        status: { $in: ACTIVE_STATUSES },
        adminApprovalStatus: { $in: ['none', null, undefined] },
    };

    const subs = await Subscription.find(filter);
    console.log(`Found ${subs.length} subscriptions to grandfather`);

    let updated = 0;
    for (const sub of subs) {
        sub.adminApprovalStatus = 'approved';
        sub.adminApprovedAt = sub.adminApprovedAt || new Date();
        await sub.save();

        await User.findByIdAndUpdate(sub.userId, {
            $set: {
                'subscription.adminApprovalStatus': 'approved',
                'subscription.adminApprovedAt': sub.adminApprovedAt,
                'subscription.chatConversationLimit': -1,
            },
        });
        updated += 1;
    }

    console.log(`Updated ${updated} subscriptions and user records`);
    await mongoose.disconnect();
    console.log('Done');
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
