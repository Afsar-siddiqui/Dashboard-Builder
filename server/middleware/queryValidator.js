/**
 * Query Validation Middleware
 * 
 * This middleware validates database queries to prevent
 * dangerous operations and ensure security.
 * 
 * SECURITY RESTRICTIONS:
 * =====================
 * 
 * 1. SELECT-ONLY POLICY:
 *    - Only SELECT queries are allowed for dashboard data visualization
 *    - All modification queries (INSERT, UPDATE, DELETE, DROP, etc.) are blocked
 *    - Prevents data corruption and unauthorized modifications
 * 
 * 2. INJECTION PREVENTION:
 *    - Blocks UNION-based injection attempts
 *    - Prevents stored procedure execution (EXEC, xp_, sp_)
 *    - Detects comment-based bypass attempts
 *    - Blocks semicolon-based statement chaining
 * 
 * 3. QUERY LENGTH LIMITS:
 *    - Maximum query length enforced to prevent DoS attacks
 *    - Multiple statement execution blocked
 * 
 * 4. PATTERN DETECTION:
 *    - Regex-based detection of dangerous SQL patterns
 *    - Comprehensive coverage of common attack vectors
 */

const appConfig = require('../config/app');

/**
 * Validate database query for security
 * @param {string} query - SQL query to validate
 * @returns {Object} Validation result
 */
const validateQuery = (query) => {
  if (!query || typeof query !== 'string') {
    return {
      isValid: false,
      error: 'Query must be a non-empty string'
    };
  }

  const upperQuery = query.toUpperCase().trim();
  
  // Check query length
  if (upperQuery.length > appConfig.querySecurity.maxQueryLength) {
    return {
      isValid: false,
      error: `Query too long. Maximum length is ${appConfig.querySecurity.maxQueryLength} characters`
    };
  }

  // Check for dangerous keywords
  for (const keyword of appConfig.querySecurity.dangerousKeywords) {
    if (upperQuery.includes(keyword)) {
      return {
        isValid: false,
        error: `Query contains forbidden keyword: ${keyword}`
      };
    }
  }

  // Check if query starts with allowed operations
  const startsWithAllowed = appConfig.querySecurity.allowedOperations.some(operation => 
    upperQuery.startsWith(operation)
  );

  if (!startsWithAllowed) {
    // Check if it's a modification query and provide specific error
    const modificationKeywords = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE'];
    const isModificationQuery = modificationKeywords.some(keyword => 
      upperQuery.startsWith(keyword)
    );
    
    if (isModificationQuery) {
      return {
        isValid: false,
        error: 'Cannot perform this query. Only SELECT queries are allowed for dashboard data visualization.'
      };
    }
    
    return {
      isValid: false,
      error: `Query must start with one of: ${appConfig.querySecurity.allowedOperations.join(', ')}`
    };
  }

  // Additional security checks
  if (upperQuery.includes(';') && upperQuery.split(';').length > 2) {
    return {
      isValid: false,
      error: 'Multiple statements not allowed'
    };
  }

  // Check for potential SQL injection patterns and bypass attempts
  const suspiciousPatterns = [
    /UNION\s+ALL/i,
    /UNION\s+SELECT/i,
    /EXEC\s*\(/i,
    /EXECUTE\s*\(/i,
    /xp_/i,
    /sp_/i,
    // Prevent attempts to bypass SELECT-only restriction
    /INSERT\s+INTO/i,
    /UPDATE\s+SET/i,
    /DELETE\s+FROM/i,
    /DROP\s+TABLE/i,
    /CREATE\s+TABLE/i,
    /ALTER\s+TABLE/i,
    /TRUNCATE\s+TABLE/i,
    // Prevent comment-based bypasses
    /\/\*.*\*\/.*(?:INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)/i,
    // Prevent semicolon-based statement chaining
    /;\s*(?:INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)/i
  ];

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(upperQuery)) {
      return {
        isValid: false,
        error: 'Query contains potentially dangerous patterns or modification attempts'
      };
    }
  }

  return {
    isValid: true,
    error: null
  };
};

/**
 * Middleware to validate database queries
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const validateDatabaseQuery = (req, res, next) => {
  const { query } = req.body;
  
  if (!query) {
    return res.status(400).json({
      success: false,
      error: 'Query is required'
    });
  }

  const validation = validateQuery(query);
  
  if (!validation.isValid) {
    return res.status(400).json({
      success: false,
      error: validation.error
    });
  }

  next();
};

/**
 * Middleware to validate query parameters
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const validateQueryParams = (req, res, next) => {
  const { limit, offset, orderBy, groupBy } = req.query;
  
  // Validate limit
  if (limit && (isNaN(limit) || parseInt(limit) < 1 || parseInt(limit) > 1000)) {
    return res.status(400).json({
      success: false,
      error: 'Limit must be a number between 1 and 1000'
    });
  }

  // Validate offset
  if (offset && (isNaN(offset) || parseInt(offset) < 0)) {
    return res.status(400).json({
      success: false,
      error: 'Offset must be a non-negative number'
    });
  }

  // Validate orderBy (basic SQL injection prevention)
  if (orderBy && !/^[a-zA-Z0-9_,\s]+$/.test(orderBy)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid orderBy parameter'
    });
  }

  // Validate groupBy (basic SQL injection prevention)
  if (groupBy && !/^[a-zA-Z0-9_,\s]+$/.test(groupBy)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid groupBy parameter'
    });
  }

  next();
};

/**
 * Sanitize query parameters
 * @param {string} value - Value to sanitize
 * @returns {string} Sanitized value
 */
const sanitizeQueryParam = (value) => {
  if (typeof value !== 'string') {
    return value;
  }
  
  // Remove potentially dangerous characters
  return value.replace(/[;'"\\]/g, '');
};

/**
 * Middleware to sanitize query parameters
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const sanitizeQueryParams = (req, res, next) => {
  // Sanitize query parameters
  if (req.query) {
    Object.keys(req.query).forEach(key => {
      if (typeof req.query[key] === 'string') {
        req.query[key] = sanitizeQueryParam(req.query[key]);
      }
    });
  }

  // Sanitize body parameters
  if (req.body && req.body.query) {
    req.body.query = sanitizeQueryParam(req.body.query);
  }

  next();
};

module.exports = {
  validateQuery,
  validateDatabaseQuery,
  validateQueryParams,
  sanitizeQueryParam,
  sanitizeQueryParams
};
