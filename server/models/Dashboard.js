/**
 * Dashboard Model
 * 
 * Handles database operations for dashboards with multi-tenant support
 * Similar to Power BI's dashboard management system
 */

const sql = require('mssql');

class Dashboard {
  constructor(data = {}) {
    this.id = data.id;
    this.name = data.name;
    this.description = data.description;
    this.layoutConfig = data.layout_config ? JSON.parse(data.layout_config) : null;
    this.widgetsConfig = data.widgets_config ? JSON.parse(data.widgets_config) : null;
    this.dataBindings = data.data_bindings ? JSON.parse(data.data_bindings) : null;
    this.themeConfig = data.theme_config ? JSON.parse(data.theme_config) : null;
    this.isPublic = data.is_public;
    this.isTemplate = data.is_template;
    this.isActive = data.is_active;
    this.organizationId = data.organization_id;
    this.createdBy = data.created_by;
    this.updatedBy = data.updated_by;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
  }

  /**
   * Create a new dashboard
   * @param {Object} pool - Database connection pool
   * @param {Object} dashboardData - Dashboard data
   * @returns {Promise<Dashboard>}
   */
  static async create(pool, dashboardData) {
    try {
      const request = pool.request();
      
      // Required fields
      request.input('name', sql.NVarChar(255), dashboardData.name);
      request.input('organizationId', sql.Int, dashboardData.organizationId);
      request.input('createdBy', sql.Int, dashboardData.createdBy);
      
      // Optional fields
      request.input('description', sql.NVarChar(sql.MAX), dashboardData.description || null);
      request.input('layoutConfig', sql.NVarChar(sql.MAX), 
        dashboardData.layoutConfig ? JSON.stringify(dashboardData.layoutConfig) : null);
      request.input('widgetsConfig', sql.NVarChar(sql.MAX), 
        dashboardData.widgetsConfig ? JSON.stringify(dashboardData.widgetsConfig) : null);
      request.input('dataBindings', sql.NVarChar(sql.MAX), 
        dashboardData.dataBindings ? JSON.stringify(dashboardData.dataBindings) : null);
      request.input('themeConfig', sql.NVarChar(sql.MAX), 
        dashboardData.themeConfig ? JSON.stringify(dashboardData.themeConfig) : null);
      request.input('isPublic', sql.Bit, dashboardData.isPublic || false);
      request.input('isTemplate', sql.Bit, dashboardData.isTemplate || false);
      request.input('isActive', sql.Bit, dashboardData.isActive !== undefined ? dashboardData.isActive : true);
      request.input('updatedBy', sql.Int, dashboardData.updatedBy || null);

      const result = await request.query(`
        INSERT INTO dashboards (
          name, description, layout_config, widgets_config, data_bindings, theme_config,
          is_public, is_template, is_active, organization_id, created_by, updated_by
        )
        OUTPUT INSERTED.*
        VALUES (
          @name, @description, @layoutConfig, @widgetsConfig, @dataBindings, @themeConfig,
          @isPublic, @isTemplate, @isActive, @organizationId, @createdBy, @updatedBy
        )
      `);

      return result.recordset.length > 0 ? new Dashboard(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error creating dashboard:', error);
      throw error;
    }
  }

  /**
   * Find dashboard by ID
   * @param {Object} pool - Database connection pool
   * @param {number} id - Dashboard ID
   * @param {number} organizationId - Organization ID for tenant isolation
   * @returns {Promise<Dashboard|null>}
   */
  static async findById(pool, id, organizationId = null) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);
      
      let whereClause = 'WHERE d.id = @id';
      if (organizationId) {
        request.input('organizationId', sql.Int, organizationId);
        whereClause += ' AND d.organization_id = @organizationId';
      }

      const result = await request.query(`
        SELECT d.*, u.username as created_by_username
        FROM dashboards d
        LEFT JOIN users u ON d.created_by = u.id
        ${whereClause}
      `);

