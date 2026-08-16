const { Transaction, SUPPORTED_SYMBOLS } = require('../models/Transaction');
const marketDataService = require('./marketData.service');

/**
 * Helper to round a number to specified decimal places safely
 */
const roundDecimals = (val, decimals = 2) => {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
};

/**
 * Calculate user portfolio analytics
 * @param {string} userId User ObjectId
 * @returns {Promise<Object>} Calculated portfolio metrics and summary
 */
const calculateUserPortfolio = async (userId) => {
  // 1. Fetch user transactions sorted chronologically (oldest first)
  const transactions = await Transaction.find({ userId }).sort({ timestamp: 1 });

  // 2. Track holdings state per symbol
  const holdings = {};
  for (const sym of SUPPORTED_SYMBOLS) {
    holdings[sym] = {
      quantity: 0,
      costBasis: 0, // Remaining cost basis
      averageBuyPrice: 0,
    };
  }

  // 3. Process transactions chronologically using Weighted Average Cost Basis
  for (const tx of transactions) {
    const sym = tx.symbol;

    if (!holdings[sym]) {
      holdings[sym] = { quantity: 0, costBasis: 0, averageBuyPrice: 0 };
    }

    const state = holdings[sym];

    if (tx.type === 'BUY') {
      const addedCost = tx.quantity * tx.price;
      state.quantity += tx.quantity;
      state.costBasis += addedCost;
      state.averageBuyPrice = state.costBasis / state.quantity;
    } else if (tx.type === 'SELL') {
      if (state.quantity < tx.quantity) {
        const error = new Error(
          `Insufficient holdings for ${sym}. Available: ${state.quantity}, attempted SELL: ${tx.quantity}`
        );
        error.statusCode = 400;
        throw error;
      }

      // Reduce cost basis proportionally based on weighted average buy price
      const costReduced = tx.quantity * state.averageBuyPrice;
      state.costBasis -= costReduced;
      state.quantity -= tx.quantity;

      // Handle complete liquidation cleanly
      if (state.quantity <= 0.000000000001) {
        state.quantity = 0;
        state.costBasis = 0;
        state.averageBuyPrice = 0;
      }
    }
  }

  // 4. Fetch live market prices using marketDataService
  let livePrices;
  try {
    livePrices = await marketDataService.getMarketPrices();
  } catch (error) {
    const err = new Error(`Unable to fetch market data: ${error.message}`);
    err.statusCode = 503;
    throw err;
  }

  // 5. Calculate asset-level performance metrics
  const activeAssets = [];
  let totalInvestment = 0;
  let totalCurrentValue = 0;

  for (const sym of SUPPORTED_SYMBOLS) {
    const state = holdings[sym];
    if (state.quantity > 0) {
      const currentPrice = livePrices[sym] || 0;
      const currentValue = state.quantity * currentPrice;
      const costBasis = state.costBasis;
      const unrealizedProfitLoss = currentValue - costBasis;

      const unrealizedProfitLossPercentage =
        costBasis > 0 ? (unrealizedProfitLoss / costBasis) * 100 : 0;

      totalInvestment += costBasis;
      totalCurrentValue += currentValue;

      activeAssets.push({
        symbol: sym,
        quantity: roundDecimals(state.quantity, 8),
        averageBuyPrice: roundDecimals(state.averageBuyPrice, 2),
        costBasis: roundDecimals(costBasis, 2),
        currentPrice: roundDecimals(currentPrice, 2),
        currentValue: roundDecimals(currentValue, 2),
        unrealizedProfitLoss: roundDecimals(unrealizedProfitLoss, 2),
        unrealizedProfitLossPercentage: roundDecimals(
          unrealizedProfitLossPercentage,
          2
        ),
      });
    }
  }

  // 6. Calculate overall portfolio summary
  const totalUnrealizedProfitLoss = totalCurrentValue - totalInvestment;
  const totalUnrealizedProfitLossPercentage =
    totalInvestment > 0
      ? (totalUnrealizedProfitLoss / totalInvestment) * 100
      : 0;

  return {
    summary: {
      totalInvestment: roundDecimals(totalInvestment, 2),
      currentValue: roundDecimals(totalCurrentValue, 2),
      totalUnrealizedProfitLoss: roundDecimals(totalUnrealizedProfitLoss, 2),
      totalUnrealizedProfitLossPercentage: roundDecimals(
        totalUnrealizedProfitLossPercentage,
        2
      ),
    },
    assets: activeAssets,
  };
};

module.exports = {
  calculateUserPortfolio,
  roundDecimals,
};
