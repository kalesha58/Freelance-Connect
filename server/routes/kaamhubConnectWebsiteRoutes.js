const express = require('express');
const cors = require('cors');
const { getPlatformStats } = require('../services/platformStatsService');

const router = express.Router();

router.use(cors({ origin: true }));

router.get('/stats', async (req, res) => {
    try {
        const stats = await getPlatformStats();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
