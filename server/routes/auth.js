/**
 * Authentication Routes
 * 
 * Routes for user authentication, registration, and session management
 * Similar to Power BI's authentication system
 */

const express = require('express');
const sql = require('mssql');
const { createDatabaseLimiter } = require('../middleware/rateLimiter');
const User = require('../models/User');

// Create authentication router
const router = express.Router();

// Authentication controller and middleware instances (will be set when database is available)
let authController;
let authMiddleware;
let databasePool;

/**
 * Set authentication controller and middleware
 * @param {AuthController} controller - Authentication controller instance
 * @param {AuthMiddleware} middleware - Authentication middleware instance
 * @param {Object} pool - Database connection pool
 */
function setAuthController(controller, middleware, pool) {
  authController = controller;
  authMiddleware = middleware;
  databasePool = pool;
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
    console.log('Getting users');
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
    try {
      if (!databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      // Get query parameters for pagination and filtering
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search || '';
      const isActive = req.query.isActive !== undefined ? req.query.isActive === 'true' : null;

      // Get users with pagination
      const result = await User.findAll(databasePool, {
        page,
        limit,
        search,
        isActive
      });
      
      // Transform user data to exclude sensitive information
      const users = result.users.map(user => ({
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        isActive: user.isActive,
        isVerified: user.isVerified,
        emailVerifiedAt: user.emailVerifiedAt,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        // Role information
        roleName: user.roleName,
        roleDescription: user.roleDescription,
        roleIsActive: user.roleIsActive
      }));

      res.json({
        success: true,
        data: users,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit)
        }
      });
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch users',
        error: error.message
      });
    }
  }
);

/**
 * @route   PUT /api/auth/users/:id
 * @desc    Update user (Admin only)
 * @access  Private (Admin)
 */
router.put('/users/:id', 
  (req, res, next) => {
    console.log('Updating user:', req.params.id);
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
    try {
      if (!databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const userId = parseInt(req.params.id);
      const updateData = req.body;

      // Validate required fields
      if (!userId || isNaN(userId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid user ID'
        });
      }

      // Check if user exists
      const existingUser = await User.findById(databasePool, userId);
      if (!existingUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Handle role update if roleName is provided
      if (updateData.roleName) {
        // Get role ID by name
        const roleRequest = databasePool.request();
        roleRequest.input('roleName', sql.NVarChar(100), updateData.roleName);
        const roleResult = await roleRequest.query(`
          SELECT id FROM roles WHERE name = @roleName
        `);

        if (roleResult.recordset.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'Invalid role name'
          });
        }

        const roleId = roleResult.recordset[0].id;

        // Update user role
        const roleUpdateRequest = databasePool.request();
        roleUpdateRequest.input('userId', sql.Int, userId);
        roleUpdateRequest.input('roleId', sql.Int, roleId);
        
        // First, remove existing role
        await roleUpdateRequest.query(`
          DELETE FROM user_roles WHERE user_id = @userId
        `);
        
        // Add new role
        await roleUpdateRequest.query(`
          INSERT INTO user_roles (user_id, role_id, assigned_at, assigned_by)
          VALUES (@userId, @roleId, GETDATE(), @userId)
        `);
      }

      // Remove roleName from updateData before updating user
      const { roleName, ...userUpdateData } = updateData;

      // Update user
      const updatedUser = await User.update(databasePool, userId, userUpdateData);
      
      if (updatedUser) {
        // Get updated user with role information
        const userWithRoleRequest = databasePool.request();
        userWithRoleRequest.input('userId', sql.Int, userId);
        const userWithRoleResult = await userWithRoleRequest.query(`
          SELECT 
            u.*,
            r.name as role_name,
            r.description as role_description,
            ur.is_active as role_is_active
          FROM users u
          LEFT JOIN user_roles ur ON u.id = ur.user_id
          LEFT JOIN roles r ON ur.role_id = r.id
          WHERE u.id = @userId
        `);

        let userResponse;
        if (userWithRoleResult.recordset.length > 0) {
          const userWithRole = new User(userWithRoleResult.recordset[0]);
          userResponse = {
            id: userWithRole.id,
            email: userWithRole.email,
            username: userWithRole.username,
            firstName: userWithRole.firstName,
            lastName: userWithRole.lastName,
            displayName: userWithRole.displayName,
            avatarUrl: userWithRole.avatarUrl,
            isActive: userWithRole.isActive,
            isVerified: userWithRole.isVerified,
            emailVerifiedAt: userWithRole.emailVerifiedAt,
            lastLoginAt: userWithRole.lastLoginAt,
            createdAt: userWithRole.createdAt,
            updatedAt: userWithRole.updatedAt,
            roleName: userWithRole.roleName,
            roleDescription: userWithRole.roleDescription,
            roleIsActive: userWithRole.roleIsActive
          };
        } else {
          // Fallback to basic user data if role query fails
          userResponse = {
            id: updatedUser.id,
            email: updatedUser.email,
            username: updatedUser.username,
            firstName: updatedUser.firstName,
            lastName: updatedUser.lastName,
            displayName: updatedUser.displayName,
            avatarUrl: updatedUser.avatarUrl,
            isActive: updatedUser.isActive,
            isVerified: updatedUser.isVerified,
            emailVerifiedAt: updatedUser.emailVerifiedAt,
            lastLoginAt: updatedUser.lastLoginAt,
            createdAt: updatedUser.createdAt,
            updatedAt: updatedUser.updatedAt
          };
        }

        res.json({
          success: true,
          data: userResponse,
          message: 'User updated successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to update user'
        });
      }
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update user',
        error: error.message
      });
    }
  }
);

/**
 * @route   DELETE /api/auth/users/:id
 * @desc    Delete user (Admin only)
 * @access  Private (Admin)
 */
router.delete('/users/:id', 
  (req, res, next) => {
    console.log('Deleting user:', req.params.id);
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
    try {
      if (!databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const userId = parseInt(req.params.id);

      // Validate required fields
      if (!userId || isNaN(userId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid user ID'
        });
      }

      // Check if user exists
      const existingUser = await User.findById(databasePool, userId);
      if (!existingUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Delete user
      const deleted = await User.delete(databasePool, userId);
      
      if (deleted) {
        res.json({
          success: true,
          message: 'User deleted successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to delete user'
        });
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete user',
        error: error.message
      });
    }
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
