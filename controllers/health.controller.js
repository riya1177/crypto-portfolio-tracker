/**
 * Health check controller
 * @route GET /api/health
 */
const getHealthStatus = (req, res) => {
  res.status(200).json({
    status: 'ok',
  });
};

module.exports = {
  getHealthStatus,
};
