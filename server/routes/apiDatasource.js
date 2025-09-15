/**
 * API Datasource Routes
 * Handles API endpoint management, testing, and monitoring
 */
const express = require('express');
const router = express.Router();
const apiManagementController = require('../controllers/apiManagementController');
const rateLimiter = require('../middleware/rateLimiter');
const AuthMiddleware = require('../middleware/auth');

// Apply rate limiting
const operationRateLimit = rateLimiter.createGeneralLimiter();
const testRateLimit = rateLimiter.createApiTestLimiter();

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
 * @route GET /api/api-datasource/endpoints
 * @desc Get all API endpoints for organization
 * @access Private
 */
router.get('/endpoints', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.getApiEndpoints.bind(apiManagementController)
);

/**
 * @route GET /api/api-datasource/endpoints/:id
 * @desc Get single API endpoint by ID
 * @access Private
 */
router.get('/endpoints/:id', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.getApiEndpoint.bind(apiManagementController)
);

/**
 * @route POST /api/api-datasource/endpoints
 * @desc Create new API endpoint
 * @access Private
 */
router.post('/endpoints', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.createApiEndpoint.bind(apiManagementController)
);

/**
 * @route PUT /api/api-datasource/endpoints/:id
 * @desc Update API endpoint
 * @access Private
 */
router.put('/endpoints/:id', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.updateApiEndpoint.bind(apiManagementController)
);

/**
 * @route DELETE /api/api-datasource/endpoints/:id
 * @desc Delete API endpoint
 * @access Private
 */
router.delete('/endpoints/:id', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.deleteApiEndpoint.bind(apiManagementController)
);

/**
 * @route POST /api/api-datasource/endpoints/:id/test
 * @desc Test API endpoint
 * @access Private
 */
router.post('/endpoints/:id/test', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  testRateLimit,
  apiManagementController.testApiEndpoint.bind(apiManagementController)
);

/**
 * @route GET /api/api-datasource/endpoints/:id/tests
 * @desc Get test history for API endpoint
 * @access Private
 */
router.get('/endpoints/:id/tests', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.getTestHistory.bind(apiManagementController)
);

/**
 * @route GET /api/api-datasource/health
 * @desc Health check for API management service
 * @access Private
 */
router.get('/health', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  apiManagementController.healthCheck.bind(apiManagementController)
);

module.exports = {
  router,
  setAuthMiddleware
};
