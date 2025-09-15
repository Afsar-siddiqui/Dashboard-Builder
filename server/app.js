/**
 * Main Application File
 * 
 * This is the main Express application that sets up middleware,
 * routes, and error handling for the Dashboard Builder API.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const appConfig = require('./config/app');
const rateLimiter = require('./middleware/rateLimiter');

// Import database connection management
const DatabaseConnectionService = require('./services/DatabaseConnectionService');
const DatabaseConnectionController = require('./controllers/DatabaseConnectionController');
const { router: databaseConnectionRoutes, setController, setAuthMiddleware: setDatabaseConnectionAuth } = require('./routes/databaseConnections');

// Import existing routes
const { router: databaseRoutes, setAuthMiddleware: setDatabaseAuth } = require('./routes/database');
const dataManagementRoutes = require('./routes/dataManagement');
const { router: apidatasourceRoutes, setAuthMiddleware: setApiDatasourceAuth } = require('./routes/apiDatasource');

// Import authentication system
const AuthController = require('./controllers/authController');
const AuthMiddleware = require('./middleware/auth');
const { router: authRoutes, setAuthController } = require('./routes/auth');

// Import dashboard system
const DashboardController = require('./controllers/dashboardController');
const { router: dashboardRoutes, setDashboardController } = require('./routes/dashboard');

// Import notification system
const NotificationController = require('./controllers/notificationController');
const notificationRoutes = require('./routes/notifications');

// Import email service
const emailService = require('./services/emailService');

// Create Express app
const app = express();

// Database connection service instance (will be initialized when database is available)
let databaseConnectionService;
let databaseConnectionController;

// Authentication system instances (will be initialized when database is available)
let authController;
let authMiddleware;
//let authRoutes;

// Dashboard system instances (will be initialized when database is available)
let dashboardController;

/**
 * Initialize database connection management system
 * @param {Object} database - Database instance
 */
async function initializeDatabaseConnections(database) {
  try {
    // Create service instance
    databaseConnectionService = new DatabaseConnectionService(database);
    
    // Create controller instance
    databaseConnectionController = new DatabaseConnectionController(database);
    
    // Set controller in routes
    setController(databaseConnectionController);
    
    // Initialize the service
    await databaseConnectionService.initialize();
    
    console.log('✅ Database Connection Management System initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize Database Connection Management System:', error);
  }
}

/**
 * Initialize authentication system
 * @param {Object} database - Database instance
 */
async function initializeAuthentication(database) {
  try {
    // Get the actual connection pool from the database instance
    const pool = await database.getConnection();
    
    // Create authentication controller and middleware with the pool
    authController = new AuthController(pool);
    authMiddleware = new AuthMiddleware(pool);
    
    // Set the controller and middleware in the auth routes
    setAuthController(authController, authMiddleware, pool);
    
    // Set the authentication middleware in the API datasource routes
    setApiDatasourceAuth(authMiddleware);
    
    // Set the authentication middleware in the database routes
    setDatabaseAuth(authMiddleware);
    setDatabaseConnectionAuth(authMiddleware);
    
    console.log('✅ Authentication System initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize Authentication System:', error);
  }
}

/**
 * Initialize dashboard system
 * @param {Object} database - Database instance
 */
async function initializeDashboardSystem(database) {
  try {
    // Get the actual connection pool from the database instance
    const pool = await database.getConnection();
    
    // Create dashboard controller with the pool
    dashboardController = new DashboardController();
    dashboardController.setDatabasePool(pool);
    
    // Set the controller in the dashboard routes
    setDashboardController(dashboardController, authMiddleware, null); // tenantMiddleware can be null for now
    
    // Initialize notification controller
    NotificationController.setDatabasePool(pool);
    
    // Initialize email service
    emailService.initialize({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: process.env.SMTP_SECURE === 'true' || false,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.SMTP_FROM || 'noreply@dashboardbuilder.com',
      fromName: process.env.SMTP_FROM_NAME || 'Dashboard Builder'
    });
    
    console.log('✅ Dashboard System initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize Dashboard System:', error);
  }
}

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('Created uploads directory');
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-eval'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: appConfig.security.cors.origin,
  credentials: appConfig.security.cors.credentials
}));

// Body parsing middleware
app.use(express.json({ limit: appConfig.upload.maxFileSize }));
app.use(express.urlencoded({ extended: true, limit: appConfig.upload.maxFileSize }));

// Logging middleware
app.use(morgan(appConfig.logging.format, {
  stream: {
    write: (message) => {
      console.log(message.trim());
    }
  }
}));

// General rate limiting
app.use(rateLimiter.createGeneralLimiter());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: appConfig.server.environment,
    version: '1.0.0',
    services: {
      databaseConnections: !!databaseConnectionService,
      authentication: !!authController,
      dataManagement: true,
      database: true
    }
  });
});

// API routes
app.use('/api/datasource', databaseRoutes);
app.use('/api/api-datasource', apidatasourceRoutes);
app.use('/api/data-management', dataManagementRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboards', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);

// Database Connection Management API routes
app.use('/api/database-connections', databaseConnectionRoutes);

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
    timestamp: new Date().toISOString()
  });
});

// Global error handling middleware
app.use((error, req, res, next) => {
  console.error('Global error handler:', error);
  
  // Handle specific error types
  if (error.name === 'MulterError') {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'File too large',
        error: 'File size exceeds the maximum allowed limit'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(413).json({
        success: false,
        message: 'Too many files',
        error: 'File count exceeds the maximum allowed limit'
      });
    }
  }

  // Handle validation errors
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      error: error.message
    });
  }

  // Handle database connection errors
  if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
    return res.status(503).json({
      success: false,
      message: 'Database connection failed',
      error: 'Unable to connect to the database server'
    });
  }

  // Handle SQL errors
  if (error.code === 'ER_ACCESS_DENIED_ERROR' || error.code === 'ELOGIN') {
    return res.status(401).json({
      success: false,
      message: 'Database authentication failed',
      error: 'Invalid database credentials'
    });
  }

  // Default error response
  res.status(error.status || 500).json({
    success: false,
    message: error.message || 'Internal server error',
    error: appConfig.server.environment === 'development' ? error.stack : 'An unexpected error occurred',
    timestamp: new Date().toISOString()
  });
});

// Export both the app and the initialization functions
module.exports = {
  app,
  initializeDatabaseConnections,
  initializeAuthentication,
  initializeDashboardSystem
};
