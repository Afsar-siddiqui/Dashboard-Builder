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
router.post('/initialize', createRateLimit, async (req, res) => {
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
router.post('/', createRateLimit, async (req, res) => {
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
router.get('/', generalRateLimit, async (req, res) => {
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
router.get('/:id', generalRateLimit, async (req, res) => {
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
router.put('/:id', createRateLimit, async (req, res) => {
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
router.delete('/:id', createRateLimit, async (req, res) => {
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
router.post('/test', testRateLimit, async (req, res) => {
  // Use the operational database controller for testing connections
  await databaseController.testConnection(req, res);
});

// Activate database connection
router.post('/:id/activate', createRateLimit, async (req, res) => {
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
router.post('/:id/deactivate', createRateLimit, async (req, res) => {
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
router.get('/stats/overview', generalRateLimit, async (req, res) => {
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
router.get('/export/json', generalRateLimit, async (req, res) => {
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
router.post('/import/json', createRateLimit, async (req, res) => {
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
  setController
};
