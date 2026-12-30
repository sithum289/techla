const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { verifyToken, optionalAuth, requireAdmin } = require('../middleware/auth');

// Public / Customer Order Routes
router.post('/', optionalAuth, orderController.createOrder);
router.post('/track', orderController.trackOrder);
router.get('/my', verifyToken, orderController.getMyOrders);

// Admin Order Routes
router.get('/', requireAdmin, orderController.getAllOrders);
router.patch('/:id/status', requireAdmin, orderController.updateOrderStatus);
router.delete('/:id', requireAdmin, orderController.deleteOrder);

module.exports = router;
