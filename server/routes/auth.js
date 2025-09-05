/**
 * Authentication Routes
 * 
 * Routes for user authentication, registration, and session management
 * Similar to Power BI's authentication system
 */

const express = require('express');
const { createDatabaseLimiter } = require('../middleware/rateLimiter');

// Create authentication router
const router = express.Router();

// Authentication controller and middleware instances (will be set when database is available)
let authController;
let authMiddleware;

/**
 * Set authentication controller and middleware
 * @param {AuthController} controller - Authentication controller instance
 * @param {AuthMiddleware} middleware - Authentication middleware instance
 */
function setAuthController(controller, middleware) {
  authController = controller;
  authMiddleware = middleware;
}

// =====================================================
// Public Routes (No Authentication Required)
// =====================================================

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', 
  createDatabaseLimiter(5, 15 * 60 * 1000), // 5 attempts per 15 minutes
  async (req, res) => {
    if (!authController) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    await authController.register(req, res);
  }
);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', 
  createDatabaseLimiter(10, 15 * 60 * 1000), // 10 attempts per 15 minutes
  async (req, res) => {
    if (!authController) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    await authController.login(req, res);
  }
);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token
 * @access  Public (requires refresh token)
 */
router.post('/refresh', 
  createDatabaseLimiter(20, 15 * 60 * 1000), // 20 attempts per 15 minutes
  async (req, res) => {
    if (!authController) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    await authController.refreshToken(req, res);
  }
);

/**
 * @route   GET /api/auth/validate
 * @desc    Validate JWT token
 * @access  Public (requires Bearer token)
 */
router.get('/validate', 
  createDatabaseLimiter(50, 15 * 60 * 1000), // 50 attempts per 15 minutes
  async (req, res) => {
    if (!authController) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    await authController.validateToken(req, res);
  }
);

// =====================================================
// Protected Routes (Authentication Required)
// =====================================================

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.post('/logout', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.logout(req, res);
  }
);

/**
 * @route   GET /api/auth/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.getProfile(req, res);
  }
);

/**
 * @route   GET /api/auth/role
 * @desc    Get current user role and permissions (secure)
 * @access  Private
 */
router.get('/role', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.getUserRole(req, res);
  }
);

/**
 * @route   GET /api/auth/roles
 * @desc    Get all available roles
 * @access  Private (Admin required)
 */
router.get('/roles', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.getRoles(req, res);
  }
);

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.updateProfile(req, res);
  }
);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.post('/change-password', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  createDatabaseLimiter(5, 15 * 60 * 1000), // 5 attempts per 15 minutes
  async (req, res) => {
    await authController.changePassword(req, res);
  }
);

/**
 * @route   POST /api/auth/create-user
 * @desc    Create user with specific role and permissions (Admin only)
 * @access  Private (Admin required)
 */
router.post('/create-user', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  createDatabaseLimiter(10, 15 * 60 * 1000), // 10 attempts per 15 minutes
  async (req, res) => {
    await authController.createUser(req, res);
  }
);

/**
 * @route   GET /api/auth/sessions
 * @desc    Get user sessions
 * @access  Private
 */
router.get('/sessions', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.getSessions(req, res);
  }
);

/**
 * @route   DELETE /api/auth/sessions/:sessionId
 * @desc    Revoke a specific session
 * @access  Private
 */
router.delete('/sessions/:sessionId', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  async (req, res) => {
    await authController.revokeSession(req, res);
  }
);

// =====================================================
// Admin Routes (Admin/Super Admin Required)
// =====================================================

/**
 * @route   GET /api/auth/users
 * @desc    Get all users (Admin only)
 * @access  Private (Admin)
 */
router.get('/users', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  (req, res, next) => {
    authMiddleware.requireAnyRole(['admin', 'super_admin'])(req, res, next);
  },
  async (req, res) => {
    // This would be implemented in a separate UserController
    res.status(501).json({
      success: false,
      message: 'User management endpoints not yet implemented'
    });
  }
);

/**
 * @route   GET /api/auth/roles
 * @desc    Get all roles (Admin only)
 * @access  Private (Admin)
 */
router.get('/roles', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  (req, res, next) => {
    authMiddleware.requireAnyRole(['admin', 'super_admin'])(req, res, next);
  },
  async (req, res) => {
    // This would be implemented in a separate RoleController
    res.status(501).json({
      success: false,
      message: 'Role management endpoints not yet implemented'
    });
  }
);

// =====================================================
// Health Check
// =====================================================

/**
 * @route   GET /api/auth/health
 * @desc    Health check for auth service
 * @access  Public
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Authentication service is healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// =====================================================
// Error Handling
// =====================================================

// Handle 404 for auth routes
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Auth route ${req.originalUrl} not found`
  });
});

module.exports = {
  router,
  setAuthController
};
