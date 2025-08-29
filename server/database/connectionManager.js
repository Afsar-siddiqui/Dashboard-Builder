/**
 * Database Connection Manager
 * 
 * This module manages database connections and connection pools
 * for different database types (PostgreSQL, MySQL, SQL Server).
 */

const databaseConfig = require('../config/database');

class ConnectionManager {
  constructor() {
    this.connectionPools = new Map();
    this.activeConnections = new Map();
  }

  /**
   * Get or create a connection pool for the specified database type
   * @param {string} kind - Database type (postgres, mysql, mssql)
   * @param {Object} config - Connection configuration
   * @returns {Object} Connection pool
   */
  getConnectionPool(kind, config) {
    const poolKey = `${kind}_${config.host}_${config.port}_${config.database}`;
    
    if (!this.connectionPools.has(poolKey)) {
      let pool;
      
      try {
        switch (kind) {
          case 'postgres':
            pool = this.createPostgresPool(config);
            break;
          case 'mysql':
            pool = this.createMySQLPool(config);
            break;
          case 'mssql':
            pool = this.createMSSQLPool(config);
            break;
          default:
            throw new Error(`Unsupported database type: ${kind}`);
        }
        
        if (pool) {
          this.connectionPools.set(poolKey, pool);
          
          // Clean up pool on errors
          pool.on('error', (err) => {
            console.error(`Database pool error for ${poolKey}:`, err);
            this.connectionPools.delete(poolKey);
          });
        }
      } catch (error) {
        console.error(`Failed to create connection pool for ${poolKey}:`, error);
        throw error;
      }
    }
    
    return this.connectionPools.get(poolKey);
  }

