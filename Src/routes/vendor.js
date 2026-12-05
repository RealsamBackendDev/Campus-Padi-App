const express = require('express');
const router = express.Router();
const {
  registerVendor,
  getVendors,
  getVendorById,
  verifyVendor,
  toggleOpenStatus,
  updateVendorSettings,
} = require('../controllers/vendorController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { vendor } = require('../validators');

router.post('/', authenticate, validate(vendor.register), registerVendor);
router.get('/', authenticate, getVendors);
router.get('/:id', authenticate, getVendorById);
router.patch('/:id/verify', authenticate, authorize('ADMIN', 'SUPER_ADMIN'), verifyVendor);
router.patch('/:id/toggle-open', authenticate, toggleOpenStatus);
router.patch('/:id/settings', authenticate, updateVendorSettings);

module.exports = router;