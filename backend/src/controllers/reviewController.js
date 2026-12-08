const prisma = require('../db');
const { getCache, setCache, invalidateCache } = require('../utils/cache');

const REVIEWS_SLUG = 'system-product-reviews';

const normalizePhoneLast9 = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-9) : digits;
};

/**
 * Helper: Load all reviews from reserved system Category row (Zero DB Schema Migration)
 */
const loadAllReviews = async () => {
  const record = await prisma.category.findUnique({
    where: { slug: REVIEWS_SLUG },
  });
  if (!record || !Array.isArray(record.columns)) {
    return [];
  }
  return record.columns;
};

/**
 * Helper: Save all reviews back to PostgreSQL & invalidate RAM cache
 */
const saveAllReviews = async (reviews) => {
  await prisma.category.upsert({
    where: { slug: REVIEWS_SLUG },
    update: {
      name: 'SYSTEM PRODUCT REVIEWS',
      icon: 'fa-star',
      order: 998,
      columns: reviews,
    },
    create: {
      slug: REVIEWS_SLUG,
      name: 'SYSTEM PRODUCT REVIEWS',
      icon: 'fa-star',
      order: 998,
      columns: reviews,
    },
  });
  invalidateCache('reviews:');
};

exports.loadAllReviews = loadAllReviews;

/**
 * Public: Get approved reviews for a specific product
 */
