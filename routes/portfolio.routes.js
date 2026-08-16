const express = require('express');
const router = express.Router();
const { getPortfolio } = require('../controllers/portfolio.controller');
const { protect } = require('../middleware/auth.middleware');

// Require authentication for all portfolio endpoints
router.use(protect);

router.get('/', getPortfolio);

module.exports = router;