  /**
   * Create PostgreSQL connection pool
   * @param {Object} config - Connection configuration
   * @returns {Object} PostgreSQL pool
   */
  createPostgresPool(config) {
    try {
      const { Pool } = require('pg');
      return new Pool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
        max: config.max || 10,
        idleTimeoutMillis: config.idleTimeoutMillis || 30000,
        connectionTimeoutMillis: config.connectionTimeoutMillis || 10000,
        statement_timeout: config.statement_timeout || 30000
      });
    } catch (error) {
      throw new Error('PostgreSQL driver not installed. Run: npm install pg');
    }
  }

  /**
   * Create MySQL connection pool
   * @param {Object} config - Connection configuration
   * @returns {Object} MySQL pool
   */
  createMySQLPool(config) {
    try {
      const mysql = require('mysql2/promise');
      return mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        ssl: config.ssl ? {} : undefined,
        connectionLimit: config.connectionLimit || 10,
        acquireTimeout: config.acquireTimeout || 10000,
        timeout: config.timeout || 30000
      });
    } catch (error) {
      throw new Error('MySQL driver not installed. Run: npm install mysql2');
    }
  }

  /**
   * Create SQL Server connection pool
   * @param {Object} config - Connection configuration
   * @returns {Object} SQL Server pool
   */
  createMSSQLPool(config) {
    try {
      const mssql = require('mssql');
      
      // Validate required properties
      if (!config.server && !config.host) {
        throw new Error('The "config.server" or "config.host" property is required and must be of type string.');
      }
      
      // Use server if provided, otherwise use host
      const server = config.server || config.host;
      
      return new mssql.ConnectionPool({
        server: server,
        port: parseInt(config.port) || 1433,
        user: config.user,
        password: config.password,
        database: config.database,
        options: {
          encrypt: config.encrypt !== false,
          trustServerCertificate: config.trustServerCertificate !== false,
          enableArithAbort: config.enableArithAbort !== false,
          ...config.options
        },
        pool: {
          max: config.max || 10,
          min: config.min || 0,
          idleTimeoutMillis: config.idleTimeoutMillis || 30000,
          ...config.pool
        }
      });
    } catch (error) {
      throw new Error(`SQL Server connection failed: ${error.message}`);
    }
  }

  /**
   * Get a connection from the pool
   * @param {string} kind - Database type
   * @param {Object} config - Connection configuration
   * @returns {Object} Database connection
   */
  async getConnection(kind, config) {
    const pool = this.getConnectionPool(kind, config);
    
    if (!pool) {
      throw new Error(`No connection pool available for ${kind}`);
    }

    try {
      let connection;
      
      switch (kind) {
        case 'postgres':
          connection = await pool.connect();
          break;
        case 'mysql':
          connection = await pool.getConnection();
          break;
        case 'mssql':
          connection = await pool.connect();
          break;
        default:
          throw new Error(`Unsupported database type: ${kind}`);
      }
      
      return { connection, pool, kind };
    } catch (error) {
      throw new Error(`Failed to get connection: ${error.message}`);
    }
  }

  /**
   * Release a connection back to the pool
   * @param {Object} connectionInfo - Connection information
   */
  async releaseConnection(connectionInfo) {
    const { connection, pool, kind } = connectionInfo;
    
    if (!connection) return;
    
    try {
      switch (kind) {
        case 'postgres':
          if (connection.release) {
            connection.release();
          } else if (connection.end) {
            await connection.end();
          }
          break;
        case 'mysql':
          if (connection.release) {
            connection.release();
          } else if (connection.end) {
            await connection.end();
          }
          break;
        case 'mssql':
          // SQL Server connections are automatically managed by the pool
          break;
      }
    } catch (error) {
      console.error('Error releasing connection:', error);
    }
  }

  /**
   * Close all connection pools
   */
  async closeAllPools() {
    console.log('Closing all database connection pools...');
    
    for (const [key, pool] of this.connectionPools.entries()) {
      try {
        if (pool.end) {
          await pool.end();
        } else if (pool.close) {
          await pool.close();
        }
        console.log(`Closed pool: ${key}`);
      } catch (error) {
        console.error(`Error closing pool ${key}:`, error);
      }
    }
    
    this.connectionPools.clear();
    this.activeConnections.clear();
    console.log('All connection pools closed');
  }

  /**
   * Get connection pool statistics
   * @returns {Object} Pool statistics
   */
  getPoolStats() {
    const stats = {
      totalPools: this.connectionPools.size,
      activeConnections: 0,
      pools: []
    };
    
    for (const [key, pool] of this.connectionPools.entries()) {
      const poolStats = {
        key,
        totalCount: pool.totalCount || 0,
        idleCount: pool.idleCount || 0,
        waitingCount: pool.waitingCount || 0
      };
      
      stats.activeConnections += poolStats.totalCount;
      stats.pools.push(poolStats);
    }
    
    return stats;
  }

  /**
   * Test database connection
   * @param {string} kind - Database type
   * @param {Object} config - Connection configuration
   * @returns {boolean} Connection success status
   */
  async testConnection(kind, config) {
    let connectionInfo;
    
    try {
      connectionInfo = await this.getConnection(kind, config);
      const { connection, kind: dbKind } = connectionInfo;
      
      // Execute a simple test query
      switch (dbKind) {
        case 'postgres':
          await connection.query('SELECT 1 as test');
          break;
        case 'mysql':
          await connection.execute('SELECT 1 as test');
          break;
        case 'mssql':
          await connection.request().query('SELECT 1 as test');
          break;
      }
      
      return true;
    } catch (error) {
      console.error(`Connection test failed for ${kind}:`, error);
      return false;
    } finally {
      if (connectionInfo) {
        await this.releaseConnection(connectionInfo);
      }
    }
  }
}

// Create singleton instance
const connectionManager = new ConnectionManager();

// Graceful shutdown handling
process.on('SIGINT', async () => {
  console.log('Received SIGINT, closing database connections...');
  await connectionManager.closeAllPools();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, closing database connections...');
  await connectionManager.closeAllPools();
  process.exit(0);
});

module.exports = connectionManager;
