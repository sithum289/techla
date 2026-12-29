const express = require('express');
const router = express.Router();
const whatsappAiController = require('../controllers/whatsappAiController');
const { requireAdmin } = require('../middleware/auth');

// Public Meta WhatsApp Cloud API Webhook (Verification + Incoming Messages/Voice Notes)
router.get('/webhook', whatsappAiController.verifyWebhook);
router.post('/webhook', whatsappAiController.receiveWebhook);

// Admin-Only WhatsApp AI Management & Live Simulator
router.get('/config', requireAdmin, whatsappAiController.getWhatsAppConfig);
router.put('/config', requireAdmin, whatsappAiController.updateWhatsAppConfig);
router.get('/sessions', requireAdmin, whatsappAiController.getWhatsAppSessions);
router.post('/simulate', requireAdmin, whatsappAiController.simulateWhatsAppChat);

module.exports = router;
