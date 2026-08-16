const jwt = require('jsonwebtoken');

/**
 * Generate JWT token for user
 * @param {string} id User ID
 * @returns {string} JWT Token
 */
const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || 'fallback_secret_key_12345',
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '30d',
    }
  );
};

module.exports = {
  generateToken,
};
