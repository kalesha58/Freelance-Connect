const express = require('express');
const router = express.Router();
const { getPublicOptionsByKey } = require('../controllers/profileOptionController');

router.get('/:key', getPublicOptionsByKey);

module.exports = router;
