const express = require('express');
const { getAllSchemas } = require('../utils/schemaIntrospection');

const router = express.Router();

router.get('/', (req, res) => {
    res.json(getAllSchemas());
});

module.exports = router;
