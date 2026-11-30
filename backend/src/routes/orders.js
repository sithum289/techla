const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { optionalAuth, requireAdmin } = require('../middleware/auth');

// Public / User Order Routes
router.post('/', optionalAuth, orderController.createOrder);

// Admin Order Routes
router.get('/', requireAdmin, orderController.getAllOrders);
router.patch('/:id/status', requireAdmin, orderController.updateOrderStatus);

module.exports = router;
