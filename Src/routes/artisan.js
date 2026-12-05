const express = require('express');
const router = express.Router();
const { upload } = require('../utils/cloudinary');
const {
  registerArtisan,
  searchArtisans,
  getArtisanById,
  verifyArtisan,
  getPendingArtisans,
  uploadVerificationDoc,
} = require('../controllers/artisanController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { artisan } = require('../validators');

router.get('/', authenticate, validate(artisan.search, 'query'), searchArtisans);
router.get('/:id', authenticate, getArtisanById);
router.post('/', authenticate, validate(artisan.register), registerArtisan);
router.post(
  '/:id/verification-doc',
  authenticate,
  upload.single('document'),
  uploadVerificationDoc
);
router.get('/admin/pending', authenticate, authorize('ADMIN', 'SUPER_ADMIN'), getPendingArtisans);
router.patch('/:id/verify', authenticate, authorize('ADMIN', 'SUPER_ADMIN'), verifyArtisan);

module.exports = router;