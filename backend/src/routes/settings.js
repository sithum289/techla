const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { requireAdmin } = require('../middleware/auth');

// Public Settings Routes
router.get('/', settingsController.getSettings);

// Admin Settings Routes
router.put('/', requireAdmin, settingsController.updateSettings);

module.exports = router;
