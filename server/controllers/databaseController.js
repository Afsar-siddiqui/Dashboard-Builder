/**
 * Database Controller
 * 
 * This controller handles all database-related operations including
 * connection management, query execution, and schema discovery.
 */

const connectionManager = require('../database/connectionManager');
const DatabaseConnection = require('../models/DatabaseConnection');

class DatabaseController {
  constructor() {
    this.connections = new Map();
    this.loadMockData();
  }

  /**
   * Load mock data for development
   */
  loadMockData() {
    const mockConnections = [
      new DatabaseConnection({
        id: 'conn_1',
        name: 'Local PostgreSQL',
        type: 'postgres',
        host: 'localhost',
        port: 5432,
        database: 'dashboard_builder',
        username: 'postgres',
        password: 'password',
        ssl: false,
        active: true,
        lastConnected: new Date().toISOString(),
        lastQuery: 'SELECT * FROM users LIMIT 10'
      }),
      new DatabaseConnection({
        id: 'conn_2',
        name: 'Production MySQL',
        type: 'mysql',
        host: 'prod-db.company.com',
        port: 3306,
        database: 'analytics',
        username: 'analytics_user',
        password: 'password',
        ssl: true,
        active: false,
        lastConnected: new Date(Date.now() - 172800000).toISOString(),
        lastQuery: 'SELECT COUNT(*) FROM sales'
      })
    ];

    mockConnections.forEach(conn => {
      this.connections.set(conn.id, conn);
    });
  }

