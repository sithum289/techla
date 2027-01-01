const express = require('express');
const router = express.Router();
const marketingController = require('../controllers/marketingController');
const { requireAdmin } = require('../middleware/auth');

// Short-lived HTTPS poster endpoint for Instagram Graph API direct branded poster publishing
router.get('/poster-temp/:token', marketingController.serveTempPoster);
// CORS-safe image proxy so Firebase Storage product photos render on HTML5 poster canvas
router.get('/image-proxy', marketingController.proxyMarketingImage);

// External AI Agent (n8n / Zapier / GitHub Actions Daily Cron) — FORCED to PENDING_APPROVAL
router.post('/agent-draft', marketingController.ingestExternalAgentDraft);
router.post('/agent-auto-draft', marketingController.triggerDailyAutoDraft);

// Admin-only Marketing Hub & Approval Gate Routes
router.get('/config', requireAdmin, marketingController.getMarketingConfig);
router.put('/config', requireAdmin, marketingController.updateMarketingConfig);
router.post('/config/reveal/request', requireAdmin, marketingController.requestMarketingSecretsReveal);
router.post('/config/reveal/verify', requireAdmin, marketingController.verifyMarketingSecretsReveal);

router.get('/posts', requireAdmin, marketingController.getMarketingPosts);
router.post('/generate', requireAdmin, marketingController.generateCampaignDrafts);
router.put('/posts/:id', requireAdmin, marketingController.updateMarketingPost);
router.patch('/posts/:id/approval', requireAdmin, marketingController.updateApprovalStatus);
router.post('/posts/:id/publish', requireAdmin, marketingController.publishApprovedPost);
router.delete('/posts/:id', requireAdmin, marketingController.deleteMarketingPost);

module.exports = router;
