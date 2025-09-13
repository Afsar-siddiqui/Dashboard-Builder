/**
 * Role Model
 * 
 * Represents a role in the dashboard builder system
 */

const sql = require('mssql');

class Role {
  constructor(data = {}) {
    this.id = data.id;
    this.name = data.name;
    this.displayName = data.display_name;
    this.description = data.description;
    this.isSystemRole = data.is_system_role;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
    this.createdBy = data.created_by;
    this.updatedBy = data.updated_by;
  }

  /**
   * Create a new role
   * @param {Object} pool - Database connection pool
   * @param {Object} roleData - Role data
   * @returns {Promise<Role>}
   */
  static async create(pool, roleData) {
    try {
      const request = pool.request();
      
      request.input('name', sql.NVarChar(100), roleData.name);
      request.input('displayName', sql.NVarChar(200), roleData.displayName);
      request.input('description', sql.NVarChar(500), roleData.description);
      request.input('isSystemRole', sql.Bit, roleData.isSystemRole || false);
      request.input('createdBy', sql.Int, roleData.createdBy);

      const result = await request.query(`
        INSERT INTO roles (name, display_name, description, is_system_role, created_by)
        OUTPUT INSERTED.*
        VALUES (@name, @displayName, @description, @isSystemRole, @createdBy)
      `);

      return new Role(result.recordset[0]);
    } catch (error) {
      console.error('Error creating role:', error);
      throw error;
    }
  }