      return result.recordset.length > 0 ? new Dashboard(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding dashboard by ID:', error);
      throw error;
    }
  }

  /**
   * Find all dashboards with pagination and filtering
   * @param {Object} pool - Database connection pool
   * @param {Object} options - Query options
   * @returns {Promise<{dashboards: Dashboard[], total: number}>}
   */
  static async findAll(pool, options = {}) {
    try {
      const { 
        page = 1, 
        limit = 10, 
        search = '', 
        organizationId = null,
        isPublic = null,
        isTemplate = null,
        isActive = null,
        createdBy = null
      } = options;
      
      const offset = (page - 1) * limit;

      const request = pool.request();
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, limit);
      request.input('search', sql.NVarChar(255), `%${search}%`);

      let whereClause = 'WHERE 1=1';
      let whereClauseWithAlias = 'WHERE 1=1';
      
      if (organizationId) {
        request.input('organizationId', sql.Int, organizationId);
        whereClause += ' AND organization_id = @organizationId';
        whereClauseWithAlias += ' AND d.organization_id = @organizationId';
      }
      
      if (isPublic !== null) {
        request.input('isPublic', sql.Bit, isPublic);
        whereClause += ' AND is_public = @isPublic';
        whereClauseWithAlias += ' AND d.is_public = @isPublic';
      }
      
      if (isTemplate !== null) {
        request.input('isTemplate', sql.Bit, isTemplate);
        whereClause += ' AND is_template = @isTemplate';
        whereClauseWithAlias += ' AND d.is_template = @isTemplate';
      }
      
      if (isActive !== null) {
        request.input('isActive', sql.Bit, isActive);
        whereClause += ' AND is_active = @isActive';
        whereClauseWithAlias += ' AND d.is_active = @isActive';
      }
      
      if (createdBy) {
        request.input('createdBy', sql.Int, createdBy);
        whereClause += ' AND created_by = @createdBy';
        whereClauseWithAlias += ' AND d.created_by = @createdBy';
      }
      
      // Add search conditions
      whereClause += ' AND (name LIKE @search OR description LIKE @search)';
      whereClauseWithAlias += ' AND (d.name LIKE @search OR d.description LIKE @search)';

      // Get total count
      const countRequest = pool.request();
      countRequest.input('search', sql.NVarChar(255), `%${search}%`);
      if (organizationId) countRequest.input('organizationId', sql.Int, organizationId);
      if (isPublic !== null) countRequest.input('isPublic', sql.Bit, isPublic);
      if (isTemplate !== null) countRequest.input('isTemplate', sql.Bit, isTemplate);
      if (isActive !== null) countRequest.input('isActive', sql.Bit, isActive);
      if (createdBy) countRequest.input('createdBy', sql.Int, createdBy);

      const countResult = await countRequest.query(`
        SELECT COUNT(*) as total FROM dashboards
        ${whereClause}
      `);

      // Get dashboards with creator info
      const result = await request.query(`
        SELECT 
          d.*,
          u.username as created_by_username,
          u.first_name as created_by_first_name,
          u.last_name as created_by_last_name
        FROM dashboards d
        LEFT JOIN users u ON d.created_by = u.id
        ${whereClauseWithAlias}
        ORDER BY d.updated_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

      const dashboards = result.recordset.map(row => new Dashboard(row));

      return {
        dashboards,
        total: countResult.recordset[0].total
      };
    } catch (error) {
      console.error('Error finding dashboards:', error);
      throw error;
    }
  }

  /**
   * Update dashboard
   * @param {Object} pool - Database connection pool
   * @param {number} id - Dashboard ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<Dashboard|null>}
   */
  static async update(pool, id, updateData) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const updateFields = [];
      
      // Field mapping from frontend camelCase to database snake_case
      const fieldMapping = {
        'name': 'name',
        'description': 'description',
        'layoutConfig': 'layout_config',
        'widgetsConfig': 'widgets_config',
        'dataBindings': 'data_bindings',
        'themeConfig': 'theme_config',
        'isPublic': 'is_public',
        'isTemplate': 'is_template',
        'isActive': 'is_active',
        'organizationId': 'organization_id'
      };
      
      for (const [key, value] of Object.entries(updateData)) {
        if (fieldMapping[key] && value !== undefined) {
          const dbColumnName = fieldMapping[key];
          const paramName = key.charAt(0).toLowerCase() + key.slice(1);
          
          // Handle different data types
          if (key === 'layoutConfig' || key === 'widgetsConfig' || 
              key === 'dataBindings' || key === 'themeConfig') {
            // JSON fields
            request.input(paramName, sql.NVarChar(sql.MAX), JSON.stringify(value));
          } else if (key === 'isPublic' || key === 'isTemplate' || key === 'isActive') {
            // Boolean fields
            request.input(paramName, sql.Bit, value);
          } else if (key === 'organizationId') {
            // Integer fields
            request.input(paramName, sql.Int, value);
          } else {
            // String fields
            request.input(paramName, sql.NVarChar(sql.MAX), value);
          }
          
          updateFields.push(`${dbColumnName} = @${paramName}`);
        }
      }
      
      if (updateFields.length === 0) {
        throw new Error('No valid fields to update');
      }

      updateFields.push('updated_at = GETDATE()');
      
      // Add updatedBy if provided
      if (updateData.updatedBy) {
        request.input('updatedBy', sql.Int, updateData.updatedBy);
        updateFields.push('updated_by = @updatedBy');
      }

      const result = await request.query(`
        UPDATE dashboards 
        SET ${updateFields.join(', ')}
        OUTPUT INSERTED.*
        WHERE id = @id
      `);

      return result.recordset.length > 0 ? new Dashboard(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error updating dashboard:', error);
      throw error;
    }
  }

  /* update dashboard active status */
  static async updateActiveStatus(pool, id, isActive) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);
      request.input('isActive', sql.Bit, isActive);

      const result = await request.query(`
        UPDATE dashboards 
        SET is_active = @isActive
        WHERE id = @id
      `);

      return result.rowsAffected[0] > 0;
    }
    catch (error) {
      console.error('Error updating dashboard active status:', error);
      throw error;
    }
  }

  /**
   * Delete dashboard (soft delete)
   * @param {Object} pool - Database connection pool
   * @param {number} id - Dashboard ID
   * @returns {Promise<boolean>}
   */
  static async delete(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        UPDATE dashboards 
        SET is_active = 0, updated_at = GETDATE()
        WHERE id = @id
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error deleting dashboard:', error);
      throw error;
    }
  }

  /**
   * Hard delete dashboard (permanently remove)
   * @param {Object} pool - Database connection pool
   * @param {number} id - Dashboard ID
   * @returns {Promise<boolean>}
   */
  static async hardDelete(pool, id) {
    try {
      const request = pool.request();
      request.input('id', sql.Int, id);

      const result = await request.query(`
        DELETE FROM dashboards 
        WHERE id = @id
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error hard deleting dashboard:', error);
      throw error;
    }
  }

  /**
   * Create dashboard version
   * @param {Object} pool - Database connection pool
   * @param {Object} versionData - Version data
   * @returns {Promise<Object>}
   */
  static async createVersion(pool, versionData) {
    try {
      const request = pool.request();
      
      request.input('dashboardId', sql.Int, versionData.dashboardId);
      request.input('versionNumber', sql.Int, versionData.versionNumber);
      request.input('layoutConfig', sql.NVarChar(sql.MAX), 
        versionData.layoutConfig ? JSON.stringify(versionData.layoutConfig) : null);
      request.input('widgetsConfig', sql.NVarChar(sql.MAX), 
        versionData.widgetsConfig ? JSON.stringify(versionData.widgetsConfig) : null);
      request.input('dataBindings', sql.NVarChar(sql.MAX), 
        versionData.dataBindings ? JSON.stringify(versionData.dataBindings) : null);
      request.input('themeConfig', sql.NVarChar(sql.MAX), 
        versionData.themeConfig ? JSON.stringify(versionData.themeConfig) : null);
      request.input('changeDescription', sql.NVarChar(500), versionData.changeDescription || null);
      request.input('createdBy', sql.Int, versionData.createdBy);

      const result = await request.query(`
        INSERT INTO dashboard_versions (
          dashboard_id, version_number, layout_config, widgets_config, 
          data_bindings, theme_config, change_description, created_by
        )
        OUTPUT INSERTED.*
        VALUES (
          @dashboardId, @versionNumber, @layoutConfig, @widgetsConfig,
          @dataBindings, @themeConfig, @changeDescription, @createdBy
        )
      `);

      return result.recordset.length > 0 ? result.recordset[0] : null;
    } catch (error) {
      console.error('Error creating dashboard version:', error);
      throw error;
    }
  }

  /**
   * Get dashboard versions
   * @param {Object} pool - Database connection pool
   * @param {number} dashboardId - Dashboard ID
   * @returns {Promise<Array>}
   */
  static async getVersions(pool, dashboardId) {
    try {
      const request = pool.request();
      request.input('dashboardId', sql.Int, dashboardId);

      const result = await request.query(`
        SELECT 
          dv.*,
          u.username as created_by_username
        FROM dashboard_versions dv
        LEFT JOIN users u ON dv.created_by = u.id
        WHERE dv.dashboard_id = @dashboardId
        ORDER BY dv.version_number DESC
      `);

      return result.recordset;
    } catch (error) {
      console.error('Error getting dashboard versions:', error);
      throw error;
    }
  }

  /**
   * Restore dashboard from version
   * @param {Object} pool - Database connection pool
   * @param {number} dashboardId - Dashboard ID
   * @param {number} versionNumber - Version number to restore
   * @param {number} restoredBy - User ID who restored
   * @returns {Promise<Dashboard|null>}
   */
  static async restoreFromVersion(pool, dashboardId, versionNumber, restoredBy) {
    try {
      const request = pool.request();
      request.input('dashboardId', sql.Int, dashboardId);
      request.input('versionNumber', sql.Int, versionNumber);
      request.input('restoredBy', sql.Int, restoredBy);

      // Get version data
      const versionResult = await request.query(`
        SELECT * FROM dashboard_versions 
        WHERE dashboard_id = @dashboardId AND version_number = @versionNumber
      `);

      if (versionResult.recordset.length === 0) {
        throw new Error('Version not found');
      }

      const version = versionResult.recordset[0];

      // Update dashboard with version data
      const updateResult = await request.query(`
        UPDATE dashboards 
        SET 
          layout_config = @layoutConfig,
          widgets_config = @widgetsConfig,
          data_bindings = @dataBindings,
          theme_config = @themeConfig,
          updated_at = GETDATE(),
          updated_by = @restoredBy
        OUTPUT INSERTED.*
        WHERE id = @dashboardId
      `);

      return updateResult.recordset.length > 0 ? new Dashboard(updateResult.recordset[0]) : null;
    } catch (error) {
      console.error('Error restoring dashboard from version:', error);
      throw error;
    }
  }
}

module.exports = Dashboard;
