const ProfileOption = require('../models/ProfileOption');
const { PROFILE_OPTION_KEYS } = require('../constants/profileSetupSeedData');

function isOtherLabel(label) {
    return String(label || '').trim().toLowerCase() === 'other';
}

function validateKey(key) {
    return PROFILE_OPTION_KEYS.includes(key);
}

const sortOptions = { sortOrder: 1, label: 1 };

/** Public: active option labels for one key */
const getPublicOptionsByKey = async (req, res) => {
    try {
        const { key } = req.params;
        if (!validateKey(key)) {
            return res.status(400).json({ message: 'Invalid option key.' });
        }
        const docs = await ProfileOption.find({ key, active: true }).sort(sortOptions).lean();
        res.json({
            key,
            options: docs.map((d) => d.label),
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/** Admin: list options (optional ?key=) */
const listProfileOptions = async (req, res) => {
    try {
        const filter = {};
        if (req.query.key) {
            if (!validateKey(req.query.key)) {
                return res.status(400).json({ message: 'Invalid option key.' });
            }
            filter.key = req.query.key;
        }
        const docs = await ProfileOption.find(filter).sort({ key: 1, ...sortOptions }).lean();
        res.json(docs);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/** Admin: create option */
const createProfileOption = async (req, res) => {
    try {
        const { key, label, sortOrder } = req.body;
        if (!validateKey(key)) {
            return res.status(400).json({ message: 'Invalid option key.' });
        }
        const trimmed = String(label || '').trim();
        if (!trimmed) {
            return res.status(400).json({ message: 'Label is required.' });
        }
        const normalized = trimmed.toLowerCase();
        const existing = await ProfileOption.findOne({ key, labelNormalized: normalized });
        if (existing) {
            return res.status(409).json({ message: 'An option with this label already exists for this key.' });
        }
        const doc = await ProfileOption.create({
            key,
            label: trimmed,
            labelNormalized: normalized,
            sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
            active: true,
        });
        res.status(201).json(doc);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'An option with this label already exists for this key.' });
        }
        res.status(400).json({ message: error.message });
    }
};

/** Admin: update option */
const updateProfileOption = async (req, res) => {
    try {
        const doc = await ProfileOption.findById(req.params.id);
        if (!doc) {
            return res.status(404).json({ message: 'Option not found.' });
        }
        const { label, sortOrder, active } = req.body;

        if (label !== undefined) {
            if (isOtherLabel(doc.label) && !isOtherLabel(label)) {
                return res.status(400).json({ message: 'The "Other" option label cannot be changed.' });
            }
            const trimmed = String(label).trim();
            if (!trimmed) {
                return res.status(400).json({ message: 'Label cannot be empty.' });
            }
            const normalized = trimmed.toLowerCase();
            const duplicate = await ProfileOption.findOne({
                key: doc.key,
                labelNormalized: normalized,
                _id: { $ne: doc._id },
            });
            if (duplicate) {
                return res.status(409).json({ message: 'An option with this label already exists for this key.' });
            }
            doc.label = trimmed;
            doc.labelNormalized = normalized;
        }

        if (sortOrder !== undefined) {
            doc.sortOrder = Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : doc.sortOrder;
        }

        if (active !== undefined) {
            if (isOtherLabel(doc.label) && active === false) {
                return res.status(400).json({ message: 'The "Other" option cannot be deactivated.' });
            }
            doc.active = !!active;
        }

        await doc.save();
        res.json(doc);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'An option with this label already exists for this key.' });
        }
        res.status(400).json({ message: error.message });
    }
};

/** Admin: hard delete */
const deleteProfileOption = async (req, res) => {
    try {
        const doc = await ProfileOption.findById(req.params.id);
        if (!doc) {
            return res.status(404).json({ message: 'Option not found.' });
        }
        if (isOtherLabel(doc.label)) {
            return res.status(400).json({ message: 'The "Other" option cannot be deleted.' });
        }
        await ProfileOption.deleteOne({ _id: doc._id });
        res.json({ message: 'Option deleted.' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getPublicOptionsByKey,
    listProfileOptions,
    createProfileOption,
    updateProfileOption,
    deleteProfileOption,
};
