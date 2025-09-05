/**
 * Authentication Middleware
 * 
 * JWT-based authentication and authorization middleware
 * Similar to Power BI's authentication system
 */

const jwt = require('jsonwebtoken');
const Session = require('../models/Session');
const User = require('../models/User');

class AuthMiddleware {
  constructor(database) {
    this.database = database;
    this.jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
  }

  /**
   * Authenticate JWT token
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @param {Function} next - Next middleware function
   */
  async authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          message: 'Access token is required'
        });
      }

      const token = authHeader.substring(7); // Remove 'Bearer ' prefix

      // Verify JWT token
      let decoded;
      try {
        decoded = jwt.verify(token, this.jwtSecret);
      } catch (jwtError) {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired token'
        });
      }

      // Check if token is a session token
      if (decoded.type !== 'session') {
        return res.status(401).json({
          success: false,
          message: 'Invalid token type'
        });
      }

      // Verify session exists and is active
      const sessionWithUser = await Session.findWithUser(this.database, token);
      if (!sessionWithUser) {
        return res.status(401).json({
          success: false,
          message: 'Session not found or expired'
        });
      }

      // Check if user is active
      if (!sessionWithUser.user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'User account is deactivated'
        });
      }

      // Update session last accessed time
      await Session.updateLastAccessed(this.database, token);

      // Attach user and session to request
      req.user = sessionWithUser.user;
      req.session = sessionWithUser.session;

      next();

    } catch (error) {
      console.error('Authentication error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during authentication'
      });
    }
  }

  /**
   * Optional authentication - doesn't fail if no token provided
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @param {Function} next - Next middleware function
   */
  async optionalAuth(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next(); // Continue without authentication
      }

      const token = authHeader.substring(7);

      try {
        const decoded = jwt.verify(token, this.jwtSecret);
        
        if (decoded.type === 'session') {
          const sessionWithUser = await Session.findWithUser(this.database, token);
          if (sessionWithUser && sessionWithUser.user.isActive) {
            req.user = sessionWithUser.user;
            req.session = sessionWithUser.session;
            await Session.updateLastAccessed(this.database, token);
          }
        }
      } catch (jwtError) {
        // Ignore JWT errors for optional auth
      }

      next();

    } catch (error) {
      console.error('Optional authentication error:', error);
      next(); // Continue even if there's an error
    }
  }

  /**
   * Check if user has specific permission
   * @param {string} permission - Permission name
   * @returns {Function} Middleware function
   */
  requirePermission(permission) {
    return async (req, res, next) => {
      try {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required'
          });
        }

        const user = await User.findById(this.database, req.user.id);
        if (!user) {
          return res.status(401).json({
            success: false,
            message: 'User not found'
          });
        }

        const hasPermission = await user.hasPermission(this.database, permission);
        if (!hasPermission) {
          return res.status(403).json({
            success: false,
            message: 'Insufficient permissions'
          });
        }

        next();

      } catch (error) {
        console.error('Permission check error:', error);
        res.status(500).json({
          success: false,
          message: 'Internal server error during permission check'
        });
      }
    };
  }

  /**
   * Check if user has specific role
   * @param {string} role - Role name
   * @returns {Function} Middleware function
   */
  requireRole(role) {
    return async (req, res, next) => {
      try {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required'
          });
        }

        const user = await User.findById(this.database, req.user.id);
        if (!user) {
          return res.status(401).json({
            success: false,
            message: 'User not found'
          });
        }

        const hasRole = await user.hasRole(this.database, role);
        if (!hasRole) {
          return res.status(403).json({
            success: false,
            message: 'Insufficient role privileges'
          });
        }

        next();

      } catch (error) {
        console.error('Role check error:', error);
        res.status(500).json({
          success: false,
          message: 'Internal server error during role check'
        });
      }
    };
  }

  /**
   * Check if user has any of the specified roles
   * @param {Array} roles - Array of role names
   * @returns {Function} Middleware function
   */
  requireAnyRole(roles) {
    return async (req, res, next) => {
      try {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required'
          });
        }

        const user = await User.findById(this.database, req.user.id);
        if (!user) {
          return res.status(401).json({
            success: false,
            message: 'User not found'
          });
        }

        const userRoles = await user.getRoles(this.database);
        const userRoleNames = userRoles.map(role => role.name);

        const hasAnyRole = roles.some(role => userRoleNames.includes(role));
        if (!hasAnyRole) {
          return res.status(403).json({
            success: false,
            message: 'Insufficient role privileges'
          });
        }

        next();

      } catch (error) {
        console.error('Role check error:', error);
        res.status(500).json({
          success: false,
          message: 'Internal server error during role check'
        });
      }
    };
  }

  /**
   * Check if user is accessing their own resource or has admin privileges
   * @param {string} userIdParam - Parameter name containing user ID (default: 'userId')
   * @returns {Function} Middleware function
   */
  requireOwnershipOrAdmin(userIdParam = 'userId') {
    return async (req, res, next) => {
      try {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required'
          });
        }

        const user = await User.findById(this.database, req.user.id);
        if (!user) {
          return res.status(401).json({
            success: false,
            message: 'User not found'
          });
        }

        // Check if user is admin
        const isAdmin = await user.hasRole(this.database, 'admin') || 
                       await user.hasRole(this.database, 'super_admin');

        if (isAdmin) {
          return next(); // Admin can access any resource
        }

        // Check if user is accessing their own resource
        const targetUserId = req.params[userIdParam] || req.body[userIdParam];
        if (targetUserId && parseInt(targetUserId) === req.user.id) {
          return next(); // User is accessing their own resource
        }

        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only access your own resources.'
        });

      } catch (error) {
        console.error('Ownership check error:', error);
        res.status(500).json({
          success: false,
          message: 'Internal server error during ownership check'
        });
      }
    };
  }

  /**
   * Rate limiting for authentication endpoints
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   * @param {Function} next - Next middleware function
   */
  authRateLimit(req, res, next) {
    // This would integrate with your rate limiting middleware
    // For now, just pass through
    next();
  }

  /**
   * Validate password strength
   * @param {string} password - Password to validate
   * @returns {Object} Validation result
   */
  validatePassword(password) {
    const errors = [];

    if (!password) {
      errors.push('Password is required');
    } else {
      if (password.length < 8) {
        errors.push('Password must be at least 8 characters long');
      }
      if (!/[A-Z]/.test(password)) {
        errors.push('Password must contain at least one uppercase letter');
      }
      if (!/[a-z]/.test(password)) {
        errors.push('Password must contain at least one lowercase letter');
      }
      if (!/\d/.test(password)) {
        errors.push('Password must contain at least one number');
      }
      if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
        errors.push('Password must contain at least one special character');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate email format
   * @param {string} email - Email to validate
   * @returns {boolean} Is valid email
   */
  validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Sanitize user input
   * @param {string} input - Input to sanitize
   * @returns {string} Sanitized input
   */
  sanitizeInput(input) {
    if (typeof input !== 'string') {
      return input;
    }

    return input
      .trim()
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .substring(0, 1000); // Limit length
  }
}

module.exports = AuthMiddleware;
