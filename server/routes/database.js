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

// Database connection management
router.post('/connections', createDatabaseLimiter(), databaseController.createConnection.bind(databaseController));
router.get('/connections', databaseController.getConnections.bind(databaseController));
router.get('/connections/:connectionId', databaseController.getConnectionById.bind(databaseController));
router.put('/connections/:connectionId', createDatabaseLimiter(), databaseController.updateConnection.bind(databaseController));
router.delete('/connections/:connectionId', createDatabaseLimiter(), databaseController.deleteConnection.bind(databaseController));
router.post('/connections/:connectionId/activate', createDatabaseLimiter(), databaseController.activateConnection.bind(databaseController));

// Query execution (with stricter rate limiting and validation)
router.post('/execute-query', 
  createQueryLimiter(), 
  sanitizeQueryParams,
  validateDatabaseQuery, 
  databaseController.executeQuery.bind(databaseController)
);

// Schema discovery
router.get('/schema/:connectionId', databaseController.getSchema.bind(databaseController));

module.exports = router;
