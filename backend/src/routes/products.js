const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { requireAdmin } = require('../middleware/auth');

// Public Product Routes
router.get('/', productController.getAllProducts);

// Admin Product Routes
router.post('/', requireAdmin, productController.createProduct);
router.put('/:id', requireAdmin, productController.updateProduct);
router.patch('/:id/toggle-stock', requireAdmin, productController.toggleStock);
router.delete('/:id', requireAdmin, productController.deleteProduct);

module.exports = router;
