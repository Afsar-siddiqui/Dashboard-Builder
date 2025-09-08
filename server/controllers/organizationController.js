const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcrypt');

class OrganizationController {
  constructor(database) {
    this.database = database;
  }

  /**
   * Get all organizations (Super Admin only)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getAllOrganizations(req, res) {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;
      const offset = (page - 1) * limit;

      let query = `
        SELECT 
          o.id,
          o.name,
          o.slug,
          o.description,
          o.logo_url,
          o.is_active,
          o.created_at,
          o.updated_at,
          COUNT(DISTINCT uo.user_id) as user_count,
          COUNT(DISTINCT d.id) as dashboard_count
        FROM organizations o
        LEFT JOIN user_organizations uo ON o.id = uo.organization_id AND uo.is_active = 1
        LEFT JOIN dashboards d ON o.id = d.organization_id AND d.is_active = 1
      `;

      const params = [];
      if (search) {
        query += ` WHERE o.name LIKE ? OR o.slug LIKE ?`;
        params.push(`%${search}%`, `%${search}%`);
      }

      query += ` GROUP BY o.id, o.name, o.slug, o.description, o.logo_url, o.is_active, o.created_at, o.updated_at
                 ORDER BY o.created_at DESC
                 OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`;

      params.push(offset, parseInt(limit));

      const result = await this.database.request().query(query, params);
      const organizations = result.recordset;

      // Get total count
      let countQuery = `SELECT COUNT(*) as total FROM organizations`;
      const countParams = [];
      if (search) {
        countQuery += ` WHERE name LIKE ? OR slug LIKE ?`;
        countParams.push(`%${search}%`, `%${search}%`);
      }

      const countResult = await this.database.request().query(countQuery, countParams);
      const total = countResult.recordset[0].total;

      res.json({
        success: true,
        data: organizations,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: total,
          pages: Math.ceil(total / limit)
        }
      });

    } catch (error) {
      console.error('Error fetching organizations:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch organizations',
        error: error.message
      });
    }
  }

  /**
   * Get organization by ID
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getOrganizationById(req, res) {
    try {
      const { id } = req.params;
      const user = req.user;

      // Check if user has access to this organization
      const hasAccess = await this.checkUserOrganizationAccess(user.id, id);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this organization'
        });
      }

      const query = `
        SELECT 
          o.*,
          COUNT(DISTINCT uo.user_id) as user_count,
          COUNT(DISTINCT d.id) as dashboard_count,
          COUNT(DISTINCT ds.id) as data_source_count
        FROM organizations o
        LEFT JOIN user_organizations uo ON o.id = uo.organization_id AND uo.is_active = 1
        LEFT JOIN dashboards d ON o.id = d.organization_id AND d.is_active = 1
        LEFT JOIN data_sources ds ON o.id = ds.organization_id AND ds.is_active = 1
        WHERE o.id = ? AND o.is_active = 1
        GROUP BY o.id, o.name, o.slug, o.description, o.logo_url, o.settings, o.is_active, o.created_at, o.updated_at, o.created_by, o.updated_by
      `;

      const result = await this.database.request().query(query, [id]);
      
      if (result.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Organization not found'
        });
      }

      const organization = result.recordset[0];
      
      // Parse settings JSON
      if (organization.settings) {
        try {
          organization.settings = JSON.parse(organization.settings);
        } catch (e) {
          organization.settings = {};
        }
      }

      res.json({
        success: true,
        data: organization
      });

    } catch (error) {
      console.error('Error fetching organization:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch organization',
        error: error.message
      });
    }
  }

  /**
   * Create new organization
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async createOrganization(req, res) {
    try {
      const { name, description, logoUrl, settings = {} } = req.body;
      const user = req.user;

      // Validation
      if (!name) {
        return res.status(400).json({
          success: false,
          message: 'Organization name is required'
        });
      }

      // Generate slug from name
      const slug = name.toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .trim('-');

      // Check if slug already exists
      const existingOrg = await this.database.request()
        .query('SELECT id FROM organizations WHERE slug = ?', [slug]);

      if (existingOrg.recordset.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Organization with this name already exists'
        });
      }

      // Create organization
      const query = `
        INSERT INTO organizations (name, slug, description, logo_url, settings, created_by, updated_by)
        OUTPUT INSERTED.*
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

      const result = await this.database.request().query(query, [
        name,
        slug,
        description || null,
        logoUrl || null,
        JSON.stringify(settings),
        user.id,
        user.id
      ]);

      const organization = result.recordset[0];

      // Add creator as organization admin
      await this.addUserToOrganization(user.id, organization.id, 'admin');

      // Create default organization settings
      await this.createDefaultOrganizationSettings(organization.id);

      res.status(201).json({
        success: true,
        data: organization,
        message: 'Organization created successfully'
      });

    } catch (error) {
      console.error('Error creating organization:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create organization',
        error: error.message
      });
    }
  }

  /**
   * Update organization
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async updateOrganization(req, res) {
    try {
      const { id } = req.params;
      const { name, description, logoUrl, settings } = req.body;
      const user = req.user;

      // Check if user has admin access to this organization
      const hasAdminAccess = await this.checkUserOrganizationRole(user.id, id, ['admin', 'super_admin']);
      if (!hasAdminAccess) {
        return res.status(403).json({
          success: false,
          message: 'Admin access required to update organization'
        });
      }

      // Build update query dynamically
      const updates = [];
      const params = [];

      if (name !== undefined) {
        updates.push('name = ?');
        params.push(name);
      }
      if (description !== undefined) {
        updates.push('description = ?');
        params.push(description);
      }
      if (logoUrl !== undefined) {
        updates.push('logo_url = ?');
        params.push(logoUrl);
      }
      if (settings !== undefined) {
        updates.push('settings = ?');
        params.push(JSON.stringify(settings));
      }

      if (updates.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No fields to update'
        });
      }

      updates.push('updated_at = GETDATE()');
      updates.push('updated_by = ?');
      params.push(user.id);
      params.push(id);

      const query = `
        UPDATE organizations 
        SET ${updates.join(', ')}
        OUTPUT INSERTED.*
        WHERE id = ? AND is_active = 1
      `;

      const result = await this.database.request().query(query, params);

      if (result.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Organization not found'
        });
      }

      const organization = result.recordset[0];

      // Parse settings JSON
      if (organization.settings) {
        try {
          organization.settings = JSON.parse(organization.settings);
        } catch (e) {
          organization.settings = {};
        }
      }

      res.json({
        success: true,
        data: organization,
        message: 'Organization updated successfully'
      });

    } catch (error) {
      console.error('Error updating organization:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update organization',
        error: error.message
      });
    }
  }

  /**
   * Get organization members
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getOrganizationMembers(req, res) {
    try {
      const { id } = req.params;
      const user = req.user;

      // Check if user has access to this organization
      const hasAccess = await this.checkUserOrganizationAccess(user.id, id);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this organization'
        });
      }

      const query = `
        SELECT 
          u.id,
          u.email,
          u.username,
          u.first_name,
          u.last_name,
          u.display_name,
          u.avatar_url,
          u.is_active,
          uo.role_id,
          r.name as role_name,
          r.display_name as role_display_name,
          uo.joined_at,
          uo.is_active as membership_active
        FROM user_organizations uo
        JOIN users u ON uo.user_id = u.id
        JOIN roles r ON uo.role_id = r.id
        WHERE uo.organization_id = ? AND uo.is_active = 1
        ORDER BY uo.joined_at DESC
      `;

      const result = await this.database.request().query(query, [id]);

      res.json({
        success: true,
        data: result.recordset
      });

    } catch (error) {
      console.error('Error fetching organization members:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch organization members',
        error: error.message
      });
    }
  }

  /**
   * Add user to organization
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async addUserToOrganization(req, res) {
    try {
      const { organizationId, userId, roleName } = req.body;
      const user = req.user;

      // Check if user has admin access to this organization
      const hasAdminAccess = await this.checkUserOrganizationRole(user.id, organizationId, ['admin', 'super_admin']);
      if (!hasAdminAccess) {
        return res.status(403).json({
          success: false,
          message: 'Admin access required to add users'
        });
      }

      // Get role ID
      const roleResult = await this.database.request()
        .query('SELECT id FROM roles WHERE name = ?', [roleName]);

      if (roleResult.recordset.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role specified'
        });
      }

      const roleId = roleResult.recordset[0].id;

      // Check if user is already in organization
      const existingMembership = await this.database.request()
        .query('SELECT id FROM user_organizations WHERE user_id = ? AND organization_id = ?', [userId, organizationId]);

      if (existingMembership.recordset.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'User is already a member of this organization'
        });
      }

      // Add user to organization
      await this.addUserToOrganization(userId, organizationId, roleName);

      res.json({
        success: true,
        message: 'User added to organization successfully'
      });

    } catch (error) {
      console.error('Error adding user to organization:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to add user to organization',
        error: error.message
      });
    }
  }

  /**
   * Remove user from organization
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async removeUserFromOrganization(req, res) {
    try {
      const { organizationId, userId } = req.body;
      const user = req.user;

      // Check if user has admin access to this organization
      const hasAdminAccess = await this.checkUserOrganizationRole(user.id, organizationId, ['admin', 'super_admin']);
      if (!hasAdminAccess) {
        return res.status(403).json({
          success: false,
          message: 'Admin access required to remove users'
        });
      }

      // Cannot remove yourself
      if (user.id === userId) {
        return res.status(400).json({
          success: false,
          message: 'Cannot remove yourself from organization'
        });
      }

      // Remove user from organization
      await this.database.request().query(
        'UPDATE user_organizations SET is_active = 0, updated_at = GETDATE() WHERE user_id = ? AND organization_id = ?',
        [userId, organizationId]
      );

      res.json({
        success: true,
        message: 'User removed from organization successfully'
      });

    } catch (error) {
      console.error('Error removing user from organization:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to remove user from organization',
        error: error.message
      });
    }
  }

  /**
   * Get user's organizations
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getUserOrganizations(req, res) {
    try {
      const user = req.user;

      const query = `
        SELECT 
          o.id,
          o.name,
          o.slug,
          o.description,
          o.logo_url,
          o.is_active,
          uo.role_id,
          r.name as role_name,
          r.display_name as role_display_name,
          uo.joined_at
        FROM user_organizations uo
        JOIN organizations o ON uo.organization_id = o.id
        JOIN roles r ON uo.role_id = r.id
        WHERE uo.user_id = ? AND uo.is_active = 1 AND o.is_active = 1
        ORDER BY uo.joined_at DESC
      `;

      const result = await this.database.request().query(query, [user.id]);

      res.json({
        success: true,
        data: result.recordset
      });

    } catch (error) {
      console.error('Error fetching user organizations:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch user organizations',
        error: error.message
      });
    }
  }

  // Helper methods

  /**
   * Check if user has access to organization
   * @param {number} userId - User ID
   * @param {number} organizationId - Organization ID
   * @returns {Promise<boolean>}
   */
  async checkUserOrganizationAccess(userId, organizationId) {
    try {
      const result = await this.database.request().query(
        'SELECT 1 FROM user_organizations WHERE user_id = ? AND organization_id = ? AND is_active = 1',
        [userId, organizationId]
      );
      return result.recordset.length > 0;
    } catch (error) {
      console.error('Error checking user organization access:', error);
      return false;
    }
  }

