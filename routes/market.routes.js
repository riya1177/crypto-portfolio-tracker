const express = require('express');
const router = express.Router();
const {
  getAllPrices,
  getPriceBySymbol,
} = require('../controllers/market.controller');

router.get('/prices', getAllPrices);
router.get('/prices/:symbol', getPriceBySymbol);

module.exports = router;
