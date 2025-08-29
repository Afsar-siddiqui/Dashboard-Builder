/**
 * Database Connection Service
 * 
 * This service provides a clean interface for database connection management
 * and handles the communication between the frontend and backend.
 */

const DatabaseConnection = require('../models/DatabaseConnection');
const DatabaseConnectionRepository = require('../repositories/DatabaseConnectionRepository');
const connectionManager = require('../database/connectionManager');

class DatabaseConnectionService {
  constructor(database) {
    this.repository = new DatabaseConnectionRepository(database);
    this.connections = new Map(); // In-memory cache
    this.initialized = false;
  }

  /**
   * Initialize the service and database table
   * @returns {Promise<boolean>} Success status
   */
  async initialize() {
    try {
      if (this.initialized) {
        return true;
      }

      // Initialize database table
      const tableInitialized = await this.repository.initializeTable();
      if (!tableInitialized) {
        throw new Error('Failed to initialize database table');
      }

      // Load existing connections into memory
      await this.loadConnections();
      
      this.initialized = true;
      console.log('✅ Database Connection Service initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Database Connection Service:', error);
      return false;
    }
  }

  /**
   * Load all connections from database into memory
   * @returns {Promise<void>}
   */
  async loadConnections() {
    try {
      const connections = await this.repository.findAll();
      
      // Clear existing cache
      this.connections.clear();
      
      // Load connections into cache
      connections.forEach(conn => {
        this.connections.set(conn.id, conn);
      });
      
      console.log(`✅ Loaded ${connections.length} database connections into memory`);
    } catch (error) {
      console.error('❌ Failed to load connections:', error);
      throw error;
    }
  }

