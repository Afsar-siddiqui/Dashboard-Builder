/**
 * Dashboard Controller
 * 
 * Handles dashboard-related business logic and API endpoints
 * Similar to Power BI's dashboard management system
 */

const Dashboard = require('../models/Dashboard');
const DashboardShare = require('../models/DashboardShare');

class DashboardController {
  constructor() {
    this.databasePool = null;
  }

  /**
   * Set database pool
   * @param {Object} pool - Database connection pool
   */
  setDatabasePool(pool) {
    this.databasePool = pool;
  }

  /**
   * Create a new dashboard
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async createDashboard(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const {
        name,
        description,
        layoutConfig,
        widgetsConfig,
        dataBindings,
        themeConfig,
        isPublic = false,
        isTemplate = false
      } = req.body;

      // Validate required fields
      if (!name || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Dashboard name is required'
        });
      }

      // Get user info from request (set by auth middleware)
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      if (!organizationId) {
        return res.status(400).json({
          success: false,
          message: 'Organization context required'
        });
      }

      // Create dashboard data
      const dashboardData = {
        name: name.trim(),
        description: description?.trim() || null,
        layoutConfig: layoutConfig || null,
        widgetsConfig: widgetsConfig || null,
        dataBindings: dataBindings || null,
        themeConfig: themeConfig || null,
        isPublic: Boolean(isPublic),
        isTemplate: Boolean(isTemplate),
        isActive: true,
        organizationId: parseInt(organizationId),
        createdBy: parseInt(userId),
        updatedBy: parseInt(userId)
      };

      // Create dashboard
      const dashboard = await Dashboard.create(this.databasePool, dashboardData);

      if (dashboard) {
        // Create initial version
        await Dashboard.createVersion(this.databasePool, {
          dashboardId: dashboard.id,
          versionNumber: 1,
          layoutConfig: dashboard.layoutConfig,
          widgetsConfig: dashboard.widgetsConfig,
          dataBindings: dashboard.dataBindings,
          themeConfig: dashboard.themeConfig,
          changeDescription: 'Initial version',
          createdBy: parseInt(userId)
        });

        res.status(201).json({
          success: true,
          data: dashboard,
          message: 'Dashboard created successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create dashboard'
        });
      }
    } catch (error) {
      console.error('Error creating dashboard:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create dashboard',
        error: error.message
      });
    }
  }

  /**
   * Get all dashboards with pagination and filtering
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getDashboards(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const {
        page = 1,
        limit = 10,
        search = '',
        isPublic,
        isTemplate,
        isActive,
        createdBy
      } = req.query;

      // Get user info from request
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      if (!organizationId) {
        return res.status(400).json({
          success: false,
          message: 'Organization context required'
        });
      }

      // Build query options
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        search: search.toString(),
        organizationId: parseInt(organizationId),
        isPublic: isPublic !== undefined ? isPublic === 'true' : null,
        isTemplate: isTemplate !== undefined ? isTemplate === 'true' : null,
        isActive: isActive !== undefined ? isActive === 'true' : null,
        createdBy: createdBy ? parseInt(createdBy) : null
      };

      // Get dashboards
      const result = await Dashboard.findAll(this.databasePool, options);

      res.json({
        success: true,
        data: result.dashboards,
        pagination: {
          page: options.page,
          limit: options.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / options.limit)
        }
      });
    } catch (error) {
      console.error('Error getting dashboards:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboards',
        error: error.message
      });
    }
  }

  /**
   * Get dashboard by ID
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getDashboard(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      // Get dashboard
      const dashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);

      if (dashboard) {
        res.json({
          success: true,
          data: dashboard
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }
    } catch (error) {
      console.error('Error getting dashboard:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard',
        error: error.message
      });
    }
  }

  /**
   * Update dashboard
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async updateDashboard(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Check if dashboard exists and user has access
      const existingDashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);
      if (!existingDashboard) {
        return res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }

      // Prepare update data
      const updateData = { ...req.body };
      updateData.updatedBy = parseInt(userId);

      // Update dashboard
      const updatedDashboard = await Dashboard.update(this.databasePool, dashboardId, updateData);

      if (updatedDashboard) {
        // Create new version if significant changes
        const hasSignificantChanges = 
          JSON.stringify(updatedDashboard.layoutConfig) !== JSON.stringify(existingDashboard.layoutConfig) ||
          JSON.stringify(updatedDashboard.widgetsConfig) !== JSON.stringify(existingDashboard.widgetsConfig) ||
          JSON.stringify(updatedDashboard.dataBindings) !== JSON.stringify(existingDashboard.dataBindings);

        if (hasSignificantChanges) {
          // Get next version number
          const versions = await Dashboard.getVersions(this.databasePool, dashboardId);
          const nextVersionNumber = versions.length > 0 ? versions[0].version_number + 1 : 1;

          await Dashboard.createVersion(this.databasePool, {
            dashboardId: dashboardId,
            versionNumber: nextVersionNumber,
            layoutConfig: updatedDashboard.layoutConfig,
            widgetsConfig: updatedDashboard.widgetsConfig,
            dataBindings: updatedDashboard.dataBindings,
            themeConfig: updatedDashboard.themeConfig,
            changeDescription: req.body.changeDescription || 'Dashboard updated',
            createdBy: parseInt(userId)
          });
        }

        res.json({
          success: true,
          data: updatedDashboard,
          message: 'Dashboard updated successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to update dashboard'
        });
      }
    } catch (error) {
      console.error('Error updating dashboard:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update dashboard',
        error: error.message
      });
    }
  }

  /**
   * Delete dashboard (soft delete)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async deleteDashboard(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      // Check if dashboard exists and user has access
      const existingDashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);
      if (!existingDashboard) {
        return res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }

      // Delete dashboard
      const deleted = await Dashboard.delete(this.databasePool, dashboardId);

      if (deleted) {
        res.json({
          success: true,
          message: 'Dashboard deleted successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to delete dashboard'
        });
      }
    } catch (error) {
      console.error('Error deleting dashboard:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete dashboard',
        error: error.message
      });
    }
  }

  /**
   * Get dashboard versions
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getDashboardVersions(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      // Check if dashboard exists and user has access
      const dashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);
      if (!dashboard) {
        return res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }

      // Get versions
      const versions = await Dashboard.getVersions(this.databasePool, dashboardId);

      res.json({
        success: true,
        data: versions
      });
    } catch (error) {
      console.error('Error getting dashboard versions:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard versions',
        error: error.message
      });
    }
  }

  /**
   * Restore dashboard from version
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async restoreDashboardVersion(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const versionNumber = parseInt(req.params.versionNumber);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!versionNumber || isNaN(versionNumber)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid version number'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Check if dashboard exists and user has access
      const dashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);
      if (!dashboard) {
        return res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }

      // Restore from version
      const restoredDashboard = await Dashboard.restoreFromVersion(
        this.databasePool, 
        dashboardId, 
        versionNumber, 
        parseInt(userId)
      );

      if (restoredDashboard) {
        res.json({
          success: true,
          data: restoredDashboard,
          message: 'Dashboard restored successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to restore dashboard'
        });
      }
    } catch (error) {
      console.error('Error restoring dashboard version:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to restore dashboard version',
        error: error.message
      });
    }
  }

  /**
   * Duplicate dashboard
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async duplicateDashboard(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Get original dashboard
      const originalDashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);
      if (!originalDashboard) {
        return res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }

      // Create duplicate
      const duplicateData = {
        name: `${originalDashboard.name} (Copy)`,
        description: originalDashboard.description,
        layoutConfig: originalDashboard.layoutConfig,
        widgetsConfig: originalDashboard.widgetsConfig,
        dataBindings: originalDashboard.dataBindings,
        themeConfig: originalDashboard.themeConfig,
        isPublic: false, // Duplicates are private by default
        isTemplate: false,
        isActive: true,
        organizationId: parseInt(organizationId),
        createdBy: parseInt(userId),
        updatedBy: parseInt(userId)
      };

      const duplicatedDashboard = await Dashboard.create(this.databasePool, duplicateData);

      if (duplicatedDashboard) {
        res.status(201).json({
          success: true,
          data: duplicatedDashboard,
          message: 'Dashboard duplicated successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to duplicate dashboard'
        });
      }
    } catch (error) {
      console.error('Error duplicating dashboard:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to duplicate dashboard',
        error: error.message
      });
    }
  }

  /**
   * Share dashboard with user or organization
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async shareDashboard(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const {
        sharedWithUserId,
        sharedWithOrganizationId,
        permissionType = 'read',
        expiresAt
      } = req.body;

      // Validate sharing target
      if (!sharedWithUserId && !sharedWithOrganizationId) {
        return res.status(400).json({
          success: false,
          message: 'Must specify either sharedWithUserId or sharedWithOrganizationId'
        });
      }

      if (sharedWithUserId && sharedWithOrganizationId) {
        return res.status(400).json({
          success: false,
          message: 'Cannot share with both user and organization simultaneously'
        });
      }

      // Validate permission type
      const validPermissions = ['read', 'write', 'admin'];
      if (!validPermissions.includes(permissionType)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid permission type. Must be: read, write, or admin'
        });
      }

      // Check if dashboard exists and user has admin access
      const dashboard = await Dashboard.findById(this.databasePool, dashboardId, organizationId);
      if (!dashboard) {
        return res.status(404).json({
          success: false,
          message: 'Dashboard not found'
        });
      }

      // Check if user is the owner or has admin permission
      const accessCheck = await DashboardShare.checkUserAccess(
        this.databasePool, 
        dashboardId, 
        userId, 
        organizationId
      );

      if (!accessCheck.hasAccess || (accessCheck.permissionType !== 'owner' && accessCheck.permissionType !== 'admin')) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions to share this dashboard'
        });
      }

      // Create share
      const shareData = {
        dashboardId,
        sharedWithUserId: sharedWithUserId ? parseInt(sharedWithUserId) : null,
        sharedWithOrganizationId: sharedWithOrganizationId ? parseInt(sharedWithOrganizationId) : null,
        permissionType,
        sharedBy: parseInt(userId),
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        isActive: true
      };

      const share = await DashboardShare.create(this.databasePool, shareData);

      if (share) {
        res.status(201).json({
          success: true,
          data: share,
          message: 'Dashboard shared successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to share dashboard'
        });
      }
    } catch (error) {
      console.error('Error sharing dashboard:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to share dashboard',
        error: error.message
      });
    }
  }

  /**
   * Get dashboard shares
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getDashboardShares(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Check if user has access to view shares
      const accessCheck = await DashboardShare.checkUserAccess(
        this.databasePool, 
        dashboardId, 
        userId, 
        organizationId
      );

      if (!accessCheck.hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this dashboard'
        });
      }

      // Get shares
      const shares = await DashboardShare.getByDashboardId(this.databasePool, dashboardId);

      res.json({
        success: true,
        data: shares
      });
    } catch (error) {
      console.error('Error getting dashboard shares:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard shares',
        error: error.message
      });
    }
  }

  /**
   * Get shared dashboards for current user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getSharedDashboards(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Get shared dashboards
      const shares = await DashboardShare.getByUserId(this.databasePool, userId, organizationId);

      res.json({
        success: true,
        data: shares
      });
    } catch (error) {
      console.error('Error getting shared dashboards:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get shared dashboards',
        error: error.message
      });
    }
  }

  /**
   * Update share permissions
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async updateShare(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const shareId = parseInt(req.params.shareId);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!shareId || isNaN(shareId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid share ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { permissionType, expiresAt, isActive } = req.body;

      // Validate permission type if provided
      if (permissionType) {
        const validPermissions = ['read', 'write', 'admin'];
        if (!validPermissions.includes(permissionType)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid permission type. Must be: read, write, or admin'
          });
        }
      }

      // Update share
      const updateData = {};
      if (permissionType !== undefined) updateData.permissionType = permissionType;
      if (expiresAt !== undefined) updateData.expiresAt = expiresAt ? new Date(expiresAt) : null;
      if (isActive !== undefined) updateData.isActive = isActive;

      const updatedShare = await DashboardShare.update(this.databasePool, shareId, updateData);

      if (updatedShare) {
        res.json({
          success: true,
          data: updatedShare,
          message: 'Share updated successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Share not found'
        });
      }
    } catch (error) {
      console.error('Error updating share:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update share',
        error: error.message
      });
    }
  }

  /**
   * Remove share
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async removeShare(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const shareId = parseInt(req.params.shareId);
      const userId = req.user?.id;

      if (!shareId || isNaN(shareId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid share ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Remove share
      const deleted = await DashboardShare.delete(this.databasePool, shareId);

      if (deleted) {
        res.json({
          success: true,
          message: 'Share removed successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Share not found'
        });
      }
    } catch (error) {
      console.error('Error removing share:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to remove share',
        error: error.message
      });
    }
  }

  /**
   * Get dashboard access summary
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getDashboardAccessSummary(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      const userId = req.user?.id;
      const organizationId = req.user?.organizationId || req.organizationId;

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      // Check if user has access
      const accessCheck = await DashboardShare.checkUserAccess(
        this.databasePool, 
        dashboardId, 
        userId, 
        organizationId
      );

      if (!accessCheck.hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this dashboard'
        });
      }

      // Get access summary
      const summary = await DashboardShare.getAccessSummary(this.databasePool, dashboardId);

      res.json({
        success: true,
        data: summary
      });
    } catch (error) {
      console.error('Error getting dashboard access summary:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard access summary',
        error: error.message
      });
    }
  }
}

module.exports = DashboardController;
