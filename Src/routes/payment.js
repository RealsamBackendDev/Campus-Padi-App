const express = require('express');
const router = express.Router();
const {
  initializePayment,
  verifyPayment,
  webhook,
  listMyPayments,
} = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');

router.post('/initialize', authenticate, initializePayment);
router.get('/verify/:reference', authenticate, verifyPayment);
router.get('/my', authenticate, listMyPayments);
router.post('/webhook', webhook);

module.exports = router;