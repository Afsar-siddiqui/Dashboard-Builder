/**
 * User Model
 * 
 * Represents a user in the dashboard builder system with role-based access control
 */

const sql = require('mssql');

class User {
  constructor(data = {}) {
    this.id = data.id;
    this.email = data.email;
    this.username = data.username;
    this.passwordHash = data.password_hash;
    this.firstName = data.first_name;
    this.lastName = data.last_name;
    this.displayName = data.display_name;
    this.avatarUrl = data.avatar_url;
    this.isActive = data.is_active;
    this.isVerified = data.is_verified;
    this.emailVerifiedAt = data.email_verified_at;
    this.lastLoginAt = data.last_login_at;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
    this.createdBy = data.created_by;
    this.updatedBy = data.updated_by;

    //role info
    this.roleName = data.role_name;
    this.roleDescription = data.role_description;
    this.roleIsActive = data.role_is_active;
  }

  /**
   * Create a new user
   * @param {Object} pool - Database connection pool
   * @param {Object} userData - User data
   * @returns {Promise<User>}
   */
  static async create(pool, userData) {
    try {
      const request = pool.request();
      
      request.input('email', sql.NVarChar(255), userData.email);
      request.input('username', sql.NVarChar(100), userData.username);
      request.input('passwordHash', sql.NVarChar(255), userData.passwordHash);
      request.input('firstName', sql.NVarChar(100), userData.firstName);
      request.input('lastName', sql.NVarChar(100), userData.lastName);
      request.input('displayName', sql.NVarChar(200), userData.displayName);
      request.input('avatarUrl', sql.NVarChar(500), userData.avatarUrl);
      request.input('isActive', sql.Bit, userData.isActive !== undefined ? userData.isActive : true);
      request.input('isVerified', sql.Bit, userData.isVerified !== undefined ? userData.isVerified : false);
      request.input('createdBy', sql.Int, userData.createdBy);

      const result = await request.query(`
        INSERT INTO users (email, username, password_hash, first_name, last_name, display_name, avatar_url, is_active, is_verified, created_by)
        OUTPUT INSERTED.*
        VALUES (@email, @username, @passwordHash, @firstName, @lastName, @displayName, @avatarUrl, @isActive, @isVerified, @createdBy)
      `);

      return new User(result.recordset[0]);
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  /**
   * Find user by ID
   * @param {Object} pool - Database connection pool
   * @param {number} id - User ID
   * @returns {Promise<User|null>}
   */
  static async findById(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        SELECT * FROM users WHERE id = @id
      `);

      return result.recordset.length > 0 ? new User(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding user by ID:', error);
      throw error;
    }
  }

  /**
   * Find user by email
   * @param {Object} pool - Database connection pool
   * @param {string} email - User email
   * @returns {Promise<User|null>}
   */
  static async findByEmail(pool, email) {
    try {
      const request = pool.request();
      request.input('email', sql.NVarChar(255), email);

      const result = await request.query(`
        SELECT * FROM users WHERE email = @email
      `);

      return result.recordset.length > 0 ? new User(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding user by email:', error);
      throw error;
    }
  }

  /**
   * Find user by username
   * @param {Object} pool - Database connection pool
   * @param {string} username - Username
   * @returns {Promise<User|null>}
   */
  static async findByUsername(pool, username) {
    try {
      const request = pool.request();
      request.input('username', sql.NVarChar(100), username);

      const result = await request.query(`
        SELECT * FROM users WHERE username = @username
      `);

      return result.recordset.length > 0 ? new User(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding user by username:', error);
      throw error;
    }
  }

  /**
   * Get all users with pagination
   * @param {Object} pool - Database connection pool
   * @param {Object} options - Query options
   * @returns {Promise<{users: User[], total: number}>}
   */
  static async findAll(pool, options = {}) {
    try {
      const { page = 1, limit = 10, search = '', isActive = null } = options;
      const offset = (page - 1) * limit;

      const request = pool.request();
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, limit);
      request.input('search', sql.NVarChar(255), `%${search}%`);

      let whereClause = 'WHERE 1=1';
      let whereClauseWithAlias = 'WHERE 1=1';
      if (isActive !== null) {
        request.input('isActive', sql.Bit, isActive);
        whereClause += ' AND is_active = @isActive';
        whereClauseWithAlias += ' AND u.is_active = @isActive';
      }
      
      // Add search conditions to both where clauses
      whereClause += ' AND (email LIKE @search OR username LIKE @search OR first_name LIKE @search OR last_name LIKE @search)';
      whereClauseWithAlias += ' AND (u.email LIKE @search OR u.username LIKE @search OR u.first_name LIKE @search OR u.last_name LIKE @search)';

      // Get total count
      const countRequest = pool.request();
      countRequest.input('search', sql.NVarChar(255), `%${search}%`);
      if (isActive !== null) {
        countRequest.input('isActive', sql.Bit, isActive);
      }

      const countResult = await countRequest.query(`
        SELECT COUNT(*) as total FROM users u
        ${whereClauseWithAlias}
      `);

      // Get users with their roles
      const result = await request.query(`
        SELECT 
          u.*,
          r.name as role_name,
          r.description as role_description,
          ur.is_active as role_is_active
        FROM users u
        LEFT JOIN user_roles ur ON u.id = ur.user_id
        LEFT JOIN roles r ON ur.role_id = r.id
        ${whereClauseWithAlias}
        ORDER BY u.created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

      const users = result.recordset.map(row => new User(row));

      return {
        users,
        total: countResult.recordset[0].total
      };
    } catch (error) {
      console.error('Error finding users:', error);
      throw error;
    }
  }

  /**
   * Update user
   * @param {Object} pool - Database connection pool
   * @param {number} id - User ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<User|null>}
   */
  static async update(pool, id, updateData) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const updateFields = [];
      
      // Field mapping from frontend camelCase to database snake_case
      const fieldMapping = {
        'email': 'email',
        'username': 'username',
        'firstName': 'first_name',
        'lastName': 'last_name',
        'displayName': 'display_name',
        'avatarUrl': 'avatar_url',
        'isActive': 'is_active',
        'isVerified': 'is_verified',
        'emailVerifiedAt': 'email_verified_at',
        'lastLoginAt': 'last_login_at',
        'roleName': 'role_name',
        'organizationId': 'organization_id'
      };
      
      for (const [key, value] of Object.entries(updateData)) {
        if (fieldMapping[key] && value !== undefined) {
          const dbColumnName = fieldMapping[key];
          const paramName = key.charAt(0).toLowerCase() + key.slice(1);
          
          // Handle different data types
          if (key === 'lastLoginAt' || key === 'emailVerifiedAt') {
            // Date fields
            request.input(paramName, sql.DateTime2, value);
          } else if (key === 'isActive' || key === 'isVerified') {
            // Boolean fields
            request.input(paramName, sql.Bit, value);
          } else if (key === 'organizationId') {
            // Integer fields
            request.input(paramName, sql.Int, value);
          } else {
            // String fields
            request.input(paramName, sql.NVarChar, value);
          }
          
          updateFields.push(`${dbColumnName} = @${paramName}`);
        }
      }
      
      if (updateFields.length === 0) {
        throw new Error('No valid fields to update');
      }

      updateFields.push('updated_at = GETDATE()');
      
      // Add updatedBy if provided, otherwise use the current user ID or null
      if (updateData.updatedBy) {
        request.input('updatedBy', sql.Int, updateData.updatedBy);
        updateFields.push('updated_by = @updatedBy');
      }

      const result = await request.query(`
        UPDATE users 
        SET ${updateFields.join(', ')}
        OUTPUT INSERTED.*
        WHERE id = @id
      `);

      return result.recordset.length > 0 ? new User(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  }

  /**
   * Delete user (soft delete by setting is_active to false)
   * @param {Object} pool - Database connection pool
   * @param {number} id - User ID
   * @returns {Promise<boolean>}
   */
  static async delete(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        UPDATE users 
        SET is_active = 0, updated_at = GETDATE()
        WHERE id = @id
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  }

  /**
   * Get user roles
   * @param {Object} pool - Database connection pool
   * @returns {Promise<Array>}
   */
  async getRoles(pool) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, this.id);

