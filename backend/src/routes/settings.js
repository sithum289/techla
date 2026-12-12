const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { requireAdmin } = require('../middleware/auth');

// Public Settings Routes
router.get('/', settingsController.getSettings);
router.get('/contact-directory', settingsController.getContactDirectory);

// Admin Settings Routes
router.put('/', requireAdmin, settingsController.updateSettings);
router.put('/contact-directory', requireAdmin, settingsController.updateContactDirectory);

module.exports = router;
