/**
 * Database Connection Repository
 * 
 * This repository handles all database operations for database connections
 * including CRUD operations and database-specific queries.
 */

const DatabaseConnection = require('../models/DatabaseConnection');
const crypto = require('crypto');

class DatabaseConnectionRepository {
  constructor(database) {
    this.database = database;
    this.tableName = 'database_connections';
  }

  /**
   * Initialize the database table if it doesn't exist
   * @returns {Promise<boolean>} Success status
   */
  async initializeTable() {
    try {
      const createTableSQL = `
        IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='${this.tableName}' AND xtype='U')
        CREATE TABLE ${this.tableName} (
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

      await this.database.query(createTableSQL);
      console.log(`✅ Database connections table initialized: ${this.tableName}`);

      // Create indexes if they don't exist
      const createIndexesSQL = `
        IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_db_connections_type')
        CREATE INDEX idx_db_connections_type ON ${this.tableName}(type);
        
        IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_db_connections_active')
        CREATE INDEX idx_db_connections_active ON ${this.tableName}(active);
        
        IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'idx_db_connections_created_by')
        CREATE INDEX idx_db_connections_created_by ON ${this.tableName}(created_by);
      `;

      await this.database.query(createIndexesSQL);
      console.log(`✅ Database connections indexes created successfully`);

      return true;
    } catch (error) {
      console.error('❌ Failed to initialize database connections table:', error);
      return false;
    }
  }

  /**
   * Create a new database connection
   * @param {DatabaseConnection} connection - Connection object
   * @returns {Promise<DatabaseConnection>} Created connection
   */
  async create(connection) {
    try {
      // Validate connection data
      const validation = connection.validate();
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // Encrypt password if not already encrypted
      let encryptedPassword = connection.password;
      if (!connection.encrypted) {
        encryptedPassword = this.encryptPassword(connection.password);
      }

      const insertSQL = `
        INSERT INTO ${this.tableName} (
          name, type, host, port, [database], username, password, ssl,
          connection_timeout, max_connections, active, description, tags, encrypted
        ) VALUES (@name, @type, @host, @port, @database, @username, @password, @ssl,
          @connectionTimeout, @maxConnections, @active, @description, @tags, @encrypted);
        SELECT SCOPE_IDENTITY() AS id;
      `;

      const values = {
        name: connection.name,
        type: connection.type,
        host: connection.host,
        port: connection.port,
        database: connection.database,
        username: connection.username,
        password: encryptedPassword,
        ssl: connection.ssl ? 1 : 0,
        connectionTimeout: connection.connectionTimeout,
        maxConnections: connection.maxConnections,
        active: connection.active ? 1 : 0,
        description: connection.description,
        tags: JSON.stringify(connection.tags),
        encrypted: 1 // Mark as encrypted
      };

      const result = await this.database.query(insertSQL, values);
      const id = result.recordset[0].id;
      
      // Fetch the created connection
      const fetchSQL = `SELECT * FROM ${this.tableName} WHERE id = @id`;
      const fetchResult = await this.database.query(fetchSQL, { id: id });
      const createdConnection = DatabaseConnection.fromDatabaseRow(fetchResult.recordset[0]);
      
      console.log(`✅ Database connection created: ${connection.name}`);
      return createdConnection;
    } catch (error) {
      console.error('❌ Failed to create database connection:', error);
      throw error;
    }
  }

  /**
   * Get all database connections
   * @param {Object} options - Query options
   * @returns {Promise<DatabaseConnection[]>} Array of connections
   */
  async findAll(options = {}) {
    try {
      let sql = `SELECT * FROM ${this.tableName}`;
      const params = {};
      let hasWhere = false;

      // Add filters
      if (options.type) {
        sql += ` WHERE type = @type`;
        params.type = options.type;
        hasWhere = true;
      }

      if (options.active !== undefined) {
        const whereClause = hasWhere ? 'AND' : 'WHERE';
        sql += ` ${whereClause} active = @active`;
        params.active = options.active ? 1 : 0;
        hasWhere = true;
      }

      if (options.createdBy) {
        const whereClause = hasWhere ? 'AND' : 'WHERE';
        sql += ` ${whereClause} created_by = @createdBy`;
        params.createdBy = options.createdBy;
        hasWhere = true;
      }

      // Add ordering
      sql += ` ORDER BY ${options.orderBy || 'created_at'} ${options.order || 'DESC'}`;

      // Add pagination for MS SQL Server
      if (options.limit) {
        sql = `SELECT TOP ${options.limit} * FROM (${sql}) AS paginated`;
      }

      const result = await this.database.query(sql, params);
      const connections = result.recordset.map(row => DatabaseConnection.fromDatabaseRow(row));
      
      // Decrypt passwords for return
      connections.forEach(conn => {
        if (conn.encrypted) {
          try {
            conn.password = this.decryptPassword(conn.password);
          } catch (error) {
            console.warn(`Failed to decrypt password for connection ${conn.id}:`, error);
          }
        }
      });

      return connections;
    } catch (error) {
      console.error('❌ Failed to get database connections:', error);
      throw error;
    }
  }

  /**
   * Get database connection by ID
   * @param {number} id - Connection ID
   * @returns {Promise<DatabaseConnection|null>} Connection object or null
   */
  async findById(id) {
    try {
      const sql = `SELECT * FROM ${this.tableName} WHERE id = @id`;
      const result = await this.database.query(sql, { id: id });

      if (result.recordset.length === 0) {
        return null;
      }

      const connection = DatabaseConnection.fromDatabaseRow(result.recordset[0]);
      
      // Decrypt password if encrypted
      if (connection.encrypted) {
        connection.password = this.decryptPassword(connection.password);
      }

      return connection;
    } catch (error) {
      console.error('❌ Failed to fetch database connection by ID:', error);
      throw error;
    }
  }

  /**
   * Get database connection by name
   * @param {string} name - Connection name
   * @returns {Promise<DatabaseConnection|null>} Connection object or null
   */
  async findByName(name) {
    try {
      const sql = `SELECT * FROM ${this.tableName} WHERE name = @name`;
      const result = await this.database.query(sql, { name: name });

      if (result.recordset.length === 0) {
        return null;
      }

      const connection = DatabaseConnection.fromDatabaseRow(result.recordset[0]);
      
      // Decrypt password if encrypted
      if (connection.encrypted) {
        connection.password = this.decryptPassword(connection.password);
      }

      return connection;
    } catch (error) {
      console.error('❌ Failed to fetch database connection by name:', error);
      throw error;
    }
  }

  /**
   * Update database connection
   * @param {number} id - Connection ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async update(id, updates) {
    try {
      // Get existing connection
      const existingConnection = await this.findById(id);
      if (!existingConnection) {
        throw new Error(`Database connection with ID ${id} not found`);
      }

      // Merge updates with existing data
      const updatedConnection = new DatabaseConnection({
        ...existingConnection,
        ...updates,
        id: existingConnection.id, // Preserve ID
        updatedAt: new Date()
      });

      // Validate updated connection
      const validation = updatedConnection.validate();
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // Handle password encryption
      let passwordField = existingConnection.password;
      if (updates.password && updates.password !== existingConnection.password) {
        passwordField = this.encryptPassword(updates.password);
      }

      const updateSQL = `
        UPDATE ${this.tableName} SET
          name = @name, type = @type, host = @host, port = @port, [database] = @database,
          username = @username, password = @password, ssl = @ssl, connection_timeout = @connectionTimeout,
          max_connections = @maxConnections, active = @active, description = @description, tags = @tags,
          updated_at = @updatedAt
        WHERE id = @id
      `;

      const values = {
        name: updatedConnection.name,
        type: updatedConnection.type,
        host: updatedConnection.host,
        port: updatedConnection.port,
        database: updatedConnection.database,
        username: updatedConnection.username,
        password: passwordField,
        ssl: updatedConnection.ssl,
        connectionTimeout: updatedConnection.connectionTimeout,
        maxConnections: updatedConnection.maxConnections,
        active: updatedConnection.active,
        description: updatedConnection.description,
        tags: JSON.stringify(updatedConnection.tags),
        updatedAt: updatedConnection.updatedAt,
        id: id
      };

      await this.database.query(updateSQL, values);
      
      // Fetch the updated connection
      const updated = await this.findById(id);
      if (!updated) {
        throw new Error('Failed to fetch updated connection');
      }
      
      console.log(`✅ Database connection updated: ${updated.name}`);
      return updated;
    } catch (error) {
      console.error('❌ Failed to update database connection:', error);
      throw error;
    }
  }

  /**
   * Delete database connection
   * @param {number} id - Connection ID
   * @returns {Promise<boolean>} Success status
   */
  async delete(id) {
    try {
      const sql = `DELETE FROM ${this.tableName} WHERE id = @id`;
      const result = await this.database.query(sql, { id: id });

      if (result.rowsAffected[0] === 0) {
        throw new Error(`Database connection with ID ${id} not found`);
      }

      console.log(`✅ Database connection deleted: ID ${id}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to delete database connection:', error);
      throw error;
    }
  }

  /**
   * Activate a database connection
   * @param {number} id - Connection ID
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async activate(id) {
    try {
      const sql = `
        UPDATE ${this.tableName} 
        SET active = 1, last_connected = GETDATE(), updated_at = GETDATE()
        WHERE id = @id
      `;
      
      await this.database.query(sql, { id: id });
      
      // Fetch the updated connection
      const connection = await this.findById(id);
      if (!connection) {
        throw new Error(`Database connection with ID ${id} not found`);
      }

      console.log(`✅ Database connection activated: ${connection.name}`);
      return connection;
    } catch (error) {
      console.error('❌ Failed to activate database connection:', error);
      throw error;
    }
  }

  /**
   * Deactivate a database connection
   * @param {number} id - Connection ID
   * @returns {Promise<DatabaseConnection>} Updated connection
   */
  async deactivate(id) {
    try {
      const sql = `
        UPDATE ${this.tableName} 
        SET active = 0, updated_at = GETDATE()
        WHERE id = @id
      `;
      
      await this.database.query(sql, { id: id });
      
      // Fetch the updated connection
      const connection = await this.findById(id);
      if (!connection) {
        throw new Error(`Database connection with ID ${id} not found`);
      }

      console.log(`✅ Database connection deactivated: ${connection.name}`);
      return connection;
    } catch (error) {
      console.error('❌ Failed to deactivate database connection:', error);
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
      const sql = `
        UPDATE ${this.tableName} 
        SET last_query = @query, updated_at = GETDATE()
        WHERE id = @id
      `;
      
      await this.database.query(sql, { query: query, id: id });
      
      // Fetch the updated connection
      const connection = await this.findById(id);
      if (!connection) {
        throw new Error(`Database connection with ID ${id} not found`);
      }

      return connection;
    } catch (error) {
      console.error('❌ Failed to update last query:', error);
      throw error;
    }
  }

  /**
   * Get connection statistics
   * @returns {Promise<Object>} Statistics object
   */
  async getStatistics() {
    try {
      const sql = `
        SELECT 
          COUNT(*) as total_connections,
          COUNT(CASE WHEN active = 1 THEN 1 END) as active_connections,
          COUNT(CASE WHEN type = 'postgres' THEN 1 END) as postgres_count,
          COUNT(CASE WHEN type = 'mysql' THEN 1 END) as mysql_count,
          COUNT(CASE WHEN type = 'mssql' THEN 1 END) as mssql_count,
          COUNT(CASE WHEN type = 'mongodb' THEN 1 END) as mongodb_count,
          COUNT(CASE WHEN created_at >= DATEADD(day, -7, GETDATE()) THEN 1 END) as recent_connections
        FROM ${this.tableName}
      `;

      const result = await this.database.query(sql);
      return result.recordset[0];
    } catch (error) {
      console.error('❌ Failed to get connection statistics:', error);
      throw error;
    }
  }

  /**
   * Search connections by name or description
   * @param {string} searchTerm - Search term
   * @returns {Promise<DatabaseConnection[]>} Matching connections
   */
  async search(searchTerm) {
    try {
      const sql = `
        SELECT * FROM ${this.tableName} 
        WHERE name LIKE @searchTerm OR description LIKE @searchTerm
        ORDER BY name
      `;
      
      const result = await this.database.query(sql, { searchTerm: `%${searchTerm}%` });
      const connections = result.recordset.map(row => DatabaseConnection.fromDatabaseRow(row));
      
      // Decrypt passwords for return
      connections.forEach(conn => {
        if (conn.encrypted) {
          try {
            conn.password = this.decryptPassword(conn.password);
          } catch (error) {
            console.warn(`Failed to decrypt password for connection ${conn.id}:`, error);
          }
        }
      });

      return connections;
    } catch (error) {
      console.error('❌ Failed to search connections:', error);
      throw error;
    }
  }

  /**
   * Encrypt password using AES-256
   * @param {string} password - Plain text password
   * @returns {string} Encrypted password
   */
  encryptPassword(password) {
    try {
      const algorithm = 'aes-256-cbc';
      const key = crypto.scryptSync(process.env.ENCRYPTION_KEY || 'default-key', 'salt', 32);
      const iv = crypto.randomBytes(16);
      
      const cipher = crypto.createCipheriv(algorithm, key, iv);
      let encrypted = cipher.update(password, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      return iv.toString('hex') + ':' + encrypted;
    } catch (error) {
      console.error('❌ Failed to encrypt password:', error);
      return password; // Return original if encryption fails
    }
  }

  /**
   * Decrypt password using AES-256
   * @param {string} encryptedPassword - Encrypted password
   * @returns {string} Decrypted password
   */
  decryptPassword(encryptedPassword) {
    try {
      if (!encryptedPassword || !encryptedPassword.includes(':')) {
        return encryptedPassword; // Not encrypted
      }

      const algorithm = 'aes-256-cbc';
      const key = crypto.scryptSync(process.env.ENCRYPTION_KEY || 'default-key', 'salt', 32);
      
      const parts = encryptedPassword.split(':');
      const iv = Buffer.from(parts[0], 'hex');
      const encrypted = parts[1];
      
      const decipher = crypto.createDecipheriv(algorithm, key, iv);
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('❌ Failed to decrypt password:', error);
      return encryptedPassword; // Return encrypted if decryption fails
    }
  }
}

module.exports = DatabaseConnectionRepository;
