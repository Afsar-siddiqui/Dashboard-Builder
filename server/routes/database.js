/**
 * Database Routes
 * 
 * This file defines all database-related API routes including
 * connection management, query execution, and schema discovery.
 */

const express = require('express');
const router = express.Router();
const databaseController = require('../controllers/databaseController');
const { createDatabaseLimiter, createQueryLimiter } = require('../middleware/rateLimiter');
const { validateDatabaseQuery, sanitizeQueryParams } = require('../middleware/queryValidator');

// Authentication middleware instance (will be set when database is available)
let authMiddleware;

/**
 * Set authentication middleware
 * @param {AuthMiddleware} middleware - Authentication middleware instance
 */
function setAuthMiddleware(middleware) {
  authMiddleware = middleware;
}

/**
 * Authentication wrapper function
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Next middleware function
 */
function authenticate(req, res, next) {
  if (!authMiddleware) {
    return res.status(503).json({
      success: false,
      message: 'Authentication service not initialized'
    });
  }
  authMiddleware.authenticate(req, res, next);
}

// Apply rate limiting to all database routes
router.use(createDatabaseLimiter());

// Test database connection
router.post('/test', authenticate, createDatabaseLimiter(), databaseController.testConnection.bind(databaseController));

// Test database connection by ID
router.get('/test/:connectionId', authenticate, createDatabaseLimiter(), databaseController.testConnectionById.bind(databaseController));


// Query execution (with stricter rate limiting and validation)
router.post('/execute-query', 
  authenticate,
  createQueryLimiter(), 
  sanitizeQueryParams,
  validateDatabaseQuery, 
  databaseController.executeQuery.bind(databaseController)
);

// Get available tables from database
router.post('/tables', 
  authenticate,
  createQueryLimiter(), 
  databaseController.getTables.bind(databaseController)
);

// Schema discovery
router.get('/schema/:connectionId', authenticate, databaseController.getSchema.bind(databaseController));

// Executed queries management (for dashboard builder)
router.get('/executed-queries', authenticate, databaseController.getExecutedQueries.bind(databaseController));
router.post('/executed-queries', authenticate, createDatabaseLimiter(), databaseController.createExecutedQuery.bind(databaseController));
router.get('/executed-queries-by-id/:queryId', authenticate, databaseController.getExecuteQueryResponseById.bind(databaseController));
router.get('/executed-queries/:queryId', authenticate, databaseController.getExecutedQueryById.bind(databaseController));
router.put('/executed-queries/:queryId', authenticate, createDatabaseLimiter(), databaseController.updateExecutedQuery.bind(databaseController));
router.delete('/executed-queries/:queryId', authenticate, createDatabaseLimiter(), databaseController.deleteExecutedQuery.bind(databaseController));

// Query favorites and tags
router.post('/executed-queries/:queryId/favorite', authenticate, createDatabaseLimiter(), databaseController.toggleQueryFavorite.bind(databaseController));
router.post('/executed-queries/:queryId/tags', authenticate, createDatabaseLimiter(), databaseController.addQueryTags.bind(databaseController));
router.delete('/executed-queries/:queryId/tags', authenticate, createDatabaseLimiter(), databaseController.removeQueryTags.bind(databaseController));

// Get queries by connection (for dashboard builder)
router.get('/connections/:connectionId/queries', authenticate, databaseController.getQueriesByConnection.bind(databaseController));

module.exports = {
  router,
  setAuthMiddleware
};
