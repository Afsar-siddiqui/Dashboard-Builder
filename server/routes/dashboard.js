/**
 * Dashboard Routes
 * 
 * API routes for dashboard management with multi-tenant support
 * Similar to Power BI's dashboard API endpoints
 */

const express = require('express');
const DashboardController = require('../controllers/dashboardController');

// Create dashboard router
const router = express.Router();

// Dashboard controller instance (will be set when database is available)
let dashboardController = null;
let authMiddleware = null;
let tenantMiddleware = null;

/**
 * Set dashboard controller and middleware
 * @param {DashboardController} controller - Dashboard controller instance
 * @param {Object} auth - Authentication middleware
 * @param {Object} tenant - Tenant middleware
 */
const setDashboardController = (controller, auth, tenant) => {
  dashboardController = controller;
  authMiddleware = auth;
  tenantMiddleware = tenant;
};

/**
 * @route   POST /api/dashboards
 * @desc    Create a new dashboard
 * @access  Private (Authenticated users)
 */
router.post('/', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.createDashboard(req, res);
  }
);

/**
 * @route   GET /api/dashboards
 * @desc    Get all dashboards with pagination and filtering
 * @access  Private (Authenticated users)
 */
router.get('/', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getDashboards(req, res);
  }
);

/**
 * @route   GET /api/dashboards/:id
 * @desc    Get dashboard by ID
 * @access  Private (Authenticated users)
 */
router.get('/:id', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getDashboard(req, res);
  }
);

/**
 * @route   PUT /api/dashboards/:id
 * @desc    Update dashboard
 * @access  Private (Authenticated users)
 */
router.put('/:id', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.updateDashboard(req, res);
  }
);

/**
 * @route   DELETE /api/dashboards/:id
 * @desc    Delete dashboard (soft delete)
 * @access  Private (Authenticated users)
 */
router.delete('/:id', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.deleteDashboard(req, res);
  }
);

/**
 * @route   GET /api/dashboards/:id/versions
 * @desc    Get dashboard versions
 * @access  Private (Authenticated users)
 */
router.get('/:id/versions', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getDashboardVersions(req, res);
  }
);

/**
 * @route   POST /api/dashboards/:id/versions/:versionNumber/restore
 * @desc    Restore dashboard from version
 * @access  Private (Authenticated users)
 */
router.post('/:id/versions/:versionNumber/restore', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.restoreDashboardVersion(req, res);
  }
);

/**
 * @route   POST /api/dashboards/:id/duplicate
 * @desc    Duplicate dashboard
 * @access  Private (Authenticated users)
 */
router.post('/:id/duplicate', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.duplicateDashboard(req, res);
  }
);

/**
 * @route   POST /api/dashboards/:id/share
 * @desc    Share dashboard with user or organization
 * @access  Private (Dashboard owner/admin)
 */
router.post('/:id/share', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.shareDashboard(req, res);
  }
);

/**
 * @route   GET /api/dashboards/:id/shares
 * @desc    Get dashboard shares
 * @access  Private (Dashboard owner/admin)
 */
router.get('/:id/shares', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getDashboardShares(req, res);
  }
);

/**
 * @route   GET /api/dashboards/shared
 * @desc    Get shared dashboards for current user
 * @access  Private (Authenticated users)
 */
router.get('/shared', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getSharedDashboards(req, res);
  }
);

/**
 * @route   PUT /api/dashboards/shares/:shareId
 * @desc    Update share permissions
 * @access  Private (Dashboard owner/admin)
 */
router.put('/shares/:shareId', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.updateShare(req, res);
  }
);

/**
 * @route   DELETE /api/dashboards/shares/:shareId
 * @desc    Remove share
 * @access  Private (Dashboard owner/admin)
 */
router.delete('/shares/:shareId', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.removeShare(req, res);
  }
);

/**
 * @route   GET /api/dashboards/:id/sharing-status
 * @desc    Get dashboard sharing status
 * @access  Private (Dashboard owner/admin)
 */
router.get('/:id/sharing-status', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getDashboardSharingStatus(req, res);
  }
);

/**
 * @route   POST /api/dashboards/test-email
 * @desc    Test email configuration
 * @access  Private (Admin only)
 */
router.post('/test-email', 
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
    try {
      const { to } = req.body;
      
      if (!to) {
        return res.status(400).json({
          success: false,
          message: 'Email address is required'
        });
      }

      const emailService = require('../services/emailService');
      const success = await emailService.sendTestEmail(to);
      
      if (success) {
        res.json({
          success: true,
          message: 'Test email sent successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to send test email. Check email configuration.'
        });
      }
    } catch (error) {
      console.error('Error sending test email:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to send test email',
        error: error.message
      });
    }
  }
);

/**
 * @route   PUT /api/dashboards/shares/:shareId/status
 * @desc    Update share active status
 * @access  Private (Dashboard owner/admin or share recipient)
 */
router.put('/shares/:shareId/status', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.updateShareStatus(req, res);
  }
);

/**
 * @route   GET /api/dashboards/:id/access-summary
 * @desc    Get dashboard access summary
 * @access  Private (Dashboard owner/admin)
 */
router.get('/:id/access-summary', 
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
    if (tenantMiddleware) {
      tenantMiddleware(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    if (!dashboardController) {
      return res.status(503).json({
        success: false,
        message: 'Dashboard service not initialized'
      });
    }
    await dashboardController.getDashboardAccessSummary(req, res);
  }
);

module.exports = { router, setDashboardController };
