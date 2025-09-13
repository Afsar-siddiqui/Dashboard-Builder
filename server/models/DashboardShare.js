/**
 * Dashboard Share Model
 * 
 * Handles dashboard sharing operations with multi-tenant support
 * Supports sharing with specific users or entire organizations
 */

const sql = require('mssql');

class DashboardShare {
  constructor(data = {}) {
    this.id = data.id;
    this.dashboardId = data.dashboard_id;
    this.sharedWithUserId = data.shared_with_user_id;
    this.sharedWithOrganizationId = data.shared_with_organization_id;
    this.permissionType = data.permission_type;
    this.sharedBy = data.shared_by;
    this.sharedAt = data.shared_at;
    this.expiresAt = data.expires_at;
    this.isActive = data.is_active;
  }

  /**
   * Create a new dashboard share
   * @param {Object} pool - Database connection pool
   * @param {Object} shareData - Share data
   * @returns {Promise<DashboardShare>}
   */
  static async create(pool, shareData) {
    try {
      const request = pool.request();
      
      // Required fields
      request.input('dashboardId', sql.Int, shareData.dashboardId);
      request.input('permissionType', sql.NVarChar(50), shareData.permissionType);
      request.input('sharedBy', sql.Int, shareData.sharedBy);
      
      // Optional fields - either user or organization must be specified
      request.input('sharedWithUserId', sql.Int, shareData.sharedWithUserId || null);
      request.input('sharedWithRoleId', sql.Int, shareData.sharedWithRoleId || null);
      request.input('sharedWithOrganizationId', sql.Int, shareData.sharedWithOrganizationId || null);
      request.input('expiresAt', sql.DateTime2, shareData.expiresAt || null);
      request.input('isActive', sql.Bit, shareData.isActive !== undefined ? shareData.isActive : true);

      const result = await request.query(`
        INSERT INTO dashboard_shares (
          dashboard_id, shared_with_user_id, shared_with_role_id, shared_with_organization_id,
          permission_type, shared_by, expires_at, is_active
        )
        OUTPUT INSERTED.*
        VALUES (
          @dashboardId, @sharedWithUserId, @sharedWithRoleId, @sharedWithOrganizationId,
          @permissionType, @sharedBy, @expiresAt, @isActive
        )
      `);

      return result.recordset.length > 0 ? new DashboardShare(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error creating dashboard share:', error);
      throw error;
    }
  }

  /**
   * Get shares for a dashboard
   * @param {Object} pool - Database connection pool
   * @param {number} dashboardId - Dashboard ID
   * @returns {Promise<Array>}
   */
  static async getByDashboardId(pool, dashboardId) {
    try {
      const request = pool.request();
      request.input('dashboardId', sql.Int, dashboardId);

      const result = await request.query(`
        SELECT 
          ds.*,
          u.username as shared_with_username,
          u.first_name as shared_with_first_name,
          u.last_name as shared_with_last_name,
          o.name as shared_with_organization_name,
          shared_by_user.username as shared_by_username
        FROM dashboard_shares ds
        LEFT JOIN users u ON ds.shared_with_user_id = u.id
        LEFT JOIN organizations o ON ds.shared_with_organization_id = o.id
        LEFT JOIN users shared_by_user ON ds.shared_by = shared_by_user.id
        WHERE ds.dashboard_id = @dashboardId AND ds.is_active = 1
        ORDER BY ds.shared_at DESC
      `);

      return result.recordset.map(row => new DashboardShare(row));
    } catch (error) {
      console.error('Error getting dashboard shares:', error);
      throw error;
    }
  }

  /**
   * Get shares for a user (what dashboards are shared with them)
   * @param {Object} pool - Database connection pool
   * @param {number} userId - User ID
   * @param {number} organizationId - User's organization ID
   * @returns {Promise<Array>}
   */
  static async getByUserId(pool, userId, organizationId) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, userId);
      request.input('organizationId', sql.Int, organizationId);

      const result = await request.query(`
        SELECT 
          ds.*,
          d.name as dashboard_name,
          d.description as dashboard_description,
          d.is_public,
          d.created_at as dashboard_created_at,
          shared_by_user.username as shared_by_username,
          shared_by_user.first_name as shared_by_first_name,
          shared_by_user.last_name as shared_by_last_name
        FROM dashboard_shares ds
        INNER JOIN dashboards d ON ds.dashboard_id = d.id
        LEFT JOIN users shared_by_user ON ds.shared_by = shared_by_user.id
        WHERE ds.is_active = 1 
        AND d.is_active = 1
        AND (
          ds.shared_with_user_id = @userId 
          OR ds.shared_with_organization_id = @organizationId
        )
        AND (ds.expires_at IS NULL OR ds.expires_at > GETDATE())
        ORDER BY ds.shared_at DESC
      `);

