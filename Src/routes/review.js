const express = require('express');
const router = express.Router();
const { createReview, getArtisanReviews } = require('../controllers/reviewController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { review } = require('../validators');

router.post('/', authenticate, validate(review.create), createReview);
router.get('/artisan/:artisanId', authenticate, getArtisanReviews);

module.exports = router;