      const result = await request.query(`
        SELECT r.*, ur.assigned_at, ur.expires_at, ur.is_active as role_active
        FROM roles r
        INNER JOIN user_roles ur ON r.id = ur.role_id
        WHERE ur.user_id = @userId AND ur.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
      `);

      return result.recordset;
    } catch (error) {
      console.error('Error getting user roles:', error);
      throw error;
    }
  }

  /**
   * Get user permissions
   * @param {Object} pool - Database connection pool
   * @returns {Promise<Array>}
   */
  async getPermissions(pool) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, this.id);

      const result = await request.query(`
        SELECT DISTINCT p.*
        FROM permissions p
        INNER JOIN role_permissions rp ON p.id = rp.permission_id
        INNER JOIN user_roles ur ON rp.role_id = ur.role_id
        WHERE ur.user_id = @userId 
        AND ur.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
      `);

      return result.recordset;
    } catch (error) {
      console.error('Error getting user permissions:', error);
      throw error;
    }
  }

  /**
   * Check if user has specific permission
   * @param {Object} pool - Database connection pool
   * @param {string} permissionName - Permission name
   * @returns {Promise<boolean>}
   */
  async hasPermission(pool, permissionName) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, this.id);
      request.input('permissionName', sql.NVarChar(100), permissionName);

      const result = await request.query(`
        SELECT COUNT(*) as count
        FROM permissions p
        INNER JOIN role_permissions rp ON p.id = rp.permission_id
        INNER JOIN user_roles ur ON rp.role_id = ur.role_id
        WHERE ur.user_id = @userId 
        AND p.name = @permissionName
        AND ur.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
      `);

      return result.recordset[0].count > 0;
    } catch (error) {
      console.error('Error checking user permission:', error);
      throw error;
    }
  }

  /**
   * Check if user has specific role
   * @param {Object} pool - Database connection pool
   * @param {string} roleName - Role name
   * @returns {Promise<boolean>}
   */
  async hasRole(pool, roleName) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, this.id);
      request.input('roleName', sql.NVarChar(100), roleName);

      const result = await request.query(`
        SELECT COUNT(*) as count
        FROM roles r
        INNER JOIN user_roles ur ON r.id = ur.role_id
        WHERE ur.user_id = @userId 
        AND r.name = @roleName
        AND ur.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
      `);

      return result.recordset[0].count > 0;
    } catch (error) {
      console.error('Error checking user role:', error);
      throw error;
    }
  }

  /**
   * Convert to JSON (exclude sensitive data)
   * @returns {Object}
   */
  toJSON() {
    return {
      id: this.id,
      email: this.email,
      username: this.username,
      firstName: this.firstName,
      lastName: this.lastName,
      displayName: this.displayName,
      avatarUrl: this.avatarUrl,
      isActive: this.isActive,
      isVerified: this.isVerified,
      emailVerifiedAt: this.emailVerifiedAt,
      lastLoginAt: this.lastLoginAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = User;
