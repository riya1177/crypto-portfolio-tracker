const portfolioService = require('../services/portfolio.service');

/**
 * Get authenticated user portfolio performance analytics
 * @route GET /api/portfolio
 */
const getPortfolio = async (req, res, next) => {
  try {
    const portfolioData = await portfolioService.calculateUserPortfolio(
      req.user._id
    );

    return res.status(200).json({
      success: true,
      data: portfolioData,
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
    next(error);
  }
};

module.exports = {
  getPortfolio,
};