  /**
   * Find role by ID
   * @param {Object} pool - Database connection pool
   * @param {number} id - Role ID
   * @returns {Promise<Role|null>}
   */
  static async findById(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        SELECT * FROM roles WHERE id = @id
      `);

      return result.recordset.length > 0 ? new Role(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding role by ID:', error);
      throw error;
    }
  }

  /**
   * Find user role by user ID
   * @param {Object} pool - Database connection pool
   * @param {number} id - user ID
   * @returns {Promise<Role|null>}
   */
  static async findRoleIdByUserId(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        SELECT * FROM user_roles WHERE user_id = @id
      `);
      return result.recordset.length > 0 ? new Role(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding user role by user ID from user_roles table:', error);
      throw error;
    }
  }

  /**
   * Find role by name
   * @param {Object} pool - Database connection pool
   * @param {string} name - Role name
   * @returns {Promise<Role|null>}
   */
  static async findByName(pool, name) {
    try {
      const request = pool.request();
      request.input('name', sql.NVarChar(100), name);

      const result = await request.query(`
        SELECT * FROM roles WHERE name = @name
      `);

      return result.recordset.length > 0 ? new Role(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding role by name:', error);
      throw error;
    }
  }

  /**
   * Get all roles
   * @param {Object} pool - Database connection pool
   * @param {Object} options - Query options
   * @returns {Promise<{roles: Role[], total: number}>}
   */
  static async findAll(pool, options = {}) {
    try {
      const { page = 1, limit = 10, search = '', includeSystem = true } = options;
      const offset = (page - 1) * limit;

      const request = pool.request();
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, limit);
      request.input('search', sql.NVarChar(255), `%${search}%`);

      let whereClause = 'WHERE 1=1';
      if (!includeSystem) {
        whereClause += ' AND is_system_role = 0';
      }

      // Get total count
      const countRequest = pool.request();
      countRequest.input('search', sql.NVarChar(255), `%${search}%`);
      if (!includeSystem) {
        countRequest.input('includeSystem', sql.Bit, includeSystem);
      }

      const countResult = await countRequest.query(`
        SELECT COUNT(*) as total FROM roles 
        ${whereClause}
        AND (name LIKE @search OR display_name LIKE @search OR description LIKE @search)
      `);

      // Get roles
      const result = await request.query(`
        SELECT * FROM roles 
        ${whereClause}
        AND (name LIKE @search OR display_name LIKE @search OR description LIKE @search)
        ORDER BY is_system_role DESC, created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

      const roles = result.recordset.map(row => new Role(row));

      return {
        roles,
        total: countResult.recordset[0].total
      };
    } catch (error) {
      console.error('Error finding roles:', error);
      throw error;
    }
  }

  /**
   * Update role
   * @param {Object} pool - Database connection pool
   * @param {number} id - Role ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<Role|null>}
   */
  static async update(pool, id, updateData) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const updateFields = [];
      const allowedFields = ['displayName', 'description'];

      for (const [key, value] of Object.entries(updateData)) {
        if (allowedFields.includes(key) && value !== undefined) {
          const paramName = key.charAt(0).toLowerCase() + key.slice(1);
          request.input(paramName, sql.NVarChar, value);
          updateFields.push(`${key.toLowerCase()} = @${paramName}`);
        }
      }

      if (updateFields.length === 0) {
        throw new Error('No valid fields to update');
      }

      updateFields.push('updated_at = GETDATE()');
      request.input('updatedBy', sql.Int, updateData.updatedBy);

      const result = await request.query(`
        UPDATE roles 
        SET ${updateFields.join(', ')}, updated_by = @updatedBy
        OUTPUT INSERTED.*
        WHERE id = @id AND is_system_role = 0
      `);

      return result.recordset.length > 0 ? new Role(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error updating role:', error);
      throw error;
    }
  }

  /**
   * Delete role (only non-system roles)
   * @param {Object} pool - Database connection pool
   * @param {number} id - Role ID
   * @returns {Promise<boolean>}
   */
  static async delete(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        DELETE FROM roles 
        WHERE id = @id AND is_system_role = 0
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error deleting role:', error);
      throw error;
    }
  }

  /**
   * Get role permissions
   * @param {Object} pool - Database connection pool
   * @returns {Promise<Array>}
   */
  async getPermissions(pool) {
    try {
      const request = pool.request();
      request.input('roleId', sql.Int, this.id);

      const result = await request.query(`
        SELECT p.*, rp.created_at as assigned_at
        FROM permissions p
        INNER JOIN role_permissions rp ON p.id = rp.permission_id
        WHERE rp.role_id = @roleId
        ORDER BY p.resource_type, p.action
      `);

      return result.recordset;
    } catch (error) {
      console.error('Error getting role permissions:', error);
      throw error;
    }
  }

  /**
   * Add permission to role
   * @param {Object} pool - Database connection pool
   * @param {number} permissionId - Permission ID
   * @param {number} assignedBy - User ID who assigned the permission
   * @returns {Promise<boolean>}
   */
  async addPermission(pool, permissionId, assignedBy) {
    try {
      const request = pool.request();
      request.input('roleId', sql.Int, this.id);
      request.input('permissionId', sql.Int, permissionId);
      request.input('assignedBy', sql.Int, assignedBy);

      const result = await request.query(`
        INSERT INTO role_permissions (role_id, permission_id, created_by)
        VALUES (@roleId, @permissionId, @assignedBy)
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error adding permission to role:', error);
      throw error;
    }
  }

  /**
   * Remove permission from role
   * @param {Object} pool - Database connection pool
   * @param {number} permissionId - Permission ID
   * @returns {Promise<boolean>}
   */
  async removePermission(pool, permissionId) {
    try {
      const request = pool.request();
      request.input('roleId', sql.Int, this.id);
      request.input('permissionId', sql.Int, permissionId);

      const result = await request.query(`
        DELETE FROM role_permissions 
        WHERE role_id = @roleId AND permission_id = @permissionId
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error removing permission from role:', error);
      throw error;
    }
  }

  /**
   * Get users with this role
   * @param {Object} pool - Database connection pool
   * @returns {Promise<Array>}
   */
  async getUsers(pool) {
    try {
      const request = pool.request();
      request.input('roleId', sql.Int, this.id);

      const result = await request.query(`
        SELECT u.*, ur.assigned_at, ur.expires_at, ur.is_active as role_active
        FROM users u
        INNER JOIN user_roles ur ON u.id = ur.user_id
        WHERE ur.role_id = @roleId AND ur.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
        ORDER BY ur.assigned_at DESC
      `);

      return result.recordset;
    } catch (error) {
      console.error('Error getting role users:', error);
      throw error;
    }
  }

  /**
   * Find role by user ID
   * @param {Object} pool - Database connection pool
   * @param {number} userId - User ID
   * @returns {Promise<Role|null>}
   */
  static async findByUserId(pool, userId) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, userId);

      const result = await request.query(`
        SELECT r.*
        FROM roles r
        INNER JOIN user_roles ur ON r.id = ur.role_id
        WHERE ur.user_id = @userId 
        AND ur.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
        ORDER BY ur.assigned_at DESC
      `);

      return result.recordset.length > 0 ? new Role(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding role by user ID:', error);
      throw error;
    }
  }

  /**
   * Convert to JSON
   * @returns {Object}
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      displayName: this.displayName,
      description: this.description,
      isSystemRole: this.isSystemRole,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = Role;
