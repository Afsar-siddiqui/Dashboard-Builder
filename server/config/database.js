/**
 * Database Configuration
 * 
 * This file contains configuration settings for different database types
 * including PostgreSQL, MySQL, and SQL Server connections.
 */

const databaseConfig = {
  // PostgreSQL Configuration
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: process.env.POSTGRES_PORT || 5432,
    database: process.env.POSTGRES_DB || 'dashboard_builder',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || '',
    ssl: process.env.POSTGRES_SSL === 'true',
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    statement_timeout: 30000
  },

  // MySQL Configuration
  mysql: {
    host: process.env.MYSQL_HOST || 'localhost',
    port: process.env.MYSQL_PORT || 3306,
    database: process.env.MYSQL_DB || 'dashboard_builder',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    ssl: process.env.MYSQL_SSL === 'true',
    connectionLimit: 10,
    acquireTimeout: 10000,
    timeout: 30000
  },

  // SQL Server Configuration
  mssql: {
    server: process.env.MSSQL_HOST || 'localhost',
    port: process.env.MSSQL_PORT || 1433,
    database: process.env.MSSQL_DB || 'dashboard_builder',
    user: process.env.MSSQL_USER || 'sa',
    password: process.env.MSSQL_PASSWORD || '',
    options: {
      encrypt: process.env.MSSQL_ENCRYPT === 'true',
      trustServerCertificate: true,
      enableArithAbort: true,
      requestTimeout: 60000,
      connectionTimeout: 30000,
      cancelTimeout: 10000
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000
    }
  },

  // MongoDB Configuration (for future use)
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard_builder',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    }
  }
};

module.exports = databaseConfig;
