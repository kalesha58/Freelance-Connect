const express = require('express');
const { getBusinessConfig } = require('../config/businessConfig');

const router = express.Router();

router.get('/business', (req, res) => {
    res.json(getBusinessConfig());
});

module.exports = router;
