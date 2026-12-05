const express = require('express');
const router = express.Router();
const { upload } = require('../utils/cloudinary');
const {
  registerPrintShop,
  searchPrintShops,
  getPrintShopById,
  verifyPrintShop,
  createPrintJob,
  getMyPrintJobs,
  getShopJobs,
  updatePrintJobStatus,
} = require('../controllers/printController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { printShop } = require('../validators');

router.post('/', authenticate, validate(printShop.register), registerPrintShop);
router.get('/', authenticate, searchPrintShops);
router.get('/:id', authenticate, getPrintShopById);
router.patch('/:id/verify', authenticate, authorize('ADMIN', 'SUPER_ADMIN'), verifyPrintShop);
router.post('/jobs', authenticate, upload.single('document'), validate(printShop.createJob), createPrintJob);
router.get('/jobs/my', authenticate, getMyPrintJobs);
router.get('/:shopId/jobs', authenticate, getShopJobs);
router.patch('/jobs/:id/status', authenticate, validate(printShop.updateStatus), updatePrintJobStatus);

module.exports = router;