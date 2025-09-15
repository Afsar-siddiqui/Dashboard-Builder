/**
 * Database Connections Routes
 * 
 * This file defines all the API routes for database connection management
 * including CRUD operations, testing, and statistics.
 */

const express = require('express');
const router = express.Router();
const rateLimiter = require('../middleware/rateLimiter');

// Import the operational database controller for testing connections
const databaseController = require('../controllers/databaseController');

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

// Rate limiting for different operations
const createRateLimit = rateLimiter.createGeneralLimiter();
const testRateLimit = rateLimiter.createGeneralLimiter();
const generalRateLimit = rateLimiter.createGeneralLimiter();

// Import controller (will be injected with database instance)
let DatabaseConnectionController;

/**
 * Set the controller instance (called from app.js)
 * @param {DatabaseConnectionController} controller - Controller instance
 */
function setController(controller) {
  DatabaseConnectionController = controller;
}

// Initialize database table
router.post('/initialize', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.initializeTable(req, res);
});

// Create new database connection
router.post('/', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.createConnection(req, res);
});

// Get all database connections with optional filtering
router.get('/', authenticate, generalRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.getAllConnections(req, res);
});

// Get database connection by ID
router.get('/:id', authenticate, generalRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.getConnectionById(req, res);
});

// Update database connection
router.put('/:id', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.updateConnection(req, res);
});

// Delete database connection
router.delete('/:id', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.deleteConnection(req, res);
});

// Test database connection
router.post('/test', authenticate, testRateLimit, async (req, res) => {
  // Use the operational database controller for testing connections
  await databaseController.testConnection(req, res);
});

// Test database connection by ID
router.get('/test/:connectionId', authenticate, testRateLimit, async (req, res) => {
  // Use the operational database controller for testing connections by ID
  await databaseController.testConnectionById(req, res);
});

// Activate database connection
router.post('/:id/activate', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.activateConnection(req, res);
});

// Deactivate database connection
router.post('/:id/deactivate', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.deactivateConnection(req, res);
});

// Get connection statistics
router.get('/stats/overview', authenticate, generalRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.getStatistics(req, res);
});

// Export connections to JSON
router.get('/export/json', authenticate, generalRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.exportConnections(req, res);
});

// Import connections from JSON
router.post('/import/json', authenticate, createRateLimit, async (req, res) => {
  if (!DatabaseConnectionController) {
    return res.status(500).json({
      success: false,
      message: 'Controller not initialized',
      timestamp: new Date().toISOString()
    });
  }
  await DatabaseConnectionController.importConnections(req, res);
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Database Connections API is healthy',
    timestamp: new Date().toISOString(),
    endpoints: {
      'POST /': 'Create new connection',
      'GET /': 'Get all connections',
      'GET /:id': 'Get connection by ID',
      'PUT /:id': 'Update connection',
      'DELETE /:id': 'Delete connection',
      'POST /test': 'Test connection',
      'POST /:id/activate': 'Activate connection',
      'POST /:id/deactivate': 'Deactivate connection',
      'GET /stats/overview': 'Get statistics',
      'GET /export/json': 'Export connections',
      'POST /import/json': 'Import connections'
    }
  });
});

module.exports = {
  router,
  setController,
  setAuthMiddleware
};
