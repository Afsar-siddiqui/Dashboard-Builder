/**
 * Rate Limiting Middleware
 * 
 * This middleware provides rate limiting functionality for different
 * API endpoints to prevent abuse and ensure fair usage.
 */

const rateLimit = require('express-rate-limit');
const appConfig = require('../config/app');

/**
 * Create rate limiter for database operations
 * @returns {Function} Rate limiter middleware
 */
const createDatabaseLimiter = () => {
  return rateLimit({
    windowMs: appConfig.rateLimit.windowMs,
    max: appConfig.rateLimit.maxRequests.database,
    message: {
      success: false,
      error: 'Too many database connection attempts, please try again later.',
      retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: 'Too many database connection attempts, please try again later.',
        retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
      });
    }
  });
};

/**
 * Create rate limiter for query executions
 * @returns {Function} Rate limiter middleware
 */
const createQueryLimiter = () => {
  return rateLimit({
    windowMs: appConfig.rateLimit.windowMs,
    max: appConfig.rateLimit.maxRequests.queries,
    message: {
      success: false,
      error: 'Too many query executions, please try again later.',
      retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: 'Too many query executions, please try again later.',
        retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
      });
    }
  });
};

/**
 * Create rate limiter for file uploads
 * @returns {Function} Rate limiter middleware
 */
const createFileUploadLimiter = () => {
  return rateLimit({
    windowMs: appConfig.rateLimit.windowMs,
    max: appConfig.rateLimit.maxRequests.fileUpload,
    message: {
      success: false,
      error: 'Too many file uploads, please try again later.',
      retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: 'Too many file uploads, please try again later.',
        retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
      });
    }
  });
};

/**
 * Create rate limiter for API endpoint testing
 * @returns {Function} Rate limiter middleware
 */
const createApiTestLimiter = () => {
  return rateLimit({
    windowMs: appConfig.rateLimit.windowMs,
    max: 30, // Allow 30 API tests per 15 minutes
    message: {
      success: false,
      error: 'Too many API tests, please try again later.',
      retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: 'Too many API tests, please try again later.',
        retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
      });
    }
  });
};

/**
 * Create rate limiter for general API endpoints
 * @returns {Function} Rate limiter middleware
 */
const createGeneralLimiter = () => {
  return rateLimit({
    windowMs: appConfig.rateLimit.windowMs,
    max: 200, // Allow 200 requests per 15 minutes
    message: {
      success: false,
      error: 'Too many requests, please try again later.',
      retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        error: 'Too many requests, please try again later.',
        retryAfter: Math.ceil(appConfig.rateLimit.windowMs / 1000)
      });
    }
  });
};

module.exports = {
  createDatabaseLimiter,
  createQueryLimiter,
  createFileUploadLimiter,
  createApiTestLimiter,
  createGeneralLimiter
};