exports.getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    const cacheKey = `reviews:product:${productId}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=60');
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    const allReviews = await loadAllReviews();
    const approved = allReviews
      .filter((r) => r && r.productId === productId && r.status === 'APPROVED')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((r) => ({
        id: r.id,
        productId: r.productId,
        customerName: r.customerName,
        rating: r.rating,
        comment: r.comment,
        verifiedPurchase: Boolean(r.verifiedPurchase),
        createdAt: r.createdAt,
        approvedAt: r.approvedAt || r.createdAt,
      }));

    const totalCount = approved.length;
    const averageRating =
      totalCount > 0
        ? Math.round((approved.reduce((sum, r) => sum + Number(r.rating || 5), 0) / totalCount) * 10) / 10
        : 0;

    const payload = {
      reviews: approved,
      averageRating,
      totalCount,
    };

    setCache(cacheKey, payload, 45000);
    res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=60');
    res.json(payload);
  } catch (error) {
    console.error('Fetch product reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch product reviews' });
  }
};

/**
 * Public: Compact rating summary map for all products (for product cards)
 */
exports.getRatingsSummary = async (req, res) => {
  try {
    const cached = getCache('reviews:summary');
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return res.json(cached);
    }

    const allReviews = await loadAllReviews();
    const acc = {};
    for (const r of allReviews) {
      if (!r || r.status !== 'APPROVED' || !r.productId) continue;
      if (!acc[r.productId]) {
        acc[r.productId] = { sum: 0, count: 0 };
      }
      acc[r.productId].sum += Number(r.rating || 5);
      acc[r.productId].count += 1;
    }

    const summary = {};
    for (const [pid, stats] of Object.entries(acc)) {
      summary[pid] = {
        avg: Math.round((stats.sum / stats.count) * 10) / 10,
        count: stats.count,
      };
    }

    setCache('reviews:summary', summary, 60000);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json(summary);
  } catch (error) {
    console.error('Fetch ratings summary error:', error);
    res.status(500).json({ error: 'Failed to fetch ratings summary' });
  }
};

/**
 * Customer (Logged-in or Verified Guest via Order ID + Phone): Submit Verified Product Feedback
 * Requires order.status === 'DELIVERED'. Saved as PENDING until Admin approves!
 */
exports.submitReview = async (req, res) => {
  try {
    const { orderId, productId, phone, rating, comment, customerName } = req.body;

    const cleanOrderId = String(orderId || '').trim().replace(/^#/, '');
    const cleanProductId = String(productId || '').trim();
    const parsedRating = Number(rating);
    const cleanComment = String(comment || '').trim();

    if (!cleanOrderId || !cleanProductId) {
      return res.status(400).json({ error: 'Order ID and Product ID are required.' });
    }
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    if (cleanComment.length < 3 || cleanComment.length > 600) {
      return res.status(400).json({ error: 'Please write a short feedback comment (3 to 600 characters).' });
    }

    // Lookup order (supports full UUID or short 8-char code)
    let order = null;
    if (cleanOrderId.length >= 32) {
      order = await prisma.order.findUnique({
        where: { id: cleanOrderId },
        include: { items: true },
      });
    } else {
      order = await prisma.order.findFirst({
        where: { id: { startsWith: cleanOrderId.toLowerCase() } },
        include: { items: true },
      });
    }

    if (!order) {
      return res.status(404).json({ error: 'Order not found. Please check your Order ID.' });
    }

    // Ownership verification: either matching logged-in user OR matching phone last 9 digits
    const isOwnerUser =
      req.user &&
      ((order.userId && order.userId === req.user.id) ||
        (order.customerEmail &&
          req.user.email &&
          order.customerEmail.toLowerCase() === req.user.email.toLowerCase()));

    const providedLast9 = normalizePhoneLast9(phone);
    const orderLast9 = normalizePhoneLast9(order.customerPhone);
    const isPhoneVerified = providedLast9.length === 9 && providedLast9 === orderLast9;

    if (!isOwnerUser && !isPhoneVerified) {
      return res.status(403).json({ error: 'Order verification failed. Phone number does not match this order.' });
    }

    // Only allow feedback after Admin has marked the order DELIVERED
    if (order.status !== 'DELIVERED') {
      return res.status(400).json({
        error: 'Feedback can only be submitted once your order has been marked as DELIVERED.',
      });
    }

    // Ensure the product actually exists in this order's items
    const orderedItem = (order.items || []).find((i) => i.productId === cleanProductId);
    if (!orderedItem) {
      return res.status(400).json({ error: 'This product was not part of the verified order.' });
    }

    const allReviews = await loadAllReviews();

    // Prevent duplicate reviews for the same order + product
    const existing = allReviews.find(
      (r) => r && r.orderId === order.id && r.productId === cleanProductId
    );
    if (existing) {
      return res.status(409).json({
        error: 'You have already submitted feedback for this product in this order.',
      });
    }

    const newReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: cleanProductId,
      productTitle: orderedItem.title || 'TECHLA Product',
      orderId: order.id,
      orderShortId: order.id.slice(0, 8).toUpperCase(),
      customerName: String(customerName || order.customerName || 'Verified Buyer').trim().slice(0, 60),
      customerPhone: order.customerPhone,
      rating: parsedRating,
      comment: cleanComment,
      status: 'PENDING', // Must be approved by Admin before appearing publicly
      verifiedPurchase: true,
      createdAt: new Date().toISOString(),
      approvedAt: null,
    };

    const nextReviews = [newReview, ...allReviews];
    await saveAllReviews(nextReviews);

    res.status(201).json({
      message: 'Thank you! Your feedback has been submitted and is awaiting Admin approval.',
      review: newReview,
    });
  } catch (error) {
    console.error('Submit review error:', error);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
};

/**
 * Admin: List all reviews (Pending, Approved, Rejected)
 */
exports.getAllReviewsAdmin = async (req, res) => {
  try {
    const allReviews = await loadAllReviews();
    const sorted = [...allReviews].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json(sorted);
  } catch (error) {
    console.error('Admin fetch reviews error:', error);
    res.status(500).json({ error: 'Failed to load reviews' });
  }
};

/**
 * Admin: Approve / Reject / Set Pending on a review
 */
exports.updateReviewStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowed = ['PENDING', 'APPROVED', 'REJECTED'];

    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid review status. Must be PENDING, APPROVED, or REJECTED.' });
    }

    const allReviews = await loadAllReviews();
    const idx = allReviews.findIndex((r) => r && r.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Review not found' });
    }

    const updated = {
      ...allReviews[idx],
      status,
      approvedAt: status === 'APPROVED' ? new Date().toISOString() : allReviews[idx].approvedAt,
    };
    allReviews[idx] = updated;
    await saveAllReviews(allReviews);

    res.json({ message: `Review marked as ${status}`, review: updated });
  } catch (error) {
    console.error('Update review status error:', error);
    res.status(500).json({ error: 'Failed to update review status' });
  }
};

/**
 * Admin: Delete a review permanently
 */
exports.deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    const allReviews = await loadAllReviews();
    const nextReviews = allReviews.filter((r) => r && r.id !== id);
    if (nextReviews.length === allReviews.length) {
      return res.status(404).json({ error: 'Review not found' });
    }

    await saveAllReviews(nextReviews);
    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ error: 'Failed to delete review' });
  }
};
