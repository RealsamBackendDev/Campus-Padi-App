const express = require('express');
const router = express.Router();
const { register, login, getProfile } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { auth } = require('../validators');

router.post('/register', validate(auth.register), register);
router.post('/login', validate(auth.login), login);
router.get('/profile', authenticate, getProfile);

module.exports = router;