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

// Apply rate limiting to all database routes
router.use(createDatabaseLimiter());

// Test database connection
router.post('/test', createDatabaseLimiter(), databaseController.testConnection.bind(databaseController));


// Query execution (with stricter rate limiting and validation)
router.post('/execute-query', 
  createQueryLimiter(), 
  sanitizeQueryParams,
  validateDatabaseQuery, 
  databaseController.executeQuery.bind(databaseController)
);

// Get available tables from database
router.post('/tables', 
  createQueryLimiter(), 
  databaseController.getTables.bind(databaseController)
);

// Schema discovery
router.get('/schema/:connectionId', databaseController.getSchema.bind(databaseController));

// Executed queries management (for dashboard builder)
router.get('/executed-queries', databaseController.getExecutedQueries.bind(databaseController));
router.get('/executed-queries-by-id/:queryId', databaseController.getExecuteQueryResponseById.bind(databaseController));
router.get('/executed-queries/:queryId', databaseController.getExecutedQueryById.bind(databaseController));
router.put('/executed-queries/:queryId', createDatabaseLimiter(), databaseController.updateExecutedQuery.bind(databaseController));
router.delete('/executed-queries/:queryId', createDatabaseLimiter(), databaseController.deleteExecutedQuery.bind(databaseController));

// Query favorites and tags
router.post('/executed-queries/:queryId/favorite', createDatabaseLimiter(), databaseController.toggleQueryFavorite.bind(databaseController));
router.post('/executed-queries/:queryId/tags', createDatabaseLimiter(), databaseController.addQueryTags.bind(databaseController));
router.delete('/executed-queries/:queryId/tags', createDatabaseLimiter(), databaseController.removeQueryTags.bind(databaseController));

// Get queries by connection (for dashboard builder)
router.get('/connections/:connectionId/queries', databaseController.getQueriesByConnection.bind(databaseController));

module.exports = router;
