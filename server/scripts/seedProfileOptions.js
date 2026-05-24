const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const ProfileOption = require('../models/ProfileOption');
const { PROFILE_OPTION_KEYS, SEED_OPTIONS_BY_KEY } = require('../constants/profileSetupSeedData');

const seedProfileOptions = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        let created = 0;
        let updated = 0;

        for (const key of PROFILE_OPTION_KEYS) {
            const labels = SEED_OPTIONS_BY_KEY[key] || [];
            for (let i = 0; i < labels.length; i++) {
                const label = labels[i];
                const labelNormalized = label.trim().toLowerCase();
                const existing = await ProfileOption.findOne({ key, labelNormalized });

                if (existing) {
                    existing.label = label;
                    existing.sortOrder = i;
                    existing.active = true;
                    await existing.save();
                    updated++;
                } else {
                    await ProfileOption.create({
                        key,
                        label,
                        labelNormalized,
                        sortOrder: i,
                        active: true,
                    });
                    created++;
                }
            }
        }

        console.log(`Profile options seeded: ${created} created, ${updated} updated.`);
        await mongoose.connection.close();
    } catch (error) {
        console.error('Error seeding profile options:', error);
        process.exit(1);
    }
};

seedProfileOptions();
