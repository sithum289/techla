const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { optionalAuth, requireAdmin } = require('../middleware/auth');

// Public approved reviews & summary
router.get('/summary', reviewController.getRatingsSummary);
router.get('/product/:productId', reviewController.getProductReviews);

// Customer verified feedback submission (logged-in or guest Order ID + Phone)
router.post('/', optionalAuth, reviewController.submitReview);

// Admin moderation routes
router.get('/admin', requireAdmin, reviewController.getAllReviewsAdmin);
router.patch('/:id/status', requireAdmin, reviewController.updateReviewStatus);
router.delete('/:id', requireAdmin, reviewController.deleteReview);

module.exports = router;