  /**
   * Check if user has specific role in organization
   * @param {number} userId - User ID
   * @param {number} organizationId - Organization ID
   * @param {string[]} roles - Array of role names
   * @returns {Promise<boolean>}
   */
  async checkUserOrganizationRole(userId, organizationId, roles) {
    try {
      const placeholders = roles.map(() => '?').join(',');
      const query = `
        SELECT 1 FROM user_organizations uo
        JOIN roles r ON uo.role_id = r.id
        WHERE uo.user_id = ? AND uo.organization_id = ? AND uo.is_active = 1 AND r.name IN (${placeholders})
      `;
      
      const params = [userId, organizationId, ...roles];
      const result = await this.database.request().query(query, params);
      return result.recordset.length > 0;
    } catch (error) {
      console.error('Error checking user organization role:', error);
      return false;
    }
  }

  /**
   * Add user to organization with role
   * @param {number} userId - User ID
   * @param {number} organizationId - Organization ID
   * @param {string} roleName - Role name
   */
  async addUserToOrganization(userId, organizationId, roleName) {
    const roleResult = await this.database.request()
      .query('SELECT id FROM roles WHERE name = ?', [roleName]);
    
    if (roleResult.recordset.length === 0) {
      throw new Error('Invalid role specified');
    }

    const roleId = roleResult.recordset[0].id;

    await this.database.request().query(
      'INSERT INTO user_organizations (user_id, organization_id, role_id, invited_by) VALUES (?, ?, ?, ?)',
      [userId, organizationId, roleId, userId]
    );
  }

  /**
   * Create default organization settings
   * @param {number} organizationId - Organization ID
   */
  async createDefaultOrganizationSettings(organizationId) {
    const defaultSettings = [
      ['max_dashboards', '100', 'number'],
      ['max_data_sources', '50', 'number'],
      ['allow_public_dashboards', 'true', 'boolean'],
      ['default_theme', '{"primaryColor": "#007bff", "secondaryColor": "#6c757d"}', 'json'],
      ['dashboard_auto_save', 'true', 'boolean'],
      ['dashboard_auto_save_interval', '30', 'number']
    ];

    for (const [key, value, type] of defaultSettings) {
      await this.database.request().query(
        'INSERT INTO organization_settings (organization_id, setting_key, setting_value, setting_type) VALUES (?, ?, ?, ?)',
        [organizationId, key, value, type]
      );
    }
  }
}

module.exports = OrganizationController;
