/**
 * Database Connection Model
 * 
 * This model represents a database connection configuration stored in the database.
 * It includes all necessary fields for connecting to various database types.
 */

class DatabaseConnection {
  constructor(data = {}) {
    this.id = data.id || null;
    this.name = data.name || '';
    this.type = data.type || 'postgres'; // postgres, mysql, mssql, mongodb
    this.host = data.host || 'localhost';
    this.port = data.port || 5432;
    this.database = data.database || '';
    this.username = data.username || '';
    this.password = data.password || '';
    this.ssl = data.ssl || false;
    this.connectionTimeout = data.connectionTimeout || 10000;
    this.maxConnections = data.maxConnections || 10;
    this.active = data.active || false;
    this.lastConnected = data.lastConnected || null;
    this.lastQuery = data.lastQuery || null;
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.createdBy = data.createdBy || 'system';
    this.description = data.description || '';
    this.tags = data.tags || [];
    this.encrypted = data.encrypted || false;
  }

  /**
   * Validate the connection data
   * @returns {Object} Validation result with isValid and errors
   */
  validate() {
    const errors = [];

    if (!this.name || this.name.trim() === '') {
      errors.push('Connection name is required');
    }

    if (!this.type || !['postgres', 'mysql', 'mssql', 'mongodb'].includes(this.type)) {
      errors.push('Valid database type is required');
    }

    if (!this.host || this.host.trim() === '') {
      errors.push('Host is required');
    }

    if (!this.port || isNaN(this.port) || this.port < 1 || this.port > 65535) {
      errors.push('Valid port number is required');
    }

    if (this.type !== 'mongodb' && (!this.database || this.database.trim() === '')) {
      errors.push('Database name is required');
    }

    if (this.type !== 'mongodb' && (!this.username || this.username.trim() === '')) {
      errors.push('Username is required');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get the default port for the database type
   * @returns {number} Default port
   */
  getDefaultPort() {
    const defaultPorts = {
      postgres: 5432,
      mysql: 3306,
      mssql: 1433,
      mongodb: 27017
    };
    return defaultPorts[this.type] || 5432;
  }

  /**
   * Convert to plain object for database storage
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      host: this.host,
      port: this.port,
      database: this.database,
      username: this.username,
      password: this.password,
      ssl: this.ssl,
      connectionTimeout: this.connectionTimeout,
      maxConnections: this.maxConnections,
      active: this.active,
      lastConnected: this.lastConnected,
      lastQuery: this.lastQuery,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      createdBy: this.createdBy,
      description: this.description,
      tags: this.tags,
      encrypted: this.encrypted
    };
  }

  /**
   * Create from plain object
   * @param {Object} data - Plain object data
   * @returns {DatabaseConnection} New instance
   */
  static fromJSON(data) {
    return new DatabaseConnection(data);
  }

  /**
   * Create from database row
   * @param {Object} row - Database row data
   * @returns {DatabaseConnection} New instance
   */
  static fromDatabaseRow(row) {
    return new DatabaseConnection({
      id: row.id,
      name: row.name,
      type: row.type,
      host: row.host,
      port: row.port,
      database: row.database,
      username: row.username,
      password: row.password,
      ssl: row.ssl,
      connectionTimeout: row.connection_timeout,
      maxConnections: row.max_connections,
      active: row.active,
      lastConnected: row.last_connected,
      lastQuery: row.last_query,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
      description: row.description,
      tags: row.tags ? JSON.parse(row.tags) : [],
      encrypted: row.encrypted
    });
  }

  /**
   * Get connection string for the database type
   * @returns {string} Connection string
   */
  getConnectionString() {
    switch (this.type) {
      case 'postgres':
        return `postgresql://${this.username}:${this.password}@${this.host}:${this.port}/${this.database}`;
      case 'mysql':
        return `mysql://${this.username}:${this.password}@${this.host}:${this.port}/${this.database}`;
      case 'mssql':
        return `mssql://${this.username}:${this.password}@${this.host}:${this.port}/${this.database}`;
      case 'mongodb':
        return `mongodb://${this.username}:${this.password}@${this.host}:${this.port}/${this.database}`;
      default:
        return '';
    }
  }

  /**
   * Get connection config object for database drivers
   * @returns {Object} Connection configuration
   */
  getConnectionConfig() {
    const baseConfig = {
      host: this.host,
      port: this.port,
      user: this.username,
      password: this.password,
      database: this.database,
      ssl: this.ssl,
      connectionTimeout: this.connectionTimeout,
      maxConnections: this.maxConnections
    };

    // Add type-specific configurations
    switch (this.type) {
      case 'mssql':
        return {
          ...baseConfig,
          server: this.host, // MSSQL uses 'server' instead of 'host'
          options: {
            encrypt: false,
            trustServerCertificate: true,
            enableArithAbort: true
          }
        };
      case 'mongodb':
        return {
          uri: this.getConnectionString(),
          options: {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            maxPoolSize: this.maxConnections
          }
        };
      default:
        return baseConfig;
    }
  }
}

module.exports = DatabaseConnection;
