/**
 * Server Entry Point
 * 
 * This file starts the Dashboard Builder API server with proper
 * error handling and graceful shutdown.
 */

const { app, initializeDatabaseConnections, initializeAuthentication, initializeDashboardSystem } = require('./app');
const appConfig = require('./config/app');
const connectionManager = require('./database/connectionManager');
const mssqlConnection = require('./database/mssqlConnection');
const path = require('path');

// Database instance (will be set when available)
let databaseInstance;

/**
 * Initialize the server with database connection management
 */
async function initializeServer() {
  try {
    // Test MS SQL Server connection first
    const mssqlConnected = await mssqlConnection.testConnection();
    if (!mssqlConnected) {
      console.error('❌ MS SQL Server connection failed - cannot initialize database connection service');
      return;
    }
    
    // Initialize database connection management system with MS SQL Server
    await initializeDatabaseConnections(mssqlConnection);
    
    // Initialize authentication system
    await initializeAuthentication(mssqlConnection);
    
    // Initialize dashboard system
    await initializeDashboardSystem(mssqlConnection);
    
    console.log('✅ Server initialization completed');
  } catch (error) {
    console.error('❌ Server initialization failed:', error);
  }
}

// Create HTTP server
const server = app.listen(appConfig.server.port, appConfig.server.host, async () => {
  console.log('🚀 Dashboard Builder Server Started');
  console.log('=====================================');
  console.log(`📍 Server: http://${appConfig.server.host}:${appConfig.server.port}`);
  console.log(`🌍 Environment: ${appConfig.server.environment}`);
  console.log(`📁 Upload Directory: ${path.join(__dirname, 'uploads')}`);
  console.log(`📊 Database APIs: /api/database/*`);
  console.log(`🔗 Database Connections: /api/database-connections/*`);
  console.log(`🔐 Authentication APIs: /api/auth/*`);
  console.log(`💚 Health Check: /health`);
  console.log('=====================================');
  console.log('📊 Data Management APIs Ready!');
  console.log('🔗 Database Connection Management Ready!');
  console.log('🔐 Authentication System Ready!');
  console.log('⏰ Started at:', new Date().toISOString());
  
  // Initialize server components
  await initializeServer();
});

// Graceful shutdown handling
const gracefulShutdown = async (signal) => {
  console.log(`\n🛑 Received ${signal}, starting graceful shutdown...`);
  
  // Stop accepting new connections
  server.close((err) => {
    if (err) {
      console.error('❌ Error during server close:', err);
      process.exit(1);
    }
    
    console.log('✅ HTTP server closed');
  });
  
  // Close database connections
  try {
    await connectionManager.closeAllPools();
    await mssqlConnection.close();
    console.log('✅ Database connections closed');
  } catch (error) {
    console.error('❌ Error closing database connections:', error);
  }
  
  // Exit process
  console.log('👋 Server shutdown complete');
  process.exit(0);
};

// Handle different shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});

// Handle server errors
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`❌ Port ${appConfig.server.port} is already in use`);
    console.error('💡 Please try a different port or stop the existing server');
  } else {
    console.error('❌ Server error:', error);
  }
  process.exit(1);
});

/**
 * Set the database instance for the server
 * @param {Object} database - Database instance
 */
module.exports = {
  server
};