  /**
   * Test database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async testConnection(req, res) {
    const started = Date.now();
    const { kind, host, port, user, password, database, ssl } = req.body;

    try {
      if (!kind) {
        return res.status(400).json({
          success: false,
          error: 'Database type (kind) is required'
        });
      }

      // Log connection attempt
      console.log('Database connection attempt:', {
        kind,
        host,
        port,
        database,
        timestamp: new Date().toISOString(),
        ip: req.ip
      });

      const config = {
        host: host || 'localhost',
        server: host || 'localhost', // Add server property for MSSQL compatibility
        port: port || this.getDefaultPort(kind),
        user,
        password,
        database,
        ssl: ssl || false,
        // MSSQL specific options
        encrypt: kind === 'mssql' ? false : undefined,
        trustServerCertificate: kind === 'mssql' ? true : undefined,
        enableArithAbort: kind === 'mssql' ? true : undefined
      };

      const isConnected = await connectionManager.testConnection(kind, config);

      if (isConnected) {
        console.log('Database connection successful:', {
          kind,
          host,
          database,
          elapsedMs: Date.now() - started,
          timestamp: new Date().toISOString()
        });

        res.json({
          success: true,
          message: 'Connected successfully',
          elapsedMs: Date.now() - started
        });
      } else {
        throw new Error('Connection test failed');
      }

    } catch (error) {
      console.error('Database connection failed:', {
        kind,
        host,
        database,
        error: error.message,
        elapsedMs: Date.now() - started,
        timestamp: new Date().toISOString()
      });

      res.status(500).json({
        success: false,
        error: error.message || 'Connection failed',
        elapsedMs: Date.now() - started
      });
    }
  }

  /**
   * Create new database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async createConnection(req, res) {
    try {
      const connectionData = req.body;
      const connection = new DatabaseConnection(connectionData);

      // Validate connection data
      const validation = connection.validate();
      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validation.errors
        });
      }

      // Store connection
      this.connections.set(connection.id, connection);

      console.log('Database connection created:', {
        id: connection.id,
        name: connection.name,
        type: connection.type,
        host: connection.host,
        database: connection.database
      });

      res.status(201).json({
        success: true,
        data: connection.toJSON(),
        message: 'Database connection created successfully'
      });

    } catch (error) {
      console.error('Failed to create database connection:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to create database connection'
      });
    }
  }

  /**
   * Get all database connections
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getConnections(req, res) {
    try {
      const connections = Array.from(this.connections.values()).map(conn => conn.toJSON());

      res.json({
        success: true,
        data: connections,
        total: connections.length
      });

    } catch (error) {
      console.error('Failed to get database connections:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get database connections'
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
      const { connectionId } = req.params;
      const connection = this.connections.get(connectionId);

      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Database connection not found'
        });
      }

      res.json({
        success: true,
        data: connection.toJSON()
      });

    } catch (error) {
      console.error('Failed to get database connection:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get database connection'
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
      const { connectionId } = req.params;
      const updateData = req.body;
      const connection = this.connections.get(connectionId);

      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Database connection not found'
        });
      }

      // Update connection
      connection.update(updateData);

      // Validate updated connection
      const validation = connection.validate();
      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed after update',
          details: validation.errors
        });
      }

      console.log('Database connection updated:', {
        id: connection.id,
        name: connection.name,
        type: connection.type
      });

      res.json({
        success: true,
        data: connection.toJSON(),
        message: 'Database connection updated successfully'
      });

    } catch (error) {
      console.error('Failed to update database connection:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update database connection'
      });
    }
  }

  /**
   * Delete database connection
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async deleteConnection(req, res) {
    try {
      const { connectionId } = req.params;
      const connection = this.connections.get(connectionId);

      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Database connection not found'
        });
      }

      // Remove connection
      this.connections.delete(connectionId);

      console.log('Database connection deleted:', {
        id: connection.id,
        name: connection.name,
        type: connection.type
      });

      res.json({
        success: true,
        message: 'Database connection deleted successfully'
      });

    } catch (error) {
      console.error('Failed to delete database connection:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to delete database connection'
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
      const { connectionId } = req.params;
      const connection = this.connections.get(connectionId);

      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Database connection not found'
        });
      }

      // Deactivate all other connections of the same type
      for (const [id, conn] of this.connections.entries()) {
        if (conn.type === connection.type && id !== connectionId) {
          conn.deactivate();
        }
      }

      // Activate this connection
      connection.activate();

      console.log('Database connection activated:', {
        id: connection.id,
        name: connection.name,
        type: connection.type
      });

      res.json({
        success: true,
        data: connection.toJSON(),
        message: 'Database connection activated successfully'
      });

    } catch (error) {
      console.error('Failed to activate database connection:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to activate database connection'
      });
    }
  }

  /**
   * Execute database query
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async executeQuery(req, res) {
    const started = Date.now();
    const { connectionId, query, connection } = req.body;

    try {
      if (!connection || !query) {
        return res.status(400).json({
          success: false,
          error: 'Connection and query are required'
        });
      }

      // Log query execution attempt
      console.log('Query execution attempt:', {
        connectionId,
        database: connection.database,
        kind: connection.kind,
        queryLength: query.length,
        timestamp: new Date().toISOString(),
        ip: req.ip
      });

      // Get connection from pool
      const connectionInfo = await connectionManager.getConnection(
        connection.kind,
        connection
      );

      try {
        let result;
        const { connection: dbConnection, kind } = connectionInfo;

        // Execute query based on database type
        switch (kind) {
          case 'postgres':
            const pgResult = await dbConnection.query(query);
            result = {
              success: true,
              data: pgResult.rows,
              columns: pgResult.fields?.map(f => f.name) || [],
              rowCount: pgResult.rowCount,
              executionTime: Date.now() - started
            };
            break;

          case 'mysql':
            const [mysqlRows, mysqlFields] = await dbConnection.execute(query);
            result = {
              success: true,
              data: mysqlRows,
              columns: mysqlFields?.map(f => f.name) || [],
              rowCount: Array.isArray(mysqlRows) ? mysqlRows.length : 0,
              executionTime: Date.now() - started
            };
            break;

          case 'mssql':
            const mssqlResult = await dbConnection.request().query(query);
            result = {
              success: true,
              data: mssqlResult.recordset,
              columns: mssqlResult.recordset.length > 0 ? Object.keys(mssqlResult.recordset[0]) : [],
              rowCount: mssqlResult.rowsAffected[0],
              executionTime: Date.now() - started
            };
            break;

          default:
            throw new Error(`Unsupported database type: ${kind}`);
        }

        // Log successful query execution
        console.log('Query execution successful:', {
          connectionId,
          database: connection.database,
          kind: connection.kind,
          rowCount: result.rowCount,
          executionTime: result.executionTime,
          timestamp: new Date().toISOString()
        });

        res.json(result);

      } finally {
        // Release connection back to pool
        await connectionManager.releaseConnection(connectionInfo);
      }

    } catch (error) {
      console.error('Query execution failed:', {
        connectionId,
        database: connection?.database,
        kind: connection?.kind,
        error: error.message,
        executionTime: Date.now() - started,
        timestamp: new Date().toISOString()
      });

      res.status(500).json({
        success: false,
        error: error.message || 'Query execution failed',
        executionTime: Date.now() - started
      });
    }
  }

  /**
   * Get database schema
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getSchema(req, res) {
    try {
      const { connectionId } = req.params;
      const { connection } = req.query;

      if (!connection) {
        return res.status(400).json({
          success: false,
          error: 'Connection details are required'
        });
      }

      const conn = JSON.parse(connection);
      let schema;

      // Get connection from pool
      const connectionInfo = await connectionManager.getConnection(
        conn.kind,
        conn
      );

      try {
        const { connection: dbConnection, kind } = connectionInfo;

        switch (kind) {
          case 'postgres':
            schema = await this.getPostgresSchema(dbConnection);
            break;
          case 'mysql':
            schema = await this.getMySQLSchema(dbConnection);
            break;
          case 'mssql':
            schema = await this.getMSSQLSchema(dbConnection);
            break;
          default:
            throw new Error(`Unsupported database type: ${kind}`);
        }

        res.json(schema);

      } finally {
        await connectionManager.releaseConnection(connectionInfo);
      }

    } catch (error) {
      console.error('Failed to get database schema:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get database schema'
      });
    }
  }

  /**
   * Get PostgreSQL schema
   * @param {Object} connection - Database connection
   * @returns {Object} Schema information
   */
  async getPostgresSchema(connection) {
    // Implementation for PostgreSQL schema discovery
    // This would include queries to information_schema
    return { tables: [], views: [], procedures: [] };
  }

  /**
   * Get MySQL schema
   * @param {Object} connection - Database connection
   * @returns {Object} Schema information
   */
  async getMySQLSchema(connection) {
    // Implementation for MySQL schema discovery
    return { tables: [], views: [], procedures: [] };
  }

  /**
   * Get SQL Server schema
   * @param {Object} connection - Database connection
   * @returns {Object} Schema information
   */
  async getMSSQLSchema(connection) {
    // Implementation for SQL Server schema discovery
    return { tables: [], views: [], procedures: [] };
  }

  /**
   * Get default port for database type
   * @param {string} kind - Database type
   * @returns {number} Default port
   */
  getDefaultPort(kind) {
    const defaultPorts = {
      postgres: 5432,
      mysql: 3306,
      mssql: 1433,
      mongodb: 27017
    };
    return defaultPorts[kind] || 5432;
  }
}

module.exports = new DatabaseController();
