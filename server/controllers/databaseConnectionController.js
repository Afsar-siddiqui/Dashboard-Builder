/**
 * Database Connection Controller
 * 
 * This controller handles HTTP requests for database connection management
 * including CRUD operations, testing connections, and statistics.
 */

const DatabaseConnection = require('../models/DatabaseConnection');
const DatabaseConnectionRepository = require('../repositories/DatabaseConnectionRepository');
const connectionManager = require('../database/connectionManager');

class DatabaseConnectionController {
  constructor(database) {
    this.repository = new DatabaseConnectionRepository(database);
  }

  /**
   * Initialize the database table
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async initializeTable(req, res) {
    try {
      const success = await this.repository.initializeTable();
      
      if (success) {
        res.status(200).json({
          success: true,
          message: 'Database connections table initialized successfully',
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to initialize database connections table',
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('❌ Initialize table error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during table initialization',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Create a new database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async createConnection(req, res) {
    try {
      const connectionData = req.body;
      
      // Create connection object
      const connection = new DatabaseConnection({
        ...connectionData,
        createdBy: req.user?.id || 'system',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      // Create connection in database
      const createdConnection = await this.repository.create(connection);
      
      res.status(201).json({
        success: true,
        message: 'Database connection created successfully',
        data: createdConnection.toJSON(),
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Create connection error:', error);
      
      if (error.message.includes('Validation failed')) {
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: error.message.replace('Validation failed: ', '').split(', '),
          timestamp: new Date().toISOString()
        });
      } else if (error.message.includes('duplicate key')) {
        res.status(409).json({
          success: false,
          message: 'Connection name already exists',
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create database connection',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * Get all database connections
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getAllConnections(req, res) {
    try {
      const { type, active, createdBy, limit, offset, orderBy, order, search } = req.query;
      
      let connections;
      
      if (search) {
        // Search connections
        connections = await this.repository.search(search);
      } else {
        // Get filtered connections
        connections = await this.repository.findAll({
          type,
          active: active === 'true' ? true : active === 'false' ? false : undefined,
          createdBy,
          limit: limit ? parseInt(limit) : undefined,
          offset: offset ? parseInt(offset) : undefined,
          orderBy: orderBy || 'created_at',
          order: order || 'DESC'
        });
      }

      // Remove sensitive data for API response
      const safeConnections = connections.map(conn => {
        const safeConn = conn.toJSON();
        safeConn.password = '****'; // Hide password
        return safeConn;
      });

      res.status(200).json({
        success: true,
        message: 'Database connections retrieved successfully',
        data: safeConnections,
        count: safeConnections.length,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Get connections error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve database connections',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Get database connection by ID
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getConnectionById(req, res) {
    try {
      const { id } = req.params;
      const connection = await this.repository.findById(parseInt(id));
      
      if (!connection) {
        return res.status(404).json({
          success: false,
          message: 'Database connection not found',
          timestamp: new Date().toISOString()
        });
      }

      // Remove sensitive data for API response
      const safeConnection = connection.toJSON();
      safeConnection.password = '****'; // Hide password

      res.status(200).json({
        success: true,
        message: 'Database connection retrieved successfully',
        data: safeConnection,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Get connection by ID error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve database connection',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Update database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async updateConnection(req, res) {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      // Add updated timestamp
      updates.updatedAt = new Date();
      
      const updatedConnection = await this.repository.update(parseInt(id), updates);
      
      // Remove sensitive data for API response
      const safeConnection = updatedConnection.toJSON();
      safeConnection.password = '****'; // Hide password

      res.status(200).json({
        success: true,
        message: 'Database connection updated successfully',
        data: safeConnection,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Update connection error:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: 'Database connection not found',
          timestamp: new Date().toISOString()
        });
      } else if (error.message.includes('Validation failed')) {
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: error.message.replace('Validation failed: ', '').split(', '),
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to update database connection',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * Delete database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async deleteConnection(req, res) {
    try {
      const { id } = req.params;
      await this.repository.delete(parseInt(id));
      
      res.status(200).json({
        success: true,
        message: 'Database connection deleted successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Delete connection error:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: 'Database connection not found',
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to delete database connection',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * Test database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async testConnection(req, res) {
    try {
      const connectionData = req.body;
      
      // Create connection object for testing
      const connection = new DatabaseConnection(connectionData);
      
      // Validate connection data
      const validation = connection.validate();
      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          message: 'Invalid connection data',
          errors: validation.errors,
          timestamp: new Date().toISOString()
        });
      }

      // Test connection using connection manager
      const startTime = Date.now();
      const connectionInfo = await connectionManager.getConnection(connection.type, connection.getConnectionConfig());
      
      if (!connectionInfo || !connectionInfo.connection) {
        return res.status(500).json({
          success: false,
          message: 'Failed to establish database connection',
          timestamp: new Date().toISOString()
        });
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
        if (pool) {
          await pool.release(dbConnection);
        }

        res.status(200).json({
          success: true,
          message: 'Database connection test successful',
          data: {
            type: connection.type,
            host: connection.host,
            port: connection.port,
            database: connection.database,
            elapsedMs,
            testResult: testResult || 'Connection established'
          },
          timestamp: new Date().toISOString()
        });
      } catch (queryError) {
        // Release connection on error
        if (pool) {
          await pool.release(dbConnection);
        }
        
        throw queryError;
      }
    } catch (error) {
      console.error('❌ Test connection error:', error);
      res.status(500).json({
        success: false,
        message: 'Database connection test failed',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Activate database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async activateConnection(req, res) {
    try {
      const { id } = req.params;
      const activatedConnection = await this.repository.activate(parseInt(id));
      
      // Remove sensitive data for API response
      const safeConnection = activatedConnection.toJSON();
      safeConnection.password = '****'; // Hide password

      res.status(200).json({
        success: true,
        message: 'Database connection activated successfully',
        data: safeConnection,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Activate connection error:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: 'Database connection not found',
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to activate database connection',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * Deactivate database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async deactivateConnection(req, res) {
    try {
      const { id } = req.params;
      const deactivatedConnection = await this.repository.deactivate(parseInt(id));
      
      // Remove sensitive data for API response
      const safeConnection = deactivatedConnection.toJSON();
      safeConnection.password = '****'; // Hide password

      res.status(200).json({
        success: true,
        message: 'Database connection deactivated successfully',
        data: safeConnection,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Deactivate connection error:', error);
      
      if (error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          message: 'Database connection not found',
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to deactivate database connection',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * Get connection statistics
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getStatistics(req, res) {
    try {
      const stats = await this.repository.getStatistics();
      
      res.status(200).json({
        success: true,
        message: 'Connection statistics retrieved successfully',
        data: stats,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Get statistics error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve connection statistics',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Export connections to JSON
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async exportConnections(req, res) {
    try {
      const connections = await this.repository.findAll();
      
      // Remove sensitive data for export
      const safeConnections = connections.map(conn => {
        const safeConn = conn.toJSON();
        safeConn.password = '****'; // Hide password
        return safeConn;
      });

      res.status(200).json({
        success: true,
        message: 'Connections exported successfully',
        data: safeConnections,
        count: safeConnections.length,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Export connections error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export connections',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Import connections from JSON
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async importConnections(req, res) {
    try {
      const { connections } = req.body;
      
      if (!Array.isArray(connections)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid import data: connections must be an array',
          timestamp: new Date().toISOString()
        });
      }

      const results = [];
      let successCount = 0;
      let errorCount = 0;

      for (const connData of connections) {
        try {
          // Create connection object
          const connection = new DatabaseConnection({
            ...connData,
            id: null, // Remove ID for new import
            createdBy: req.user?.id || 'import',
            createdAt: new Date(),
            updatedAt: new Date()
          });

          // Import connection
          const importedConnection = await this.repository.create(connection);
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

      res.status(200).json({
        success: true,
        message: 'Import completed',
        data: {
          results,
          summary: {
            total: connections.length,
            success: successCount,
            error: errorCount
          }
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('❌ Import connections error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to import connections',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }
}

module.exports = DatabaseConnectionController;
