/**
 * Database Setup Script
 * 
 * This script initializes the database and creates the necessary tables
 * for the Dashboard Builder application using MS SQL Server.
 */

const sql = require('mssql');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Database configuration from environment variables
const dbConfig = {
  server: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dashboard_builder',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true
  }
};

/**
 * Create database connection
 * @returns {Promise<sql.ConnectionPool>} Database connection pool
 */
async function createDatabaseConnection() {
  try {
    const pool = new sql.ConnectionPool(dbConfig);
    
    // Test connection
    await pool.connect();
    await pool.request().query('SELECT GETDATE()');
    
    console.log('✅ Database connection established successfully');
    return pool;
  } catch (error) {
    console.error('❌ Failed to connect to database:', error.message);
    throw error;
  }
}

/**
 * Create database connections table
 * @param {sql.ConnectionPool} pool - Database connection pool
 */
async function createDatabaseConnectionsTable(pool) {
  try {
    const createTableSQL = `
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='database_connections' AND xtype='U')
      CREATE TABLE database_connections (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(255) NOT NULL UNIQUE,
        type NVARCHAR(50) NOT NULL CHECK (type IN ('postgres', 'mysql', 'mssql', 'mongodb')),
        host NVARCHAR(255) NOT NULL,
        port INT NOT NULL CHECK (port > 0 AND port < 65536),
        [database] NVARCHAR(255),
        username NVARCHAR(255) NOT NULL,
        password NVARCHAR(MAX) NOT NULL,
        ssl BIT DEFAULT 0,
        connection_timeout INT DEFAULT 10000,
        max_connections INT DEFAULT 10,
        active BIT DEFAULT 0,
        last_connected DATETIME2,
        last_query NVARCHAR(MAX),
        created_at DATETIME2 DEFAULT GETDATE(),
        updated_at DATETIME2 DEFAULT GETDATE(),
        created_by NVARCHAR(255) DEFAULT 'system',
        description NVARCHAR(MAX),
        tags NVARCHAR(MAX) DEFAULT '[]',
        encrypted BIT DEFAULT 0
      );
    `;

    await pool.request().query(createTableSQL);
    console.log('✅ Database connections table created successfully');

    // Create indexes
    const createIndexesSQL = `
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_db_connections_type')
      CREATE INDEX idx_db_connections_type ON database_connections(type);
      
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_db_connections_active')
      CREATE INDEX idx_db_connections_active ON database_connections(active);
      
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_db_connections_created_by')
      CREATE INDEX idx_db_connections_created_by ON database_connections(created_by);
    `;

    await pool.request().query(createIndexesSQL);
    console.log('✅ Database connections indexes created successfully');

  } catch (error) {
    console.error('❌ Failed to create database connections table:', error.message);
    throw error;
  }
}

/**
 * Insert sample database connections
 * @param {Pool} pool - Database pool
 */
async function insertSampleConnections(pool) {
  try {
    const sampleConnections = [
      {
        name: 'Local PostgreSQL',
        type: 'postgres',
        host: 'localhost',
        port: 5432,
        database: 'dashboard_builder',
        username: 'postgres',
        password: 'password',
        ssl: false,
        description: 'Local PostgreSQL development database',
        tags: ['development', 'local']
      },
      {
        name: 'Local MySQL',
        type: 'mysql',
        host: 'localhost',
        port: 3306,
        database: 'dashboard_builder',
        username: 'root',
        password: 'password',
        ssl: false,
        description: 'Local MySQL development database',
        tags: ['development', 'local']
      },
      {
        name: 'Local SQL Server',
        type: 'mssql',
        host: 'localhost',
        port: 1433,
        database: 'dashboard_builder',
        username: 'sa',
        password: 'Password123!',
        ssl: false,
        description: 'Local SQL Server development database',
        tags: ['development', 'local']
      }
    ];

    for (const conn of sampleConnections) {
      const insertSQL = `
        IF NOT EXISTS (SELECT 1 FROM database_connections WHERE name = ?)
        INSERT INTO database_connections (
          name, type, host, port, [database], username, password, ssl, description, tags
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const values = [
        conn.name, // For the IF NOT EXISTS check
        conn.name,
        conn.type,
        conn.host,
        conn.port,
        conn.database,
        conn.username,
        conn.password,
        conn.ssl ? 1 : 0,
        conn.description,
        JSON.stringify(conn.tags)
      ];

      await pool.request().query(insertSQL, values);
    }

    console.log('✅ Sample database connections inserted successfully');
  } catch (error) {
    console.error('❌ Failed to insert sample connections:', error.message);
    throw error;
  }
}

/**
 * Main setup function
 */
async function setupDatabase() {
  let pool;
  
  try {
    console.log('🚀 Starting database setup...');
    
    // Create database connection
    pool = await createDatabaseConnection();
    
    // Create tables
    await createDatabaseConnectionsTable(pool);
    
    // Insert sample data
    await insertSampleConnections(pool);
    
    console.log('✅ Database setup completed successfully!');
    console.log('\n📋 Available API endpoints:');
    console.log('  POST   /api/database-connections/initialize');
    console.log('  POST   /api/database-connections/');
    console.log('  GET    /api/database-connections/');
    console.log('  GET    /api/database-connections/:id');
    console.log('  PUT    /api/database-connections/:id');
    console.log('  DELETE /api/database-connections/:id');
    console.log('  POST   /api/database-connections/test');
    console.log('  POST   /api/database-connections/:id/activate');
    console.log('  POST   /api/database-connections/:id/deactivate');
    console.log('  GET    /api/database-connections/stats/overview');
    console.log('  GET    /api/database-connections/export/json');
    console.log('  POST   /api/database-connections/import/json');
    console.log('  GET    /api/database-connections/health');
    
  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    process.exit(1);
  } finally {
    if (pool) {
      await pool.close();
      console.log('✅ Database connection closed');
    }
  }
}

// Run setup if this file is executed directly
if (require.main === module) {
  setupDatabase();
}

module.exports = {
  setupDatabase,
  createDatabaseConnection,
  createDatabaseConnectionsTable
};
