/**
 * Pagination validation middleware
 * SECURITY: Prevents DoS attacks by limiting query size
 */

const MAX_LIMIT = 500;
const DEFAULT_LIMIT = 20;

/**
 * Validates and sanitizes pagination parameters
 * Usage: app.use(validatePagination);
 */
const validatePagination = (req, res, next) => {
  const { page = 1, limit = DEFAULT_LIMIT } = req.query;

  // Parse and validate page number
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  // Parse and validate limit (cap at MAX_LIMIT)
  let limitNum = Math.min(parseInt(limit, 10) || DEFAULT_LIMIT, MAX_LIMIT);
  if (limitNum < 1) limitNum = DEFAULT_LIMIT;

  // Store validated values back on request
  req.pagination = {
    page: pageNum,
    limit: limitNum,
    skip: (pageNum - 1) * limitNum,
  };

  // Add header to indicate limit
  res.setHeader('X-Pagination-Max-Limit', MAX_LIMIT);

  next();
};

module.exports = { validatePagination, MAX_LIMIT };
