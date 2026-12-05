const express = require('express');
const router = express.Router();
const { upload } = require('../utils/cloudinary');
const {
  createMenuItem,
  getMenuItems,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { menu } = require('../validators');

router.post('/', authenticate, upload.single('image'), validate(menu.create), createMenuItem);
router.get('/', authenticate, getMenuItems);
router.patch('/:id', authenticate, updateMenuItem);
router.delete('/:id', authenticate, deleteMenuItem);

module.exports = router;