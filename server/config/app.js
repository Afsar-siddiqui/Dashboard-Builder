/**
 * Application Configuration
 * 
 * This file contains general application configuration settings
 * including server ports, file upload limits, and other app-wide settings.
 */

const appConfig = {
  // Server Configuration
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost', //"0.0.0.0",
    environment: process.env.NODE_ENV || 'development'
  },

  // File Upload Configuration
  upload: {
    maxFileSize: 50 * 1024 * 1024, // 50MB
    maxFiles: 1,
    allowedTypes: ['.csv', '.json', '.xlsx', '.xls'],
    uploadDirectory: 'uploads'
  },

  // Rate Limiting Configuration
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: {
      database: 100, // Database connection attempts
      queries: 50,   // Query executions
      fileUpload: 20 // File uploads
    }
  },

  // Security Configuration
  security: {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      credentials: true
    },
    helmet: {
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false
    }
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: 'combined',
    file: 'logs/app.log'
  },

  // Database Query Security
  querySecurity: {
    dangerousKeywords: [
      'DROP', 'DELETE', 'TRUNCATE', 'ALTER', 'CREATE', 'GRANT', 'REVOKE',
      'INSERT', 'UPDATE', 'MERGE', 'EXEC', 'EXECUTE', 'sp_', 'xp_'
    ],
    allowedOperations: ['SELECT'],
    maxQueryLength: 10000
  }
};

module.exports = appConfig;
