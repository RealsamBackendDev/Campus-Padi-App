const express = require('express');
const router = express.Router();
const { listSchools } = require('../controllers/schoolController');
const { validate } = require('../middleware/validate');
const { school } = require('../validators');

router.get('/', validate(school.list, 'query'), listSchools);

module.exports = router;
