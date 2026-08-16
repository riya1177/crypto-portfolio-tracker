const { SUPPORTED_SYMBOLS, TRANSACTION_TYPES } = require('../models/Transaction');

/**
 * Validate email format using regex
 */
const isValidEmail = (email) => {
  const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,})+$/;
  return typeof email === 'string' && emailRegex.test(email.trim());
};

/**
 * Helper to check if a value is a strict finite positive number > 0
 * Rejects NaN, Infinity, -Infinity, strings, null, undefined, 0, and negative numbers
 */
const isPositiveFiniteNumber = (val) => {
  return (
    typeof val === 'number' &&
    !Number.isNaN(val) &&
    Number.isFinite(val) &&
    val > 0
  );
};

/**
 * Validate registration input payload
 */
const validateRegisterInput = ({ name, email, password }) => {
  const errors = [];

  if (!name || typeof name !== 'string' || !name.trim()) {
    errors.push('Name is required');
  }

  if (!email || !isValidEmail(email)) {
    errors.push('A valid email address is required');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validate login input payload
 */
const validateLoginInput = ({ email, password }) => {
  const errors = [];

  if (!email || !isValidEmail(email)) {
    errors.push('A valid email address is required');
  }

  if (!password || typeof password !== 'string' || !password.trim()) {
    errors.push('Password is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validate transaction creation payload
 */
const validateTransactionInput = ({ symbol, type, quantity, price }) => {
  const errors = [];

  // Symbol check
  const upperSymbol = typeof symbol === 'string' ? symbol.trim().toUpperCase() : '';
  if (!upperSymbol || !SUPPORTED_SYMBOLS.includes(upperSymbol)) {
    errors.push(`Symbol must be one of: ${SUPPORTED_SYMBOLS.join(', ')}`);
  }

  // Type check
  const upperType = typeof type === 'string' ? type.trim().toUpperCase() : '';
  if (!upperType || !TRANSACTION_TYPES.includes(upperType)) {
    errors.push(`Transaction type must be one of: ${TRANSACTION_TYPES.join(', ')}`);
  }

  // Quantity check: rejects NaN, Infinity, strings, null, <= 0
  if (!isPositiveFiniteNumber(quantity)) {
    errors.push('Quantity must be a positive finite number greater than 0');
  }

  // Price check: rejects NaN, Infinity, strings, null, <= 0
  if (!isPositiveFiniteNumber(price)) {
    errors.push('Price must be a positive finite number greater than 0');
  }

  return {
    isValid: errors.length === 0,
    errors,
    sanitized: {
      symbol: upperSymbol,
      type: upperType,
      quantity,
      price,
    },
  };
};

module.exports = {
  isValidEmail,
  isPositiveFiniteNumber,
  validateRegisterInput,
  validateLoginInput,
  validateTransactionInput,
};
