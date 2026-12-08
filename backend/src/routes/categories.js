const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { requireAdmin } = require('../middleware/auth');

// Public & Admin Hero Banner Carousel Routes (Singer.lk Style Seasonal Banners)
router.get('/banners', categoryController.getHeroBanners);
router.put('/banners', requireAdmin, categoryController.updateHeroBanners);

// Public Storefront 3-Card Subcategory Routes
router.get('/store-cards', categoryController.getStoreCards);

// Admin Storefront 3-Card Subcategory Route
router.put('/store-cards/:cardKey', requireAdmin, categoryController.updateStoreCard);

// Public Category Routes (Navbar Mega Menu)
router.get('/', categoryController.getAllCategories);

// Admin Category Routes
router.post('/', requireAdmin, categoryController.createCategory);
router.put('/:id', requireAdmin, categoryController.updateCategory);
router.delete('/:id', requireAdmin, categoryController.deleteCategory);

module.exports = router;
