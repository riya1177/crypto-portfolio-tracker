const marketDataService = require('../services/marketData.service');

/**
 * Get all current cryptocurrency market prices
 * @route GET /api/market/prices
 */
const getAllPrices = async (req, res, next) => {
  try {
    const rawData = await marketDataService.getMarketPrices();

    // Clean internal metadata tags before returning to client
    const data = {
      BTC: rawData.BTC,
      ETH: rawData.ETH,
      SOL: rawData.SOL,
    };

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(error.statusCode || 503);
    next(error);
  }
};

/**
 * Get current market price for a single cryptocurrency symbol
 * @route GET /api/market/prices/:symbol
 */
const getPriceBySymbol = async (req, res, next) => {
  try {
    const { symbol } = req.params;
    const result = await marketDataService.getMarketPriceBySymbol(symbol);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    res.status(503);
    next(error);
  }
};

module.exports = {
  getAllPrices,
  getPriceBySymbol,
};