      return result.recordset.map(row => new DashboardShare(row));
    } catch (error) {
      console.error('Error getting user dashboard shares:', error);
      throw error;
    }
  }

  /**
   * Update share permissions
   * @param {Object} pool - Database connection pool
   * @param {number} shareId - Share ID
   * @param {Object} updateData - Update data
   * @returns {Promise<DashboardShare|null>}
   */
  static async update(pool, shareId, updateData) {
    try {
      const request = pool.request();
      request.input('shareId', sql.Int, shareId);

      const updateFields = [];
      
      if (updateData.permissionType !== undefined) {
        request.input('permissionType', sql.NVarChar(50), updateData.permissionType);
        updateFields.push('permission_type = @permissionType');
      }
      
      if (updateData.expiresAt !== undefined) {
        request.input('expiresAt', sql.DateTime2, updateData.expiresAt);
        updateFields.push('expires_at = @expiresAt');
      }
      
      if (updateData.isActive !== undefined) {
        request.input('isActive', sql.Bit, updateData.isActive);
        updateFields.push('is_active = @isActive');
      }
      
      if (updateFields.length === 0) {
        throw new Error('No valid fields to update');
      }

      const result = await request.query(`
        UPDATE dashboard_shares 
        SET ${updateFields.join(', ')}
        OUTPUT INSERTED.*
        WHERE id = @shareId
      `);

      return result.recordset.length > 0 ? new DashboardShare(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error updating dashboard share:', error);
      throw error;
    }
  }

  /**
   * Delete share (soft delete)
   * @param {Object} pool - Database connection pool
   * @param {number} shareId - Share ID
   * @returns {Promise<boolean>}
   */
  static async delete(pool, shareId) {
    try {
      const request = pool.request();
      request.input('shareId', sql.Int, shareId);

      const result = await request.query(`
        UPDATE dashboard_shares 
        SET is_active = 0
        WHERE id = @shareId
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error deleting dashboard share:', error);
      throw error;
    }
  }

  /**
   * Check if user has access to dashboard
   * @param {Object} pool - Database connection pool
   * @param {number} dashboardId - Dashboard ID
   * @param {number} userId - User ID
   * @param {number} organizationId - User's organization ID
   * @returns {Promise<{hasAccess: boolean, permissionType?: string}>}
   */
  static async checkUserAccess(pool, dashboardId, userId, organizationId) {
    try {
      const request = pool.request();
      request.input('dashboardId', sql.Int, dashboardId);
      request.input('userId', sql.Int, userId);
      request.input('organizationId', sql.Int, organizationId);

      // First check if user is the owner
      const ownerResult = await request.query(`
        SELECT id FROM dashboards 
        WHERE id = @dashboardId AND created_by = @userId AND is_active = 1
      `);

      if (ownerResult.recordset.length > 0) {
        return { hasAccess: true, permissionType: 'owner' };
      }

      // Check if dashboard is public
      const publicResult = await request.query(`
        SELECT id FROM dashboards 
        WHERE id = @dashboardId AND is_public = 1 AND is_active = 1
      `);

      if (publicResult.recordset.length > 0) {
        return { hasAccess: true, permissionType: 'read' };
      }

      // Check if user has explicit share access
      const shareResult = await request.query(`
        SELECT permission_type FROM dashboard_shares 
        WHERE dashboard_id = @dashboardId 
        AND is_active = 1
        AND (expires_at IS NULL OR expires_at > GETDATE())
        AND (
          shared_with_user_id = @userId 
          OR shared_with_organization_id = @organizationId
        )
      `);

      if (shareResult.recordset.length > 0) {
        return { 
          hasAccess: true, 
          permissionType: shareResult.recordset[0].permission_type 
        };
      }

      return { hasAccess: false };
    } catch (error) {
      console.error('Error checking user access:', error);
      throw error;
    }
  }

  /**
   * Get dashboard access summary
   * @param {Object} pool - Database connection pool
   * @param {number} dashboardId - Dashboard ID
   * @returns {Promise<Object>}
   */
  static async getAccessSummary(pool, dashboardId) {
    try {
      const request = pool.request();
      request.input('dashboardId', sql.Int, dashboardId);

      const result = await request.query(`
        SELECT 
          d.is_public,
          d.created_by,
          COUNT(ds.id) as share_count,
          COUNT(CASE WHEN ds.permission_type = 'read' THEN 1 END) as read_shares,
          COUNT(CASE WHEN ds.permission_type = 'write' THEN 1 END) as write_shares,
          COUNT(CASE WHEN ds.permission_type = 'admin' THEN 1 END) as admin_shares
        FROM dashboards d
        LEFT JOIN dashboard_shares ds ON d.id = ds.dashboard_id AND ds.is_active = 1
        WHERE d.id = @dashboardId
        GROUP BY d.is_public, d.created_by
      `);

      return result.recordset.length > 0 ? result.recordset[0] : null;
    } catch (error) {
      console.error('Error getting dashboard access summary:', error);
      throw error;
    }
  }
}

module.exports = DashboardShare;
