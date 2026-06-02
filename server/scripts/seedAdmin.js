const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

const seedAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        const adminEmail = (process.env.ADMIN_EMAIL || 'admin@skilllink.app').trim();
        const adminPassword = (process.env.ADMIN_PASSWORD || 'admin1234').trim();
        const adminName = (process.env.ADMIN_NAME || 'Kaam Hub Connect').trim();

        const existingAdmin = await User.findOne({ email: adminEmail });

        if (existingAdmin) {
            console.log('Admin user already exists — updating');
            existingAdmin.name = adminName;
            existingAdmin.role = 'admin';
            existingAdmin.isProfileComplete = true;
            existingAdmin.password = adminPassword;
            await existingAdmin.save();
            console.log(`Admin user updated: ${adminEmail}`);
        } else {
            const adminUser = new User({
                name: adminName,
                email: adminEmail,
                password: adminPassword,
                role: 'admin',
                isProfileComplete: true,
            });

            await adminUser.save();
            console.log(`Admin user created: ${adminEmail}`);
        }

        mongoose.connection.close();
    } catch (error) {
        console.error('Error seeding admin:', error);
        process.exit(1);
    }
};

seedAdmin();
