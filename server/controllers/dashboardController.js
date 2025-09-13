/**
 * Dashboard Controller
 * 
 * Handles dashboard-related business logic and API endpoints
 * Similar to Power BI's dashboard management system
 */

const sql = require('mssql');
const Dashboard = require('../models/Dashboard');
const DashboardShare = require('../models/DashboardShare');
const emailService = require('../services/emailService');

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

      // Handle sharing logic
      const sharingData = {
        isPublic: req.body.isPublic,
        isPrivate: req.body.isPrivate,
        shareMessage: req.body.shareMessage,
        allowEdit: req.body.allowEdit
      };

      // Get selected users and roles for private sharing
      const selectedUsers = req.body.selectedUsers || [];
      const selectedRoles = req.body.selectedRoles || [];

      // Update dashboard
      const updatedDashboard = await Dashboard.update(this.databasePool, dashboardId, updateData);

      // Handle dashboard sharing if sharing properties are provided
      if (sharingData.isPublic !== undefined || sharingData.isPrivate !== undefined) {
        await this.handleDashboardSharing(dashboardId, userId, organizationId, sharingData, selectedUsers, selectedRoles);
      }

      //handle dashboard active status
      if (updateData.isActive !== undefined) {
        await Dashboard.updateActiveStatus(this.databasePool, dashboardId, updateData.isActive);
      }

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
   * Handle dashboard sharing logic
   * @param {number} dashboardId - Dashboard ID
   * @param {number} userId - User ID who is sharing
   * @param {number} organizationId - Organization ID
   * @param {Object} sharingData - Sharing data
   * @param {Array} selectedUsers - Array of selected users for private sharing
   * @param {Array} selectedRoles - Array of selected roles for private sharing
   */
  async handleDashboardSharing(dashboardId, userId, organizationId, sharingData, selectedUsers = [], selectedRoles = []) {
    try {
      const DashboardShare = require('../models/DashboardShare');
      
      console.log(`🔄 Updating sharing for dashboard ${dashboardId}:`, {
        isPublic: sharingData.isPublic,
        isPrivate: sharingData.isPrivate,
        selectedUsersCount: selectedUsers.length
      });
      
      // First, deactivate all existing shares for this dashboard
      await this.deactivateAllShares(dashboardId);
      console.log(`✅ Deactivated all existing shares for dashboard ${dashboardId}`);
      
      // Determine the sharing type and create appropriate share records
      if (sharingData.isPublic === true) {
        // Making public - create only public share record
        console.log(`📢 Creating public share for dashboard ${dashboardId}`);
        await DashboardShare.create(this.databasePool, {
          dashboardId: dashboardId,
          sharedWithOrganizationId: organizationId, // Public within organization
          permissionType: sharingData.allowEdit ? 'write' : 'read',
          sharedBy: userId,
          isActive: true
        });
        console.log(`✅ Public share created for dashboard ${dashboardId}`);
      }
      else if (sharingData.isPrivate === true && (selectedUsers.length > 0 || selectedRoles.length > 0)) {
        // Making private with specific users or roles - create only user/role-specific share records
        console.log(`🔒 Creating private shares for ${selectedUsers.length} users and ${selectedRoles.length} roles for dashboard ${dashboardId}`);
        await this.createUserSpecificShares(dashboardId, userId, selectedUsers, selectedRoles, sharingData);
        console.log(`✅ Private shares created for dashboard ${dashboardId}`);
      }
      else if (sharingData.isPrivate === false && sharingData.isPublic === false) {
        // Making organization-wide - create only organization share record
        console.log(`🏢 Creating organization share for dashboard ${dashboardId}`);
        await DashboardShare.create(this.databasePool, {
          dashboardId: dashboardId,
          sharedWithOrganizationId: organizationId,
          permissionType: sharingData.allowEdit ? 'write' : 'read',
          sharedBy: userId,
          isActive: true
        });
        console.log(`✅ Organization share created for dashboard ${dashboardId}`);
      }
      else if (sharingData.isPrivate === true && (!selectedUsers || selectedUsers.length === 0)) {
        // Making private but no users selected - no share records (truly private)
        console.log(`🔐 Dashboard ${dashboardId} made truly private (no shares)`);
      }
      
      console.log(`✅ Dashboard ${dashboardId} sharing updated successfully`);
    } catch (error) {
      console.error('❌ Error handling dashboard sharing:', error);
      // Don't throw error here as dashboard update should still succeed
    }
  }

  /**
   * Create individual share records for specific users or roles
   * @param {number} dashboardId - Dashboard ID
   * @param {number} sharedBy - User ID who is sharing
   * @param {Array} selectedUsers - Array of selected users
   * @param {Array} selectedRoles - Array of selected roles
   * @param {Object} sharingData - Sharing data
   */
  async createUserSpecificShares(dashboardId, sharedBy, selectedUsers, selectedRoles, sharingData) {
    try {
      const DashboardShare = require('../models/DashboardShare');
      
      // Create share records for each selected user
      if (selectedUsers && selectedUsers.length > 0) {
        for (const user of selectedUsers) {
          await DashboardShare.create(this.databasePool, {
            dashboardId: dashboardId,
            sharedWithUserId: user.id,
            sharedWithRoleId: null, // Explicitly set to null for user-specific shares
            permissionType: sharingData.allowEdit ? 'write' : 'read',
            sharedBy: sharedBy,
            isActive: true
          });
        }
        console.log(`Created ${selectedUsers.length} user-specific shares for dashboard ${dashboardId}`);
      }

      // Create share records for each selected role
      if (selectedRoles && selectedRoles.length > 0) {
        for (const role of selectedRoles) {
          await DashboardShare.create(this.databasePool, {
            dashboardId: dashboardId,
            sharedWithUserId: null, // Explicitly set to null for role-specific shares
            sharedWithRoleId: role.id,
            permissionType: sharingData.allowEdit ? 'write' : 'read',
            sharedBy: sharedBy,
            isActive: true
          });
        }
        console.log(`Created ${selectedRoles.length} role-specific shares for dashboard ${dashboardId}`);
      }

      // Send notifications to selected users
      if (selectedUsers && selectedUsers.length > 0) {
        await this.sendSharingNotifications(dashboardId, sharedBy, selectedUsers, sharingData);
      }

      // Send notifications to users with selected roles
      if (selectedRoles && selectedRoles.length > 0) {
        await this.sendRoleBasedSharingNotifications(dashboardId, sharedBy, selectedRoles, sharingData);
      }
      
    } catch (error) {
      console.error('Error creating user-specific shares:', error);
      throw error;
    }
  }

  /**
   * Send notifications to users about dashboard sharing
   * @param {number} dashboardId - Dashboard ID
   * @param {number} sharedBy - User ID who is sharing
   * @param {Array} selectedUsers - Array of selected users
   * @param {Object} sharingData - Sharing data
   */
  async sendSharingNotifications(dashboardId, sharedBy, selectedUsers, sharingData) {
    try {
      console.log(`🔄 Sending notifications for dashboard ${dashboardId} to ${selectedUsers.length} users`);
      
      // Get dashboard details
      const dashboard = await Dashboard.findById(this.databasePool, dashboardId, null);
      if (!dashboard) {
        console.error('❌ Dashboard not found for notifications:', dashboardId);
        return;
      }
      console.log('✅ Dashboard found:', dashboard.name);

      // Get sharer details
      const sharer = await this.getUserById(sharedBy);
      if (!sharer) {
        console.error('❌ Sharer not found for notifications:', sharedBy);
        return;
      }
      console.log('✅ Sharer found:', sharer.first_name, sharer.last_name);

      // Create notification data
      const notificationData = {
        type: 'dashboard_shared',
        title: 'Dashboard Shared',
        message: `${sharer.first_name} ${sharer.last_name} shared "${dashboard.name}" with you`,
        dashboardId: dashboardId,
        sharedBy: sharedBy,
        shareMessage: sharingData.shareMessage || '',
        permissionType: sharingData.allowEdit ? 'write' : 'read',
        createdAt: new Date()
      };

      console.log('📝 Notification data prepared:', notificationData);

      // Send notifications to each user
      for (const user of selectedUsers) {
        try {
          console.log(`📤 Creating notification for user ${user.id} (${user.firstName} ${user.lastName})`);
          await this.createNotification(user.id, notificationData);
          console.log(`✅ Notification created for user ${user.id}`);

          // Send email notification
          await this.sendDashboardSharedEmail({
            to: user.email,
            toName: `${user.firstName} ${user.lastName}`,
            dashboardName: dashboard.name,
            sharedByName: `${sharer.first_name} ${sharer.last_name}`,
            sharedByEmail: sharer.email,
            permissionType: sharingData.allowEdit ? 'write' : 'read',
            shareMessage: sharingData.shareMessage || '',
            dashboardUrl: `${process.env.FRONTEND_URL || 'http://localhost:4200'}/builder/dashboards/${dashboardId}`,
            isRoleBased: false
          });
          console.log(`📧 Email sent to user ${user.email}`);
        } catch (userError) {
          console.error(`❌ Error creating notification for user ${user.id}:`, userError);
        }
      }

      console.log(`✅ Sent sharing notifications to ${selectedUsers.length} users`);
    } catch (error) {
      console.error('❌ Error sending sharing notifications:', error);
      // Don't throw error here as sharing should still succeed
    }
  }

  /**
   * Send notifications to users with specific roles about dashboard sharing
   * @param {number} dashboardId - Dashboard ID
   * @param {number} sharedBy - User ID who is sharing
   * @param {Array} selectedRoles - Array of selected roles
   * @param {Object} sharingData - Sharing data
   */
  async sendRoleBasedSharingNotifications(dashboardId, sharedBy, selectedRoles, sharingData) {
    try {
      console.log(`🔄 Sending role-based notifications for dashboard ${dashboardId} to ${selectedRoles.length} roles`);
      
      // Get dashboard details
      const dashboard = await Dashboard.findById(this.databasePool, dashboardId, null);
      if (!dashboard) {
        console.error('❌ Dashboard not found for role-based notifications:', dashboardId);
        return;
      }
      console.log('✅ Dashboard found:', dashboard.name);

      // Get sharer details
      const sharer = await this.getUserById(sharedBy);
      if (!sharer) {
        console.error('❌ Sharer not found for role-based notifications:', sharedBy);
        return;
      }
      console.log('✅ Sharer found:', sharer.first_name, sharer.last_name);

      // Get users for each selected role
      for (const role of selectedRoles) {
        const usersWithRole = await this.getUsersByRole(role.id);
        console.log(`📋 Found ${usersWithRole.length} users with role ${role.name}`);
        
        // Create notification for each user with this role
        for (const user of usersWithRole) {
          const notificationData = {
            type: 'dashboard_shared_role',
            title: 'Dashboard Shared with Role',
            message: `${sharer.first_name} ${sharer.last_name} shared "${dashboard.name}" with your role (${role.name})`,
            dashboardId: dashboardId,
            sharedBy: sharedBy,
            roleId: role.id,
            roleName: role.name,
            shareMessage: sharingData.shareMessage || '',
            permissionType: sharingData.allowEdit ? 'write' : 'read',
            createdAt: new Date()
          };

          try {
            console.log(`📤 Creating role-based notification for user ${user.id} (${user.first_name} ${user.last_name})`);
            await this.createNotification(user.id, notificationData);
            console.log(`✅ Role-based notification created for user ${user.id}`);

            // Send email notification
            await this.sendDashboardSharedEmail({
              to: user.email,
              toName: `${user.first_name} ${user.last_name}`,
              dashboardName: dashboard.name,
              sharedByName: `${sharer.first_name} ${sharer.last_name}`,
              sharedByEmail: sharer.email,
              permissionType: sharingData.allowEdit ? 'write' : 'read',
              shareMessage: sharingData.shareMessage || '',
              dashboardUrl: `${process.env.FRONTEND_URL || 'http://localhost:4200'}/builder/dashboards/${dashboardId}`,
              isRoleBased: true,
              roleName: role.name
            });
            console.log(`📧 Role-based email sent to user ${user.email}`);
          } catch (userError) {
            console.error(`❌ Error creating role-based notification for user ${user.id}:`, userError);
          }
        }
      }

      console.log(`✅ Sent role-based sharing notifications for ${selectedRoles.length} roles`);
    } catch (error) {
      console.error('❌ Error sending role-based sharing notifications:', error);
      // Don't throw error here as sharing should still succeed
    }
  }

  /**
   * Get users by role ID
   * @param {number} roleId - Role ID
   * @returns {Promise<Array>} Array of users with the role
   */
  async getUsersByRole(roleId) {
    try {
      const request = this.databasePool.request();
      request.input('roleId', sql.Int, roleId);
      
      const result = await request.query(`
        SELECT u.id, u.first_name, u.last_name, u.email, u.is_active
        FROM users u
        INNER JOIN user_roles ur ON u.id = ur.user_id
        WHERE ur.role_id = @roleId 
        AND ur.is_active = 1 
        AND u.is_active = 1
        AND (ur.expires_at IS NULL OR ur.expires_at > GETDATE())
        ORDER BY u.first_name, u.last_name
      `);
      
      return result.recordset;
    } catch (error) {
      console.error('Error getting users by role:', error);
      return [];
    }
  }

  /**
   * Get user by ID
   * @param {number} userId - User ID
   * @returns {Promise<Object>} User object
   */
  async getUserById(userId) {
    try {
      const request = this.databasePool.request();
      request.input('userId', sql.Int, userId);
      
      const result = await request.query(`
        SELECT id, first_name, last_name, email, is_active, created_at
        FROM users 
        WHERE id = @userId AND is_active = 1
      `);
      
      return result.recordset[0] || null;
    } catch (error) {
      console.error('Error getting user by ID:', error);
      return null;
    }
  }

  /**
   * Send dashboard shared email notification
   * @param {Object} emailOptions - Email options
   */
  async sendDashboardSharedEmail(emailOptions) {
    try {
      console.log(`📧 Sending dashboard shared email to ${emailOptions.to}`);
      const success = await emailService.sendDashboardSharedEmail(emailOptions);
      if (success) {
        console.log(`✅ Dashboard shared email sent successfully to ${emailOptions.to}`);
      } else {
        console.warn(`⚠️ Failed to send dashboard shared email to ${emailOptions.to}`);
      }
      return success;
    } catch (error) {
      console.error(`❌ Error sending dashboard shared email to ${emailOptions.to}:`, error);
      return false;
    }
  }

  /**
   * Create notification for user
   * @param {number} userId - User ID
   * @param {Object} notificationData - Notification data
   */
  async createNotification(userId, notificationData) {
    try {
      console.log(`🔄 Creating notification for user ${userId}:`, notificationData);
      
      const request = this.databasePool.request();
      request.input('userId', sql.Int, userId);
      request.input('type', sql.NVarChar(50), notificationData.type);
      request.input('title', sql.NVarChar(255), notificationData.title);
      request.input('message', sql.NVarChar(1000), notificationData.message);
      request.input('data', sql.NVarChar(sql.MAX), JSON.stringify(notificationData));
      request.input('isRead', sql.Bit, false);
      request.input('createdAt', sql.DateTime2, notificationData.createdAt);
      
      const result = await request.query(`
        INSERT INTO notifications (user_id, type, title, message, data, is_read, created_at)
        VALUES (@userId, @type, @title, @message, @data, @isRead, @createdAt)
      `);
      
      console.log(`✅ Notification created successfully for user ${userId}, rows affected:`, result.rowsAffected[0]);
    } catch (error) {
      console.error(`❌ Error creating notification for user ${userId}:`, error);
      throw error; // Re-throw to be caught by the calling method
    }
  }

  /**
   * Deactivate all existing shares for a dashboard
   * @param {number} dashboardId - Dashboard ID
   */
  async deactivateAllShares(dashboardId) {
    try {
      const request = this.databasePool.request();
      request.input('dashboardId', sql.Int, dashboardId);
      
      const result = await request.query(`
        UPDATE dashboard_shares 
        SET is_active = 0 
        WHERE dashboard_id = @dashboardId
      `);
      
      console.log(`🔄 Deactivated ${result.rowsAffected[0]} existing shares for dashboard ${dashboardId}`);
    } catch (error) {
      console.error('Error deactivating shares:', error);
    }
  }

  /**
   * Get current sharing status of a dashboard (private method)
   * @param {number} dashboardId - Dashboard ID
   * @returns {Promise<Object>} Sharing status object
   */
  async getDashboardSharingStatusInternal(dashboardId) {
    try {
      const request = this.databasePool.request();
      request.input('dashboardId', sql.Int, dashboardId);
      
      const result = await request.query(`
        SELECT 
          ds.id,
          ds.shared_with_user_id,
          ds.shared_with_role_id,
          ds.shared_with_organization_id,
          ds.permission_type,
          ds.shared_by,
          ds.is_active,
          u.first_name,
          u.last_name,
          u.email,
          r.name as role_name,
          r.display_name as role_display_name
        FROM dashboard_shares ds
        LEFT JOIN users u ON ds.shared_with_user_id = u.id
        LEFT JOIN user_roles ur ON u.id = ur.user_id
        LEFT JOIN roles r ON ur.role_id = r.id
        WHERE ds.dashboard_id = @dashboardId AND ds.is_active = 1
        ORDER BY ds.shared_at DESC
      `);
      
      const shares = result.recordset;
      
      // Determine sharing type
      let sharingType = 'private';
      let description = 'No active shares';
      
      if (shares.length === 0) {
        sharingType = 'private';
        description = 'Truly private - no shares';
      } else if (shares.some(share => share.shared_with_organization_id && !share.shared_with_user_id && !share.shared_with_role_id)) {
        sharingType = 'organization';
        description = 'Shared with organization';
      } else if (shares.some(share => share.shared_with_role_id)) {
        const roleShares = shares.filter(share => share.shared_with_role_id);
        const userShares = shares.filter(share => share.shared_with_user_id);
        if (userShares.length > 0) {
          sharingType = 'mixed';
          description = `Shared with ${roleShares.length} role(s) and ${userShares.length} user(s)`;
        } else {
          sharingType = 'role';
          description = `Shared with ${roleShares.length} role(s)`;
        }
      } else if (shares.some(share => share.shared_with_user_id)) {
        sharingType = 'private';
        description = `Shared with ${shares.length} specific user(s)`;
      }
      
      return {
        sharingType,
        description,
        shares: shares.map(share => ({
          id: share.id,
          userId: share.shared_with_user_id,
          roleId: share.shared_with_role_id,
          organizationId: share.shared_with_organization_id,
          permissionType: share.permission_type,
          sharedBy: share.shared_by,
          userName: share.first_name && share.last_name ? `${share.first_name} ${share.last_name}` : null,
          userEmail: share.email,
          roleDisplayName: share.role_display_name,
          isActive: share.is_active
        }))
      };
    } catch (error) {
      console.error('Error getting dashboard sharing status:', error);
      return {
        sharingType: 'unknown',
        description: 'Error retrieving sharing status',
        shares: []
      };
    }
  }

  /**
   * Get dashboard sharing status
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getDashboardSharingStatus(req, res) {
    try {
      console.log('🔍 getDashboardSharingStatus called with req.user:', req.user);
      console.log('🔍 req.params:', req.params);
      
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const dashboardId = parseInt(req.params.id);
      
      // Add better error handling for req.user
      if (!req.user) {
        console.error('❌ req.user is undefined - authentication middleware may not be working');
        return res.status(401).json({
          success: false,
          message: 'User not authenticated - req.user is undefined'
        });
      }

      const userId = req.user.id;
      const organizationId = req.user.organizationId || req.organizationId;

      console.log('🔍 Parsed values:', { dashboardId, userId, organizationId });

      if (!dashboardId || isNaN(dashboardId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid dashboard ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated - userId is missing'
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

      // Get sharing status
      const sharingStatus = await this.getDashboardSharingStatusInternal(dashboardId);

      res.json({
        success: true,
        data: sharingStatus
      });
    } catch (error) {
      console.error('Error getting dashboard sharing status:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard sharing status',
        error: error.message
      });
    }
  }

  /**
   * Update share active status
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async updateShareStatus(req, res) {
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
      const { isActive } = req.body;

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

      if (typeof isActive !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'isActive must be a boolean value'
        });
      }

      // Get the share record to check permissions
      const request = this.databasePool.request();
      request.input('shareId', sql.Int, shareId);
      
      const shareResult = await request.query(`
        SELECT ds.*, d.name as dashboard_name, d.created_by
        FROM dashboard_shares ds
        INNER JOIN dashboards d ON ds.dashboard_id = d.id
        WHERE ds.id = @shareId
      `);

      if (shareResult.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Share not found'
        });
      }

      const share = shareResult.recordset[0];
      
      // Check if user has permission to update this share
      // User can update if they are:
      // 1. The dashboard owner
      // 2. The person who shared it
      // 3. The person the dashboard is shared with (for their own share)
      const canUpdate = 
        share.created_by === userId || 
        share.shared_by === userId || 
        share.shared_with_user_id === userId;

      if (!canUpdate) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions to update this share'
        });
      }

      // Update the share status
      const updateRequest = this.databasePool.request();
      updateRequest.input('shareId', sql.Int, shareId);
      updateRequest.input('isActive', sql.Bit, isActive);

      const updateResult = await updateRequest.query(`
        UPDATE dashboard_shares 
        SET is_active = @isActive
        WHERE id = @shareId
      `);

      if (updateResult.rowsAffected[0] > 0) {
        res.json({
          success: true,
          message: `Share ${isActive ? 'activated' : 'deactivated'} successfully`,
          data: {
            shareId: shareId,
            isActive: isActive,
            dashboardName: share.dashboard_name
          }
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to update share status'
        });
      }
    } catch (error) {
      console.error('Error updating share status:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update share status',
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
