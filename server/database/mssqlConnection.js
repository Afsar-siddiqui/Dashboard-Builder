/**
 * MS SQL Server Connection for Database Connection Service
 * 
 * This file provides a simple connection to MS SQL Server for storing
 * database connection metadata.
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
    enableArithAbort: true,
    requestTimeout: 30000,
    connectionTimeout: 30000
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let pool = null;

/**
 * Get database connection pool
 * @returns {Promise<sql.ConnectionPool>} Connection pool
 */
async function getConnection() {
  try {
    if (!pool) {
      pool = new sql.ConnectionPool(dbConfig);
      await pool.connect();
      console.log('✅ MS SQL Server connection pool created');
    }
    return pool;
  } catch (error) {
    console.error('❌ Failed to create MS SQL Server connection pool:', error);
    throw error;
  }
}

/**
 * Execute a query
 * @param {string} sql - SQL query
 * @param {Array} params - Query parameters
 * @returns {Promise<Object>} Query result
 */
async function query(sql, params = []) {
  try {
    const pool = await getConnection();
    const request = pool.request();
    
    // Add parameters
    params.forEach((param, index) => {
      request.input(`param${index + 1}`, param);
    });
    
    // Replace ? with @param1, @param2, etc.
    const processedSql = sql.replace(/\?/g, (match, index) => {
      return `@param${index + 1}`;
    });
    
    const result = await request.query(processedSql);
    return result;
  } catch (error) {
    console.error('❌ Query execution failed:', error);
    throw error;
  }
}

/**
 * Close the connection pool
 */
async function close() {
  try {
    if (pool) {
      await pool.close();
      pool = null;
      console.log('✅ MS SQL Server connection pool closed');
    }
  } catch (error) {
    console.error('❌ Error closing MS SQL Server connection pool:', error);
  }
}

/**
 * Test the connection
 * @returns {Promise<boolean>} Connection status
 */
async function testConnection() {
  try {
    const pool = await getConnection();
    await pool.request().query('SELECT GETDATE()');
    return true;
  } catch (error) {
    console.error('❌ Connection test failed:', error);
    return false;
  }
}

module.exports = {
  getConnection,
  query,
  close,
  testConnection,
  dbConfig
};
