const mongoose = require('mongoose');
const { PROFILE_OPTION_KEYS } = require('../constants/profileSetupSeedData');

const profileOptionSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            required: true,
            enum: PROFILE_OPTION_KEYS,
            index: true,
        },
        label: {
            type: String,
            required: true,
            trim: true,
        },
        labelNormalized: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },
        sortOrder: {
            type: Number,
            default: 0,
        },
        active: {
            type: Boolean,
            default: true,
        },
    },
    { timestamps: true }
);

profileOptionSchema.index({ key: 1, labelNormalized: 1 }, { unique: true });

profileOptionSchema.pre('validate', function normalizeLabel() {
    if (this.label) {
        this.labelNormalized = this.label.trim().toLowerCase();
    }
});

module.exports = mongoose.model('ProfileOption', profileOptionSchema);
module.exports.PROFILE_OPTION_KEYS = PROFILE_OPTION_KEYS;
