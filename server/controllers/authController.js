/**
 * Authentication Controller
 * 
 * Handles user authentication, registration, and session management
 * Similar to Power BI's authentication system
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const sql = require('mssql');
const User = require('../models/User');
const Role = require('../models/Role');
const Session = require('../models/Session');
const { createDatabaseLimiter } = require('../middleware/rateLimiter');

class AuthController {
  constructor(database) {
    this.database = database;
    this.jwtSecret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';
    this.refreshTokenExpiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
  }

  /**
   * Register a new user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async register(req, res) {
    try {
      const { email, username, password, firstName, lastName, displayName } = req.body;
      console.log('Register request received:', { email, username, password, firstName, lastName, displayName });
      // Validation
      if (!email || !username || !password || !firstName || !lastName) {
        return res.status(400).json({
          success: false,
          message: 'Email, username, password, first name, and last name are required'
        });
      }

      // Check if user already exists
      const existingUserByEmail = await User.findByEmail(this.database, email);
      if (existingUserByEmail) {
        return res.status(409).json({
          success: false,
          message: 'User with this email already exists'
        });
      }

      const existingUserByUsername = await User.findByUsername(this.database, username);
      if (existingUserByUsername) {
        return res.status(409).json({
          success: false,
          message: 'Username is already taken'
        });
      }

      // Hash password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      // Create user
      const userData = {
        email: email.toLowerCase().trim(),
        username: username.toLowerCase().trim(),
        passwordHash,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName: displayName?.trim() || `${firstName} ${lastName}`,
        isActive: true,
        isVerified: false
      };

      const user = await User.create(this.database, userData);

      // Assign default role (viewer)
      const viewerRole = await Role.findByName(this.database, 'viewer');
      if (viewerRole) {
        await this.assignRoleToUser(user.id, viewerRole.id, user.id);
      }

      // Log audit
      await this.logAudit(user.id, 'user.register', 'user', user.id, {
        email: user.email,
        username: user.username
      });

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
          user: user.toJSON()
        }
      });

    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during registration'
      });
    }
  }

  /**
   * Create user with specific role and permissions (Admin only)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async createUser(req, res) {
    try {
      const { 
        email, 
        username, 
        password, 
        firstName, 
        lastName, 
        displayName, 
        roleName, 
        organizationId,
        isActive = true,
        isVerified = false
      } = req.body;

      // Validation
      if (!email || !username || !password || !firstName || !lastName || !roleName) {
        return res.status(400).json({
          success: false,
          message: 'Email, username, password, first name, last name, and role are required'
        });
      }

      // Check if user already exists
      const existingUserByEmail = await User.findByEmail(this.database, email);
      if (existingUserByEmail) {
        return res.status(409).json({
          success: false,
          message: 'User with this email already exists'
        });
      }

      const existingUserByUsername = await User.findByUsername(this.database, username);
      if (existingUserByUsername) {
        return res.status(409).json({
          success: false,
          message: 'Username is already taken'
        });
      }

      // Validate role exists
      const role = await Role.findByName(this.database, roleName);
      if (!role) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role specified'
        });
      }

      // Hash password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      // Create user
      const userData = {
        email: email.toLowerCase().trim(),
        username: username.toLowerCase().trim(),
        passwordHash,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName: displayName?.trim() || `${firstName} ${lastName}`,
        organizationId: organizationId || null,
        isActive: isActive,
        isVerified: isVerified
      };

      const user = await User.create(this.database, userData);

      // Assign specified role
      await this.assignRoleToUser(user.id, role.id, req.user.id);

      // Get user with role information
      const userWithRole = await User.findById(this.database, user.id);
      const roles = await userWithRole.getRoles(this.database);
      const permissions = await userWithRole.getPermissions(this.database);

      // Log audit
      await this.logAudit(req.user.id, 'user.create', 'user', user.id, {
        email: user.email,
        username: user.username,
        role: roleName,
        createdBy: req.user.id
      });

      res.status(201).json({
        success: true,
        message: 'User created successfully',
        data: {
          user: userWithRole.toJSON(),
          role: roles.length > 0 ? roles[0].name : null,
          permissions: permissions.map(p => p.name)
        }
      });

    } catch (error) {
      console.error('Create user error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during user creation'
      });
    }
  }

  /**
   * Login user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async login(req, res) {
    try {
      const { email, password, rememberMe = false } = req.body;
      console.log('Login request received:', { email, password, rememberMe });
      // Validation
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Email and password are required'
        });
      }

      // Find user
      const user = await User.findByEmail(this.database, email.toLowerCase().trim());
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      // Check if user is active
      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'Account is deactivated'
        });
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      console.log('Login request received:', { isPasswordValid });
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }
      
      // Generate tokens
      const sessionToken = this.generateSessionToken(user.id);
      const refreshToken = this.generateRefreshToken();
      const expiresAt = new Date(Date.now() + (rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000)); // 30 days or 1 day
      const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Create session
      const sessionData = {
        userId: user.id,
        sessionToken,
        refreshToken,
        deviceInfo: req.headers['user-agent'] || 'Unknown',
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        expiresAt,
        refreshExpiresAt
      };

      const session = await Session.create(this.database, sessionData);

      // Update user last login
      await User.update(this.database, user.id, {
        last_login_at: new Date()
      });

      // Get user roles and permissions
      const roles = await user.getRoles(this.database);
      const permissions = await user.getPermissions(this.database);

      // Log audit
      await this.logAudit(user.id, 'user.login', 'user', user.id, {
        ipAddress: sessionData.ipAddress,
        userAgent: sessionData.userAgent
      });

      res.json({
        success: true,
        message: 'Login successful',
        data: {
          user: user.toJSON(),
          session: {
            token: sessionToken,
            refreshToken,
            expiresAt
          },
          roles: roles.map(role => role.name),
          permissions: permissions.map(permission => permission.name)
        }
      });

    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during login'
      });
    }
  }

  /**
   * Refresh access token
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async refreshToken(req, res) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
      }

      // Find session by refresh token
      const session = await Session.findByRefreshToken(this.database, refreshToken);
      if (!session) {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired refresh token'
        });
      }

      // Generate new tokens
      const newSessionToken = this.generateSessionToken(session.userId);
      const newRefreshToken = this.generateRefreshToken();
      const newExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 1 day
      const newRefreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Update session
      const newTokens = {
        sessionToken: newSessionToken,
        refreshToken: newRefreshToken,
        expiresAt: newExpiresAt,
        refreshExpiresAt: newRefreshExpiresAt
      };

      const updatedSession = await Session.refreshTokens(this.database, refreshToken, newTokens);

      if (!updatedSession) {
        return res.status(401).json({
          success: false,
          message: 'Failed to refresh token'
        });
      }

      res.json({
        success: true,
        message: 'Token refreshed successfully',
        data: {
          session: {
            token: newSessionToken,
            refreshToken: newRefreshToken,
            expiresAt: newExpiresAt
          }
        }
      });

    } catch (error) {
      console.error('Refresh token error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during token refresh'
      });
    }
  }

  /**
   * Logout user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async logout(req, res) {
    try {
      const token = req.headers.authorization?.replace('Bearer ', '');

      if (token) {
        await Session.deactivate(this.database, token);
      }

      // Log audit
      if (req.user) {
        await this.logAudit(req.user.id, 'user.logout', 'user', req.user.id, {
          ipAddress: req.ip || req.connection.remoteAddress
        });
      }

      res.json({
        success: true,
        message: 'Logout successful'
      });

    } catch (error) {
      console.error('Logout error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during logout'
      });
    }
  }

  /**
   * Get current user profile
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getProfile(req, res) {
    try {
      const user = await User.findById(this.database, req.user.id);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      const roles = await user.getRoles(this.database);
      const permissions = await user.getPermissions(this.database);

      res.json({
        success: true,
        data: {
          user: user.toJSON(),
          roles: roles.map(role => role.name),
          permissions: permissions.map(permission => permission.name)
        }
      });

    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Get user role and permissions (secure endpoint)
   */
  async getUserRole(req, res) {
    try {
      const user = await User.findById(this.database, req.user.id);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      const roles = await user.getRoles(this.database);
      const permissions = await user.getPermissions(this.database);

      // Return only role and permissions (no sensitive user data)
      res.json({
        success: true,
        data: {
          role: roles.length > 0 ? roles[0].name : 'guest',
          permissions: permissions.map(permission => permission.name)
        }
      });

    } catch (error) {
      console.error('Get user role error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Get all available roles
   */
  async getRoles(req, res) {
    try {
      const result = await Role.findAll(this.database, { 
        page: 1, 
        limit: 100, 
        search: '', 
        includeSystem: true 
      });
      
      res.json({
        success: true,
        data: {
          roles: result.roles.map(role => ({
            id: role.id,
            name: role.name,
            description: role.description,
            isActive: true // All roles from database are considered active
          }))
        }
      });

    } catch (error) {
      console.error('Get roles error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Update user profile
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async updateProfile(req, res) {
    try {
      const { firstName, lastName, displayName, avatarUrl } = req.body;
      const userId = req.user.id;

      const updateData = {};
      if (firstName !== undefined) updateData.firstName = firstName;
      if (lastName !== undefined) updateData.lastName = lastName;
      if (displayName !== undefined) updateData.displayName = displayName;
      if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
      updateData.updatedBy = userId;

      const updatedUser = await User.update(this.database, userId, updateData);

      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Log audit
      await this.logAudit(userId, 'user.update_profile', 'user', userId, updateData);

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: {
          user: updatedUser.toJSON()
        }
      });

    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Change password
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async changePassword(req, res) {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user.id;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password and new password are required'
        });
      }

      // Get user
      const user = await User.findById(this.database, userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isCurrentPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect'
        });
      }

      // Hash new password
      const saltRounds = 12;
      const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

      // Update password
      await User.update(this.database, userId, {
        passwordHash: newPasswordHash,
        updatedBy: userId
      });

      // Deactivate all sessions (force re-login)
      await Session.deactivateAllForUser(this.database, userId);

      // Log audit
      await this.logAudit(userId, 'user.change_password', 'user', userId, {
        ipAddress: req.ip || req.connection.remoteAddress
      });

      res.json({
        success: true,
        message: 'Password changed successfully. Please login again.'
      });

    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Get user sessions
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getSessions(req, res) {
    try {
      const userId = req.user.id;
      const sessions = await Session.findByUserId(this.database, userId);

      res.json({
        success: true,
        data: {
          sessions: sessions.map(session => session.toJSON())
        }
      });

    } catch (error) {
      console.error('Get sessions error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Revoke session
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async revokeSession(req, res) {
    try {
      const { sessionId } = req.params;
      const userId = req.user.id;

      // Verify session belongs to user
      const sessions = await Session.findByUserId(this.database, userId);
      const session = sessions.find(s => s.id == sessionId);

      if (!session) {
        return res.status(404).json({
          success: false,
          message: 'Session not found'
        });
      }

      await Session.deactivate(this.database, session.sessionToken);

      // Log audit
      await this.logAudit(userId, 'user.revoke_session', 'session', sessionId, {
        sessionId: sessionId
      });

      res.json({
        success: true,
        message: 'Session revoked successfully'
      });

    } catch (error) {
      console.error('Revoke session error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Generate session token
   * @param {number} userId - User ID
   * @returns {string}
   */
  generateSessionToken(userId) {
    return jwt.sign(
      { userId, type: 'session' },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn }
    );
  }

  /**
   * Generate refresh token
   * @returns {string}
   */
  generateRefreshToken() {
    return crypto.randomBytes(64).toString('hex');
  }

  /**
   * Assign role to user
   * @param {number} userId - User ID
   * @param {number} roleId - Role ID
   * @param {number} assignedBy - User ID who assigned the role
   * @returns {Promise<boolean>}
   */
  async assignRoleToUser(userId, roleId, assignedBy) {
    try {
      const request = this.database.request();
      request.input('userId', sql.Int, userId);
      request.input('roleId', sql.Int, roleId);
      request.input('assignedBy', sql.Int, assignedBy);

      const result = await request.query(`
        INSERT INTO user_roles (user_id, role_id, assigned_by)
        VALUES (@userId, @roleId, @assignedBy)
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error assigning role to user:', error);
      throw error;
    }
  }

  /**
   * Log audit event
   * @param {number} userId - User ID
   * @param {string} action - Action performed
   * @param {string} resourceType - Type of resource
   * @param {number} resourceId - Resource ID
   * @param {Object} details - Additional details
   */
  async logAudit(userId, action, resourceType, resourceId, details = {}) {
    try {
      const request = this.database.request();
      request.input('userId', sql.Int, userId);
      request.input('action', sql.NVarChar(100), action);
      request.input('resourceType', sql.NVarChar(100), resourceType);
      request.input('resourceId', sql.Int, resourceId);
      request.input('details', sql.NVarChar(sql.MAX), JSON.stringify(details));

      await request.query(`
        INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details)
        VALUES (@userId, @action, @resourceType, @resourceId, @details)
      `);
    } catch (error) {
      console.error('Error logging audit:', error);
      // Don't throw error for audit logging failures
    }
  }

  /**
   * Validate JWT token
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async validateToken(req, res) {
    try {
      const token = req.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return res.status(401).json({
          success: false,
          message: 'No token provided'
        });
      }

      // Verify JWT token
      const decoded = jwt.verify(token, this.jwtSecret);
      
      // Get user from database
      const user = await User.findById(this.database, decoded.userId);
      if (!user || !user.is_active) {
        return res.status(401).json({
          success: false,
          message: 'Invalid token or user not found'
        });
      }

      // Get user role
      const role = await Role.findByUserId(this.database, user.id);
      
      // Generate new tokens
      const accessToken = jwt.sign(
        { userId: user.id, email: user.email, role: role?.name || 'viewer' },
        this.jwtSecret,
        { expiresIn: this.jwtExpiresIn }
      );

      const refreshToken = crypto.randomBytes(64).toString('hex');

      // Update session
      await Session.updateTokens(this.database, user.id, accessToken, refreshToken);

      // Log audit
      await this.logAudit(user.id, 'token_validated', 'auth', user.id, {
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.json({
        success: true,
        message: 'Token is valid',
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.first_name,
            lastName: user.last_name,
            role: role?.name || 'viewer',
            organizationId: user.organization_id,
            isActive: user.is_active,
            lastLoginAt: user.last_login_at,
            createdAt: user.created_at,
            updatedAt: user.updated_at
          },
          accessToken,
          refreshToken,
          expiresIn: 24 * 60 * 60 // 24 hours in seconds
        }
      });

    } catch (error) {
      console.error('Token validation error:', error);
      
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired token'
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Token validation failed'
      });
    }
  }
}

module.exports = AuthController;
