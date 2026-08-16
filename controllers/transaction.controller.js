const { Transaction } = require('../models/Transaction');
const { validateTransactionInput } = require('../utils/validation');

/**
 * Create a new cryptocurrency transaction
 * @route POST /api/transactions
 */
const createTransaction = async (req, res, next) => {
  try {
    const { symbol, type, quantity, price } = req.body;

    // Validate inputs
    const validation = validateTransactionInput({ symbol, type, quantity, price });
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: {
          message: validation.errors.join(', '),
        },
      });
    }

    const { sanitized } = validation;

    // Insufficient holdings check for SELL transactions
    if (sanitized.type === 'SELL') {
      const existingTxs = await Transaction.find({
        userId: req.user._id,
        symbol: sanitized.symbol,
      }).sort({ timestamp: 1 });

      let currentHolding = 0;
      for (const tx of existingTxs) {
        if (tx.type === 'BUY') {
          currentHolding += tx.quantity;
        } else if (tx.type === 'SELL') {
          currentHolding -= tx.quantity;
        }
      }

      if (currentHolding < sanitized.quantity) {
        return res.status(400).json({
          success: false,
          error: {
            message: `Insufficient holdings. Available ${sanitized.symbol}: ${currentHolding}, attempted SELL: ${sanitized.quantity}`,
          },
        });
      }
    }

    // Calculate totalAmount after verifying finite positive numbers
    const totalAmount = sanitized.quantity * sanitized.price;

    const transaction = await Transaction.create({
      userId: req.user._id,
      symbol: sanitized.symbol,
      type: sanitized.type,
      quantity: sanitized.quantity,
      price: sanitized.price,
      totalAmount,
    });

    return res.status(201).json({
      success: true,
      transaction,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all transactions for the authenticated user with optional filtering
 * @route GET /api/transactions
 */
const getTransactions = async (req, res, next) => {
  try {
    const { symbol, type, startDate, endDate } = req.query;

    const query = { userId: req.user._id };

    if (symbol && typeof symbol === 'string') {
      query.symbol = symbol.trim().toUpperCase();
    }

    if (type && typeof type === 'string') {
      query.type = type.trim().toUpperCase();
    }

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) {
        const start = new Date(startDate);
        if (!isNaN(start.getTime())) {
          query.timestamp.$gte = start;
        }
      }
      if (endDate) {
        const end = new Date(endDate);
        if (!isNaN(end.getTime())) {
          query.timestamp.$lte = end;
        }
      }
    }

    const transactions = await Transaction.find(query).sort({ timestamp: -1 });

    return res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get a single transaction by ID (belonging to authenticated user)
 * @route GET /api/transactions/:id
 */
const getTransactionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Transaction not found',
        },
      });
    }

    const transaction = await Transaction.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Transaction not found',
        },
      });
    }

    return res.status(200).json({
      success: true,
      transaction,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a transaction by ID (belonging to authenticated user)
 * @route DELETE /api/transactions/:id
 */
const deleteTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Transaction not found',
        },
      });
    }

    const transaction = await Transaction.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Transaction not found',
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  getTransactionById,
  deleteTransaction,
};
