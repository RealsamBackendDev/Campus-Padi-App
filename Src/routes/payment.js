const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  initializePayment,
  verifyPayment,
  webhook,
  listMyPayments,
  initializeServicePayment,
  verifyServicePayment,
} = require('../controllers/paymentController');

router.post('/initialize', authenticate, initializePayment);
router.get('/verify/:reference', authenticate, verifyPayment);
router.post('/webhook', webhook);
router.get('/my', authenticate, listMyPayments);
router.post('/service/initialize', authenticate, initializeServicePayment);
router.get('/service/verify/:reference', authenticate, verifyServicePayment);

module.exports = router;
