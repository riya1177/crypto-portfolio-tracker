const express = require('express');
const router = express.Router();
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const transactionRoutes = require('./transaction.routes');
const marketRoutes = require('./market.routes');
const portfolioRoutes = require('./portfolio.routes');

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/transactions', transactionRoutes);
router.use('/market', marketRoutes);
router.use('/portfolio', portfolioRoutes);

module.exports = router;