  /**
   * Create a new database connection
   * @param {Object} connectionData - Connection data
   * @returns {Promise<DatabaseConnection>} Created connection
   */
  async createConnection(connectionData) {
    try {
      // Create connection object
      const connection = new DatabaseConnection({
        ...connectionData,
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      // Save to database
      const createdConnection = await this.repository.create(connection);
      
      // Add to memory cache
      this.connections.set(createdConnection.id, createdConnection);
      
      console.log(`✅ Database connection created: ${createdConnection.name}`);
      return createdConnection;
    } catch (error) {
      console.error('❌ Failed to create connection:', error);
      throw error;
    }
  }

  /**
   * Get all database connections
   * @param {Object} options - Query options
   * @returns {Promise<DatabaseConnection[]>} Array of connections
   */
  async getAllConnections(options = {}) {
    try {
      if (!this.initialized) {
        await this.initialize();
      }

      if (Object.keys(options).length === 0) {
        // Return from cache if no filters
        return Array.from(this.connections.values());
      }

      // Get from database with filters
      const connections = await this.repository.findAll(options);
      
      // Update cache
      connections.forEach(conn => {
        this.connections.set(conn.id, conn);
      });
      
      return connections;
    } catch (error) {
      console.error('❌ Failed to get connections:', error);
      throw error;
    }
  }

  /**
   * Get database connection by ID
   * @param {number} id - Connection ID
   * @returns {Promise<DatabaseConnection|null>} Connection object or null
   */
  async getConnectionById(id) {
    try {
      if (!this.initialized) {
        await this.initialize();
      }

      // Check cache first
      if (this.connections.has(id)) {
        return this.connections.get(id);
      }

      // Get from database
      const connection = await this.repository.findById(id);
      
      if (connection) {
        // Add to cache
        this.connections.set(connection.id, connection);
      }
      
      return connection;
    } catch (error) {
      console.error('❌ Failed to get connection by ID:', error);
      throw error;
    }
  }

  /**
   * Update database connection
   * @param {number} id - Connection ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async updateConnection(id, updates) {
    try {
      // Update in database
      const updatedConnection = await this.repository.update(id, updates);
      
      // Update cache
      this.connections.set(updatedConnection.id, updatedConnection);
      
      console.log(`✅ Database connection updated: ${updatedConnection.name}`);
      return updatedConnection;
    } catch (error) {
      console.error('❌ Failed to update connection:', error);
      throw error;
    }
  }

  /**
   * Delete database connection
   * @param {number} id - Connection ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteConnection(id) {
    try {
      // Delete from database
      await this.repository.delete(id);
      
      // Remove from cache
      this.connections.delete(id);
      
      console.log(`✅ Database connection deleted: ID ${id}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to delete connection:', error);
      throw error;
    }
  }

  /**
   * Test database connection
   * @param {Object} connectionData - Connection data to test
   * @returns {Promise<Object>} Test result
   */
  async testConnection(connectionData) {
    try {
      // Create connection object for testing
      const connection = new DatabaseConnection(connectionData);
      
      // Validate connection data
      const validation = connection.validate();
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // Test connection using connection manager
      const startTime = Date.now();
      const connectionInfo = await connectionManager.getConnection(connection.type, connection.getConnectionConfig());
      
      if (!connectionInfo || !connectionInfo.connection) {
        throw new Error('Failed to establish database connection');
      }

      const { connection: dbConnection, pool, kind } = connectionInfo;
      const elapsedMs = Date.now() - startTime;

      // Test a simple query
      let testResult;
      try {
        switch (kind) {
          case 'postgres':
            testResult = await dbConnection.query('SELECT 1 as test');
            break;
          case 'mysql':
            testResult = await dbConnection.query('SELECT 1 as test');
            break;
          case 'mssql':
            testResult = await dbConnection.request().query('SELECT 1 as test');
            break;
          case 'mongodb':
            testResult = await dbConnection.db().admin().ping();
            break;
          default:
            throw new Error(`Unsupported database type: ${kind}`);
        }

        // Release connection
        if (pool && typeof pool.release === 'function') {
          await pool.release(dbConnection);
        }

        return {
          success: true,
          message: 'Database connection test successful',
          data: {
            type: connection.type,
            host: connection.host,
            port: connection.port,
            database: connection.database,
            elapsedMs,
            testResult: testResult || 'Connection established'
          }
        };
      } catch (queryError) {
        // Release connection on error
        if (pool && typeof pool.release === 'function') {
          await pool.release(dbConnection);
        }
        
        throw queryError;
      }
    } catch (error) {
      console.error('❌ Connection test failed:', error);
      return {
        success: false,
        message: 'Database connection test failed',
        error: error.message
      };
    }
  }

  /**
   * Activate a database connection
   * @param {number} id - Connection ID
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async activateConnection(id) {
    try {
      // Activate in database
      const activatedConnection = await this.repository.activate(id);
      
      // Update cache
      this.connections.set(activatedConnection.id, activatedConnection);
      
      console.log(`✅ Database connection activated: ${activatedConnection.name}`);
      return activatedConnection;
    } catch (error) {
      console.error('❌ Failed to activate connection:', error);
      throw error;
    }
  }

  /**
   * Deactivate a database connection
   * @param {number} id - Connection ID
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async deactivateConnection(id) {
    try {
      // Deactivate in database
      const deactivatedConnection = await this.repository.deactivate(id);
      
      // Update cache
      this.connections.set(deactivatedConnection.id, deactivatedConnection);
      
      console.log(`✅ Database connection deactivated: ${deactivatedConnection.name}`);
      return deactivatedConnection;
    } catch (error) {
      console.error('❌ Failed to deactivate connection:', error);
      throw error;
    }
  }

  /**
   * Update last query for a connection
   * @param {number} id - Connection ID
   * @param {string} query - Last executed query
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async updateLastQuery(id, query) {
    try {
      // Update in database
      const updatedConnection = await this.repository.updateLastQuery(id, query);
      
      // Update cache
      this.connections.set(updatedConnection.id, updatedConnection);
      
      return updatedConnection;
    } catch (error) {
      console.error('❌ Failed to update last query:', error);
      throw error;
    }
  }

  /**
   * Get connection statistics
   * @returns {Promise<Object>} Connection statistics
   */
  async getStatistics() {
    try {
      return await this.repository.getStatistics();
    } catch (error) {
      console.error('❌ Failed to get statistics:', error);
      throw error;
    }
  }

  /**
   * Search connections by name or description
   * @param {string} searchTerm - Search term
   * @returns {Promise<DatabaseConnection[]>} Matching connections
   */
  async searchConnections(searchTerm) {
    try {
      return await this.repository.search(searchTerm);
    } catch (error) {
      console.error('❌ Failed to search connections:', error);
      throw error;
    }
  }

  /**
   * Export connections to JSON
   * @returns {Promise<Object>} Export data
   */
  async exportConnections() {
    try {
      const connections = await this.repository.findAll();
      
      // Remove sensitive data for export
      const safeConnections = connections.map(conn => {
        const safeConn = conn.toJSON();
        safeConn.password = '****'; // Hide password
        return safeConn;
      });

      return {
        success: true,
        data: safeConnections,
        count: safeConnections.length,
        exportDate: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ Failed to export connections:', error);
      throw error;
    }
  }

  /**
   * Import connections from JSON
   * @param {Array} connectionsData - Array of connection data
   * @returns {Promise<Object>} Import results
   */
  async importConnections(connectionsData) {
    try {
      if (!Array.isArray(connectionsData)) {
        throw new Error('Invalid import data: connections must be an array');
      }

      const results = [];
      let successCount = 0;
      let errorCount = 0;

      for (const connData of connectionsData) {
        try {
          // Create connection object
          const connection = new DatabaseConnection({
            ...connData,
            id: null, // Remove ID for new import
            createdBy: 'import',
            createdAt: new Date(),
            updatedAt: new Date()
          });

          // Import connection
          const importedConnection = await this.repository.create(connection);
          
          // Add to cache
          this.connections.set(importedConnection.id, importedConnection);
          
          results.push({
            name: connData.name,
            status: 'success',
            message: 'Imported successfully'
          });
          successCount++;
        } catch (error) {
          results.push({
            name: connData.name || 'Unknown',
            status: 'error',
            message: error.message
          });
          errorCount++;
        }
      }

      return {
        success: true,
        data: {
          results,
          summary: {
            total: connectionsData.length,
            success: successCount,
            error: errorCount
          }
        }
      };
    } catch (error) {
      console.error('❌ Failed to import connections:', error);
      throw error;
    }
  }

  /**
   * Get connection for database operations
   * @param {number} id - Connection ID
   * @returns {Promise<Object>} Connection info with connection and pool
   */
  async getConnectionForUse(id) {
    try {
      const connection = await this.getConnectionById(id);
      if (!connection) {
        throw new Error(`Database connection with ID ${id} not found`);
      }

      // Get connection from connection manager
      const connectionInfo = await connectionManager.getConnection(connection.type, connection.getConnectionConfig());
      
      if (!connectionInfo || !connectionInfo.connection) {
        throw new Error('Failed to establish database connection');
      }

      return connectionInfo;
    } catch (error) {
      console.error('❌ Failed to get connection for use:', error);
      throw error;
    }
  }

  /**
   * Execute query using a specific connection
   * @param {number} connectionId - Connection ID
   * @param {string} query - SQL query to execute
   * @returns {Promise<Object>} Query result
   */
  async executeQuery(connectionId, query) {
    try {
      const connectionInfo = await this.getConnectionForUse(connectionId);
      const { connection: dbConnection, pool, kind } = connectionInfo;

      const startTime = Date.now();
      let result;

      try {
        // Execute query based on database type
        switch (kind) {
          case 'postgres':
            result = await dbConnection.query(query);
            break;
          case 'mysql':
            result = await dbConnection.query(query);
            break;
          case 'mssql':
            result = await dbConnection.request().query(query);
            break;
          case 'mongodb':
            // For MongoDB, we'd need to parse the query differently
            throw new Error('MongoDB query execution not yet implemented');
          default:
            throw new Error(`Unsupported database type: ${kind}`);
        }

        const elapsedMs = Date.now() - startTime;

        // Update last query
        await this.updateLastQuery(connectionId, query);

        return {
          success: true,
          data: result.rows || result,
          columns: result.fields ? result.fields.map(f => f.name) : Object.keys(result[0] || {}),
          rowCount: result.rowCount || (result.rows ? result.rows.length : 0),
          executionTime: elapsedMs,
          timestamp: new Date().toISOString()
        };
      } finally {
        // Release connection
        if (pool && typeof pool.release === 'function') {
          await pool.release(dbConnection);
        }
      }
    } catch (error) {
      console.error('❌ Query execution failed:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Get database schema for a connection
   * @param {number} connectionId - Connection ID
   * @returns {Promise<Object>} Schema information
   */
  async getSchema(connectionId) {
    try {
      const connectionInfo = await this.getConnectionForUse(connectionId);
      const { connection: dbConnection, pool, kind } = connectionInfo;

      try {
        let schema;
        
        // Get schema based on database type
        switch (kind) {
          case 'postgres':
            schema = await dbConnection.query(`
              SELECT 
                table_name,
                column_name,
                data_type,
                is_nullable,
                column_default
              FROM information_schema.columns 
              WHERE table_schema = 'public'
              ORDER BY table_name, ordinal_position
            `);
            break;
          case 'mysql':
            schema = await dbConnection.query(`
              SELECT 
                TABLE_NAME as table_name,
                COLUMN_NAME as column_name,
                DATA_TYPE as data_type,
                IS_NULLABLE as is_nullable,
                COLUMN_DEFAULT as column_default
              FROM information_schema.columns 
              WHERE table_schema = DATABASE()
              ORDER BY table_name, ordinal_position
            `);
            break;
          case 'mssql':
            schema = await dbConnection.request().query(`
              SELECT 
                t.name as table_name,
                c.name as column_name,
                ty.name as data_type,
                c.is_nullable,
                c.default_object_id
              FROM sys.tables t
              INNER JOIN sys.columns c ON t.object_id = c.object_id
              INNER JOIN sys.types ty ON c.user_type_id = ty.user_type_id
              ORDER BY t.name, c.column_id
            `);
            break;
          default:
            throw new Error(`Schema retrieval not implemented for ${kind}`);
        }

        return {
          success: true,
          data: schema.rows || schema,
          timestamp: new Date().toISOString()
        };
      } finally {
        // Release connection
        if (pool && typeof pool.release === 'function') {
          await pool.release(dbConnection);
        }
      }
    } catch (error) {
      console.error('❌ Failed to get schema:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Clear the in-memory cache
   */
  clearCache() {
    this.connections.clear();
    console.log('✅ Database connection cache cleared');
  }

  /**
   * Refresh the cache from database
   * @returns {Promise<void>}
   */
  async refreshCache() {
    await this.loadConnections();
  }
}

module.exports = DatabaseConnectionService;
