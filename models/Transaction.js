const mongoose = require('mongoose');

const SUPPORTED_SYMBOLS = ['BTC', 'ETH', 'SOL'];
const TRANSACTION_TYPES = ['BUY', 'SELL'];

const TransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    symbol: {
      type: String,
      required: [true, 'Cryptocurrency symbol is required'],
      uppercase: true,
      trim: true,
      enum: {
        values: SUPPORTED_SYMBOLS,
        message: 'Cryptocurrency {VALUE} is not supported. Must be BTC, ETH, or SOL.',
      },
    },
    type: {
      type: String,
      required: [true, 'Transaction type is required'],
      uppercase: true,
      trim: true,
      enum: {
        values: TRANSACTION_TYPES,
        message: 'Transaction type {VALUE} is invalid. Must be BUY or SELL.',
      },
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isFinite(v) && v > 0;
        },
        message: 'Quantity must be a positive finite number greater than 0.',
      },
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      validate: {
        validator: function (v) {
          return typeof v === 'number' && Number.isFinite(v) && v > 0;
        },
        message: 'Price must be a positive finite number greater than 0.',
      },
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for querying a user's transactions sorted newest first
TransactionSchema.index({ userId: 1, timestamp: -1 });

module.exports = {
  Transaction: mongoose.model('Transaction', TransactionSchema),
  SUPPORTED_SYMBOLS,
  TRANSACTION_TYPES,
};
