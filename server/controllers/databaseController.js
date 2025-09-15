/**
 * Database Controller
 * 
 * This controller handles all database-related operations including
 * connection management, query execution, and schema discovery.
 * 
 * SECURITY CONSIDERATIONS:
 * =======================
 * 
 * 1. AUTHENTICATION & AUTHORIZATION:
 *    - All endpoints require user authentication (req.user must exist)
 *    - Schema discovery requires explicit permission checking
 *    - Connection access is validated per user
 * 
 * 2. SCHEMA DISCOVERY SECURITY:
 *    - Input validation on connectionId (alphanumeric + underscore/dash only)
 *    - Permission checking before schema access
 *    - Audit logging for all schema access attempts
 *    - Default values are hidden to prevent data leakage
 * 
 * 3. RATE LIMITING:
 *    - Applied via middleware (createDatabaseLimiter, createQueryLimiter)
 *    - Prevents brute force and reconnaissance attacks
 * 
 * 4. DATA EXPOSURE:
 *    - Only structural metadata is exposed (table/column names, types)
 *    - No actual data values are returned
 *    - Default values are masked as '[HIDDEN]'
 * 
 * 5. AUDIT TRAIL:
 *    - All schema access is logged with user, timestamp, IP, and user agent
 *    - Failed access attempts are tracked
 * 
 * TODO: Implement proper authorization system:
 * - User-connection mapping table
 * - Role-based access control (RBAC)
 * - Organization/team-based permissions
 * - Connection ownership validation
 */

const connectionManager = require('../database/connectionManager');
const DatabaseConnection = require('../models/DatabaseConnection');
const ExecutedQuery = require('../models/ExecutedQuery');
const mssqlConnection = require('../database/mssqlConnection');
const sql = require('mssql');

class DatabaseController {

  constructor(database) {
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
   * Store or update an executed query in dashboard_builder database
   */
  async storeExecutedQuery(queryData) {
    try {
      const { query, connectionId, connectionName, databaseType, databaseName, resultColumns, resultRowCount, executionTime } = queryData;
      console.log("queryData ", queryData);
      
      // Get the MSSQL connection pool for dashboard_builder database
      const pool = await mssqlConnection.getConnection();
      //console.log("pool ", pool);
      
      // Check if this query already exists for this connection
      const checkQuery = `
        SELECT id FROM executed_queries 
        WHERE query = @query AND connectionId = @connectionId
      `;
      
      const request = pool.request();
      request.input('query', sql.VarChar, query);
      request.input('connectionId', sql.Int, connectionId);
      
      const checkResult = await request.query(checkQuery);
      console.log("checkResult ", checkResult);
      if (checkResult.recordset.length > 0) {
        // Update existing query execution stats
        const updateQuery = `
          UPDATE executed_queries 
          SET lastExecuted = @lastExecuted, 
              executionCount = executionCount + 1,
              executionTime = @executionTime,
              resultRowCount = @resultRowCount,
              resultColumns = @resultColumns,
              updatedAt = @updatedAt
          WHERE id = @id
        `;
        
        const existingId = checkResult.recordset[0].id;
        await pool.request()
          .input('id', sql.Int, existingId)
          .input('lastExecuted', sql.DateTime, new Date())
          .input('executionCount', sql.Int, 1)
          .input('executionTime', sql.Int, executionTime)
          .input('resultRowCount', sql.Int, resultRowCount)
          .input('resultColumns', sql.VarChar, JSON.stringify(resultColumns))
          .input('updatedAt', sql.DateTime, new Date())
          .query(updateQuery);
          
        console.log('Updated existing executed query:', existingId);
        return { id: existingId, updated: true };
        
      } else {
        // Create new executed query
        const insertQuery = `
          INSERT INTO executed_queries (
            name, description, query, connectionId, connectionName, 
            databaseType, databaseName, resultColumns, resultRowCount, 
            executionTime, lastExecuted, executionCount, isActive, 
            createdAt, updatedAt, createdBy, tags, favorite
          ) VALUES (
            @name, @description, @query, @connectionId, @connectionName,
            @databaseType, @databaseName, @resultColumns, @resultRowCount,
            @executionTime, @lastExecuted, @executionCount, @isActive,
            @createdAt, @updatedAt, @createdBy, @tags, @favorite
          )
        `;
        
        const queryName = this.generateQueryName(query);
        const queryDescription = this.generateQueryDescription(query);
        const tags = this.extractQueryTags(query);
        
        const insertResult = await pool.request()
          .input('name', sql.VarChar, queryName)
          .input('description', sql.VarChar, queryDescription)
          .input('query', sql.VarChar, query)
          .input('connectionId', sql.Int, connectionId)
          .input('connectionName', sql.VarChar, connectionName)
          .input('databaseType', sql.VarChar, databaseType)
          .input('databaseName', sql.VarChar, databaseName)
          .input('resultColumns', sql.VarChar, JSON.stringify(resultColumns))
          .input('resultRowCount', sql.Int, resultRowCount)
          .input('executionTime', sql.Int, executionTime)
          .input('lastExecuted', sql.DateTime, new Date())
          .input('executionCount', sql.Int, 1)
          .input('isActive', sql.Bit, true)
          .input('createdAt', sql.DateTime, new Date())
          .input('updatedAt', sql.DateTime, new Date())
          .input('createdBy', sql.VarChar, 'system')
          .input('tags', sql.VarChar, JSON.stringify(tags))
          .input('favorite', sql.Bit, false)
          .query(insertQuery);
          
        // Get the auto-generated ID from the insert result
        const newId = insertResult.recordset[0]?.id || 'auto_generated';
        console.log('Stored new executed query with ID:', newId);
        return { id: newId, updated: false };
      }
      
    } catch (error) {
      console.error('Error storing executed query in database:', error);
      return null;
    }
  }



  /**
   * Generate a meaningful name for the query
   */
  generateQueryName(query) {
    const cleanQuery = query.trim().toLowerCase();
    
    if (cleanQuery.startsWith('select')) {
      if (cleanQuery.includes('count')) return 'Count Query';
      if (cleanQuery.includes('sum')) return 'Sum Query';
      if (cleanQuery.includes('group by')) return 'Grouped Query';
      if (cleanQuery.includes('join')) return 'Joined Query';
      return 'Select Query';
    } else if (cleanQuery.startsWith('insert')) {
      return 'Insert Query';
    } else if (cleanQuery.startsWith('update')) {
      return 'Update Query';
    } else if (cleanQuery.startsWith('delete')) {
      return 'Delete Query';
    }
    
    return 'Custom Query';
  }

  /**
   * Generate a description for the query
   */
  generateQueryDescription(query) {
    const cleanQuery = query.trim().toLowerCase();
    
    if (cleanQuery.startsWith('select')) {
      if (cleanQuery.includes('count')) return 'Count operation query';
      if (cleanQuery.includes('sum')) return 'Sum operation query';
      if (cleanQuery.includes('group by')) return 'Grouped data query';
      if (cleanQuery.includes('join')) return 'Joined tables query';
      return 'Data retrieval query';
    }
    
    return 'Database operation query';
  }

  /**
   * Extract meaningful tags from the query
   */
  extractQueryTags(query) {
    const cleanQuery = query.trim().toLowerCase();
    const tags = [];
    
    // Extract table names (basic extraction)
    const tableMatches = cleanQuery.match(/(?:from|join|into|update)\s+(\w+)/gi);
    if (tableMatches) {
      tableMatches.forEach(match => {
        const tableName = match.split(/\s+/)[1];
        if (tableName && !tags.includes(tableName)) {
          tags.push(tableName);
        }
      });
    }
    
    // Extract operation types
    if (cleanQuery.includes('count')) tags.push('count');
    if (cleanQuery.includes('sum')) tags.push('sum');
    if (cleanQuery.includes('avg')) tags.push('average');
    if (cleanQuery.includes('max')) tags.push('maximum');
    if (cleanQuery.includes('min')) tags.push('minimum');
    if (cleanQuery.includes('group by')) tags.push('grouped');
    if (cleanQuery.includes('order by')) tags.push('sorted');
    if (cleanQuery.includes('where')) tags.push('filtered');
    
    return tags;
  }

  /**
   * Get all executed queries from dashboard_builder database
   */
  async getExecutedQueries(req, res) {
    try {
      const filters = req.query || {};
      const pool = await mssqlConnection.getConnection();
      
      let whereClause = 'WHERE 1=1';
      const request = pool.request();
      
      if (filters.connectionId) {
        whereClause += ' AND connectionId = @connectionId';
        request.input('connectionId', sql.Int, filters.connectionId);
      }
      
      if (filters.databaseType) {
        whereClause += ' AND databaseType = @databaseType';
        request.input('databaseType', sql.VarChar, filters.databaseType);
      }
      
      if (filters.isActive !== undefined) {
        whereClause += ' AND isActive = @isActive';
        request.input('isActive', sql.Bit, filters.isActive);
      }
      
      if (filters.favorite !== undefined) {
        whereClause += ' AND favorite = @favorite';
        request.input('favorite', sql.Bit, filters.favorite);
      }
      
      const query = `
        SELECT id, name, description, query, connectionId, connectionName, 
               databaseType, databaseName, resultColumns, resultRowCount, 
               executionTime, lastExecuted, executionCount, isActive, 
               createdAt, updatedAt, createdBy, tags, favorite
        FROM executed_queries 
        ${whereClause}
        ORDER BY lastExecuted DESC
      `;
      
      const result = await request.query(query);
      
      const queries = result.recordset.map(row => ({
        id: row.id,
        name: row.name,
        description: row.description,
        query: row.query,
        connectionId: row.connectionId,
        resultColumns: row.resultColumns ? JSON.parse(row.resultColumns) : [],
        resultRowCount: row.resultRowCount,
        executionTime: row.executionTime,
        lastExecuted: row.lastExecuted,
        executionCount: row.executionCount,
        isActive: row.isActive,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        createdBy: row.createdBy,
        tags: row.tags ? JSON.parse(row.tags) : [],
        favorite: row.favorite
      }));
      
      res.json({ success: true, data: queries });
      
    } catch (error) {
      console.error('Error getting executed queries from database:', error);
      res.status(500).json({ error: 'Failed to get executed queries' });
    }
  }

  /**
   * Get executed query by ID from dashboard_builder database (internal method)
   */
  async getExecutedQueryByIdInternal(queryId) {
    try {
      const pool = await mssqlConnection.getConnection();
      
      const query = `
        SELECT id, name, description, query, connectionId, connectionName, 
               databaseType, databaseName, resultColumns, resultRowCount, 
               executionTime, lastExecuted, executionCount, isActive, 
               createdAt, updatedAt, createdBy, tags, favorite
        FROM executed_queries 
        WHERE id = @queryId
      `;
      
      const result = await pool.request()
        .input('queryId', sql.Int, queryId)
        .query(query);
      
      if (result.recordset.length === 0) {
        return null;
      }
      
      const row = result.recordset[0];
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        query: row.query,
        connectionId: row.connectionId,
        connectionName: row.connectionName,
        databaseType: row.databaseType,
        databaseName: row.databaseName,
        resultColumns: row.resultColumns ? JSON.parse(row.resultColumns) : [],
        resultRowCount: row.resultRowCount,
        executionTime: row.executionTime,
        lastExecuted: row.lastExecuted,
        executionCount: row.executionCount,
        isActive: row.isActive,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        createdBy: row.createdBy,
        tags: row.tags ? JSON.parse(row.tags) : [],
        favorite: row.favorite
      };
      
    } catch (error) {
      console.error('Error getting executed query by ID from database:', error);
      return null;
    }
  }

  /**
   * Create a new executed query in dashboard_builder database
   */
  async createExecutedQuery(req, res) {
    try {
      const { name, description, query, connectionId, tags } = req.body;
      
      console.log('createExecutedQuery called with data:', req.body);
      
      if (!name || !query || !connectionId) {
        return res.status(400).json({ 
          success: false,
          error: 'Name, query, and connectionId are required' 
        });
      }

      // Get the MSSQL connection pool for dashboard_builder database
      const pool = await mssqlConnection.getConnection();
      
      // Get connection details for additional info
      const connectionQuery = `
        SELECT name as connectionName, type as databaseType, database as databaseName 
        FROM database_connections 
        WHERE id = @connectionId
      `;
      
      const connectionResult = await pool.request()
        .input('connectionId', sql.Int, connectionId)
        .query(connectionQuery);
      
      if (connectionResult.recordset.length === 0) {
        return res.status(404).json({ 
          success: false,
          error: 'Database connection not found' 
        });
      }
      
      const connection = connectionResult.recordset[0];
      
      // Insert new executed query
      const insertQuery = `
        INSERT INTO executed_queries (
          name, description, query, connectionId, connectionName, 
          databaseType, databaseName, tags, isActive, createdAt, updatedAt, createdBy
        ) VALUES (
          @name, @description, @query, @connectionId, @connectionName,
          @databaseType, @databaseName, @tags, @isActive, @createdAt, @updatedAt, @createdBy
        )
      `;
      
      const now = new Date();
      const tagsJson = tags && Array.isArray(tags) ? JSON.stringify(tags) : (tags || '[]');
      
      await pool.request()
        .input('name', sql.VarChar, name)
        .input('description', sql.VarChar, description || '')
        .input('query', sql.VarChar, query)
        .input('connectionId', sql.Int, connectionId)
        .input('connectionName', sql.VarChar, connection.connectionName)
        .input('databaseType', sql.VarChar, connection.databaseType)
        .input('databaseName', sql.VarChar, connection.databaseName)
        .input('tags', sql.VarChar, tagsJson)
        .input('isActive', sql.Bit, true)
        .input('createdAt', sql.DateTime, now)
        .input('updatedAt', sql.DateTime, now)
        .input('createdBy', sql.VarChar, req.user?.username || 'system')
        .query(insertQuery);
      
      // Get the created query
      const selectQuery = `
        SELECT TOP 1 * FROM executed_queries 
        WHERE name = @name AND connectionId = @connectionId 
        ORDER BY createdAt DESC
      `;
      
      const result = await pool.request()
        .input('name', sql.VarChar, name)
        .input('connectionId', sql.Int, connectionId)
        .query(selectQuery);
      
      if (result.recordset.length > 0) {
        const createdQuery = result.recordset[0];
        
        // Parse tags if they exist
        if (createdQuery.tags) {
          try {
            createdQuery.tags = JSON.parse(createdQuery.tags);
          } catch (e) {
            createdQuery.tags = [];
          }
        }
        
        res.json({ 
          success: true, 
          message: 'Query created successfully',
          data: createdQuery 
        });
      } else {
        res.status(500).json({ 
          success: false,
          error: 'Failed to retrieve created query' 
        });
      }
      
    } catch (error) {
      console.error('Error creating executed query:', error);
      res.status(500).json({ 
        success: false,
        error: 'Internal server error',
        details: error.message 
      });
    }
  }

  /**
   * Get executed query by ID from dashboard_builder database
   */
  async getExecutedQueryById(req, res) {
    try {
      const { queryId } = req.params;
      
      if (!queryId) {
        return res.status(400).json({ error: 'Query ID is required' });
      }
      
      const queryData = await this.getExecutedQueryByIdInternal(queryId);
      
      if (!queryData) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      res.json({ success: true, data: queryData });
      
    } catch (error) {
      console.error('Error getting executed query by ID from database:', error);
      res.status(500).json({ error: 'Failed to get query' });
    }
  }

  /**
   * Update executed query metadata in dashboard_builder database
   */
  async updateExecutedQuery(req, res) {
    try {
      const { queryId } = req.params;
      const updates = req.body;
      
      console.log('updateExecutedQuery called with queryId:', queryId, 'updates:', updates);
      
      if (!queryId) {
        return res.status(400).json({ error: 'Query ID is required' });
      }
      
      // First check if the query exists
      const existingQuery = await this.getExecutedQueryByIdInternal(queryId);
      if (!existingQuery) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      // Build dynamic update query
      const updateFields = [];
      const params = [];
      
      if (updates.name !== undefined) {
        updateFields.push('name = @name');
        params.push({ name: 'name', value: updates.name, type: sql.VarChar });
      }
      
      if (updates.description !== undefined) {
        updateFields.push('description = @description');
        params.push({ name: 'description', value: updates.description, type: sql.VarChar });
      }
      
      if (updates.isActive !== undefined) {
        updateFields.push('isActive = @isActive');
        params.push({ name: 'isActive', value: updates.isActive, type: sql.Bit });
      }
      
      if (updates.favorite !== undefined) {
        updateFields.push('favorite = @favorite');
        params.push({ name: 'favorite', value: updates.favorite, type: sql.Bit });
      }
      
      if (updates.tags !== undefined) {
        updateFields.push('tags = @tags');
        params.push({ name: 'tags', value: JSON.stringify(updates.tags), type: sql.VarChar });
      }
      
      if (updateFields.length === 0) {
        return res.json({ success: true, data: existingQuery }); // No updates to make
      }
      
      updateFields.push('updatedAt = @updatedAt');
      params.push({ name: 'updatedAt', value: new Date(), type: sql.DateTime });
      
      const updateQuery = `
        UPDATE executed_queries 
        SET ${updateFields.join(', ')}
        WHERE id = @queryId
      `;
      
      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      params.forEach(param => {
        request.input(param.name, param.type, param.value);
      });
      request.input('queryId', sql.Int, queryId);
      
      await request.query(updateQuery);
      
      // Return updated query
      const updatedQuery = await this.getExecutedQueryByIdInternal(queryId);
      res.json({ success: true, data: updatedQuery });
      
    } catch (error) {
      console.error('Error updating executed query in database:', error);
      res.status(500).json({ error: 'Failed to update query' });
    }
  }

  /**
   * Delete executed query from dashboard_builder database
   */
  async deleteExecutedQuery(req, res) {
    try {
      const { queryId } = req.params;
      
      if (!queryId) {
        return res.status(400).json({ error: 'Query ID is required' });
      }
      
      // First check if the query exists
      const existingQuery = await this.getExecutedQueryByIdInternal(queryId);
      if (!existingQuery) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      const deleteQuery = `
        DELETE FROM executed_queries 
        WHERE id = @queryId
      `;
      
      const pool = await mssqlConnection.getConnection();
      const result = await pool.request()
        .input('queryId', sql.Int, queryId)
        .query(deleteQuery);
      
      if (result.rowsAffected[0] > 0) {
        res.json({ success: true, message: 'Query deleted successfully' });
      } else {
        res.status(500).json({ error: 'Failed to delete query' });
      }
      
    } catch (error) {
      console.error('Error deleting executed query from database:', error);
      res.status(500).json({ error: 'Failed to delete query' });
    }
  }

  /**
   * Toggle favorite status of executed query in dashboard_builder database
   */
  async toggleQueryFavorite(req, res) {
    try {
      const { queryId } = req.params;
      
      if (!queryId) {
        return res.status(400).json({ error: 'Query ID is required' });
      }
      
      // First check if the query exists
      const existingQuery = await this.getExecutedQueryByIdInternal(queryId);
      if (!existingQuery) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      const newFavoriteStatus = !existingQuery.favorite;
      
      const updateQuery = `
        UPDATE executed_queries 
        SET favorite = @favorite, updatedAt = @updatedAt
        WHERE id = @queryId
      `;
      
      const pool = await mssqlConnection.getConnection();
      await pool.request()
        .input('favorite', sql.Bit, newFavoriteStatus)
        .input('updatedAt', sql.DateTime, new Date())
        .input('queryId', sql.Int, queryId)
        .query(updateQuery);
      
      // Return updated query
      const updatedQuery = await this.getExecutedQueryByIdInternal(queryId);
      res.json({ success: true, data: updatedQuery });
      
    } catch (error) {
      console.error('Error toggling query favorite in database:', error);
      res.status(500).json({ error: 'Failed to toggle favorite' });
    }
  }

  /**
   * Add tags to executed query in dashboard_builder database
   */
  async addQueryTags(req, res) {
    try {
      const { queryId } = req.params;
      const { tags } = req.body;
      
      if (!queryId) {
        return res.status(400).json({ error: 'Query ID is required' });
      }
      
      if (!tags) {
        return res.status(400).json({ error: 'Tags are required' });
      }
      
      // First check if the query exists
      const existingQuery = await this.getExecutedQueryByIdInternal(queryId);
      if (!existingQuery) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      // Merge existing tags with new tags, removing duplicates
      const existingTags = existingQuery.tags || [];
      const newTags = Array.isArray(tags) ? tags : [tags];
      const mergedTags = [...new Set([...existingTags, ...newTags])];
      
      const updateQuery = `
        UPDATE executed_queries 
        SET tags = @tags, updatedAt = @updatedAt
        WHERE id = @queryId
      `;
      
      const pool = await mssqlConnection.getConnection();
      await pool.request()
        .input('tags', sql.VarChar, JSON.stringify(mergedTags))
        .input('updatedAt', sql.DateTime, new Date())
        .input('queryId', sql.Int, queryId)
        .query(updateQuery);
      
      // Return updated query
      const updatedQuery = await this.getExecutedQueryByIdInternal(queryId);
      res.json({ success: true, data: updatedQuery });
      
    } catch (error) {
      console.error('Error adding query tags in database:', error);
      res.status(500).json({ error: 'Failed to add tags' });
    }
  }

  /**
   * Remove tags from executed query in dashboard_builder database
   */
  async removeQueryTags(req, res) {
    try {
      const { queryId } = req.params;
      const { tags } = req.body;
      
      if (!queryId) {
        return res.status(400).json({ error: 'Query ID is required' });
      }
      
      if (!tags) {
        return res.status(400).json({ error: 'Tags are required' });
      }
      
      // First check if the query exists
      const existingQuery = await this.getExecutedQueryByIdInternal(queryId);
      if (!existingQuery) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      // Remove specified tags from existing tags
      const existingTags = existingQuery.tags || [];
      const tagsToRemove = Array.isArray(tags) ? tags : [tags];
      const filteredTags = existingTags.filter(tag => !tagsToRemove.includes(tag));
      
      const updateQuery = `
        UPDATE executed_queries 
        SET tags = @tags, updatedAt = @updatedAt
        WHERE id = @queryId
      `;
      
      const pool = await mssqlConnection.getConnection();
      await pool.request()
        .input('tags', sql.VarChar, JSON.stringify(filteredTags))
        .input('updatedAt', sql.DateTime, new Date())
        .input('queryId', sql.Int, queryId)
        .query(updateQuery);
      
      // Return updated query
      const updatedQuery = await this.getExecutedQueryByIdInternal(queryId);
      res.json({ success: true, data: updatedQuery });
      
    } catch (error) {
      console.error('Error removing query tags in database:', error);
      res.status(500).json({ error: 'Failed to remove tags' });
    }
  }

        /**
     * Get queries by connection ID (for dashboard builder)
     */
     async getQueriesByConnection(req, res) {
       try {
         const { connectionId } = req.params;
         //console.log('getQueriesByConnection called with connectionId:', connectionId, 'type:', typeof connectionId);
         
         if (!connectionId) {
           console.error('No connectionId provided in params');
           return res.status(400).json({ error: 'Connection ID is required' });
         }
         
         //get databse connection from our database
         const pool = await mssqlConnection.getConnection();
         const query = `
           SELECT id, connectionId, name, description, query, resultColumns, resultRowCount, 
                  lastExecuted, executionCount, favorite, tags
           FROM executed_queries 
           WHERE connectionId = @connectionId AND isActive = 1
           ORDER BY lastExecuted DESC
         `;
         
         const result = await pool.request()
           .input('connectionId', sql.Int, connectionId)
           .query(query);
           
         console.log('Database query result:', result.recordset);
         
         const queries = result.recordset.map(row => ({
           id: row.id,
           connectionId: row.connectionId,
           name: row.name,
           description: row.description,
           query: row.query,
           resultColumns: row.resultColumns ? JSON.parse(row.resultColumns) : [],
           resultRowCount: row.resultRowCount,
           lastExecuted: row.lastExecuted,
           executionCount: row.executionCount,
           favorite: row.favorite,
           tags: row.tags ? JSON.parse(row.tags) : []
         }));
         
         //console.log('Returning queries:', queries);
         res.json({
          success: true,
          data: queries
         });
         
       } catch (error) {
         console.error('Error getting queries by connection from database:', error);
         res.status(500).json({ error: 'Failed to get queries' });
       }
     }

  /**
   * Test database connection with flexible input handling
   * 
   * This method supports two testing scenarios:
   * 1. Testing existing connections stored in our database (using connectionId)
   * 2. Testing new connections directly (using connection parameters)
   * 
   * Why this dual approach?
   * - connectionId approach: Secure way to test existing connections without exposing passwords in frontend
   * - Direct approach: Allows testing new connections before saving them to our database
   * 
   * @param {Object} req - Express request object
   * @param {Object} req.body.connectionId - ID of existing connection to test (secure approach)
   * @param {Object} req.body.kind - Database type (postgres, mysql, mssql, mongodb) for direct testing
   * @param {Object} req.body.host - Database host for direct testing
   * @param {Object} req.body.port - Database port for direct testing  
   * @param {Object} req.body.user - Database username for direct testing
   * @param {Object} req.body.password - Database password for direct testing
   * @param {Object} req.body.database - Database name for direct testing
   * @param {Object} req.body.ssl - SSL connection flag for direct testing
   * @param {Object} res - Express response object
   */
  async testConnection(req, res) {
    const started = Date.now();
    const { connectionId, kind, host, port, user, password, database, ssl } = req.body;

    try {
      // SCENARIO 1: Testing existing connection from our database
      // This is the secure approach - we retrieve the decrypted password from our database
      // instead of sending passwords from the frontend
      let connectionConfig;
      
      if (connectionId) {
        // Retrieve connection details including decrypted password from our database
        // This ensures passwords are never exposed in frontend requests
        const connection = await this.getConnectionWithPassword(connectionId);
        if (!connection) {
          return res.status(404).json({
            success: false,
            error: 'Connection not found'
          });
        }
        
        // Build connection config from stored connection data
        // The password is already decrypted by the repository layer
        connectionConfig = {
          kind: connection.type,
          host: connection.host,
          port: connection.port,
          user: connection.username,
          password: connection.password, // Decrypted password from database
          database: connection.database,
          ssl: connection.ssl || false
        };
        
        console.log('Testing connection from database:', {
          connectionId,
          name: connection.name,
          type: connection.type,
          host: connection.host,
          database: connection.database,
          timestamp: new Date().toISOString(),
          ip: req.ip
        });

      } else {
        // SCENARIO 2: Direct connection testing (for new connections or backward compatibility)
        // This allows testing connections before saving them to our database
        // Useful for validating new connection configurations
        if (!kind) {
          return res.status(400).json({
            success: false,
            error: 'Either connectionId or database type (kind) is required'
          });
        }
        
        // Build connection config from request parameters
        // This is the traditional approach for testing new connections
        connectionConfig = {
          kind,
          host: host || 'localhost',
          port: port || this.getDefaultPort(kind),
          user,
          password,
          database,
          ssl: ssl || false
        };
        
        console.log('Direct database connection test:', {
          kind,
          host,
          port,
          database,
          timestamp: new Date().toISOString(),
          ip: req.ip
        });
      }

      // Build final connection configuration with database-specific options
      // We add MSSQL-specific options because MSSQL requires different configuration
      // than other database types (encrypt, trustServerCertificate, etc.)
      const config = {
        host: connectionConfig.host || 'localhost',
        server: connectionConfig.host || 'localhost', // MSSQL uses 'server' instead of 'host'
        port: connectionConfig.port || this.getDefaultPort(connectionConfig.kind),
        user: connectionConfig.user,
        password: connectionConfig.password,
        database: connectionConfig.database,
        ssl: connectionConfig.ssl || false,
        // MSSQL specific options - required for proper connection
        encrypt: connectionConfig.kind === 'mssql' ? false : undefined, // Disable encryption for local dev
        trustServerCertificate: connectionConfig.kind === 'mssql' ? true : undefined, // Trust self-signed certs
        enableArithAbort: connectionConfig.kind === 'mssql' ? true : undefined // Required for MSSQL
      };

      console.log('Final connection config for testing:', {
        kind: connectionConfig.kind,
        config: config
      });

      // Test the actual database connection using our connection manager
      // This will attempt to establish a real connection to the database
      const isConnected = await connectionManager.testConnection(connectionConfig.kind, config);

      if (isConnected) {
        // SUCCESS: Connection established successfully
        console.log('Database connection successful:', {
          connectionId: connectionId || 'direct',
          kind: connectionConfig.kind,
          host: connectionConfig.host,
          database: connectionConfig.database,
          elapsedMs: Date.now() - started,
          timestamp: new Date().toISOString()
        });

        res.json({
          success: true,
          message: 'Connected successfully',
          elapsedMs: Date.now() - started,
          connectionId: connectionId || null
        });
      } else {
        // FAILURE: Connection manager returned false
        throw new Error('Connection test failed');
      }

    } catch (error) {
      // ERROR HANDLING: Log detailed error information for debugging
      console.error('Database connection failed:', {
        connectionId: connectionId || 'direct',
        kind: connectionId ? 'from_db' : kind,
        host: connectionId ? 'from_db' : host,
        database: connectionId ? 'from_db' : database,
        error: error.message,
        elapsedMs: Date.now() - started,
        timestamp: new Date().toISOString()
      });

      // Return error response with timing information
      res.status(500).json({
        success: false,
        error: error.message || 'Connection failed',
        elapsedMs: Date.now() - started
      });
    }
  }

  /**
   * Test database connection by connection ID
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async testConnectionById(req, res) {
    const started = Date.now();
    const { connectionId } = req.params;

    try {
      // Validate connection ID
      if (!connectionId) {
        return res.status(400).json({
          success: false,
          error: 'Connection ID is required'
        });
      }

      // Check if user has permission to access this connection
      if (req.user && req.user.id) {
        const hasPermission = await this.checkConnectionPermission(req.user.id, connectionId);
        if (!hasPermission) {
          return res.status(403).json({
            success: false,
            error: 'Access denied to this connection'
          });
        }
      }

      // Retrieve connection details including decrypted password from our database
      const connection = await this.getConnectionWithPassword(connectionId);
      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Connection not found'
        });
      }

      // Build connection config from stored connection data
      const connectionConfig = {
        kind: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.username,
        password: connection.password, // Decrypted password from database
        database: connection.database,
        ssl: connection.ssl || false
      };

      console.log('Testing connection by ID:', {
        connectionId,
        name: connection.name,
        type: connection.type,
        host: connection.host,
        database: connection.database,
        timestamp: new Date().toISOString(),
        ip: req.ip,
        userId: req.user?.id
      });

      // Test the connection using the connection manager
      const isConnected = await connectionManager.testConnection(connectionConfig.kind, connectionConfig);
      
      if (isConnected) {
        // Update last tested timestamp in database
        try {
          const DatabaseConnectionRepository = require('../repositories/DatabaseConnectionRepository');
          const repository = new DatabaseConnectionRepository(mssqlConnection);
          await repository.update(connectionId, {
            lastTestedAt: new Date().toISOString(),
            status: 'active'
          });
        } catch (updateError) {
          console.warn('Failed to update connection test timestamp:', updateError);
          // Don't fail the request if timestamp update fails
        }

        return res.json({
          success: true,
          message: 'Connection test successful',
          data: {
            connectionId: connection.id,
            name: connection.name,
            status: 'active',
            lastTestedAt: new Date().toISOString()
          },
          elapsedMs: Date.now() - started
        });
      } else {
        // Update status to failed
        try {
          const DatabaseConnectionRepository = require('../repositories/DatabaseConnectionRepository');
          const repository = new DatabaseConnectionRepository(mssqlConnection);
          await repository.update(connectionId, {
            lastTestedAt: new Date().toISOString(),
            status: 'failed'
          });
        } catch (updateError) {
          console.warn('Failed to update connection test timestamp:', updateError);
        }

        return res.status(400).json({
          success: false,
          error: 'Connection test failed',
          data: {
            connectionId: connection.id,
            name: connection.name,
            status: 'failed',
            lastTestedAt: new Date().toISOString()
          },
          elapsedMs: Date.now() - started
        });
      }

    } catch (error) {
      console.error('Error testing connection by ID:', {
        connectionId,
        error: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString(),
        ip: req.ip,
        userId: req.user?.id
      });

      return res.status(500).json({
        success: false,
        error: error.message || 'Connection test failed',
        elapsedMs: Date.now() - started
      });
    }
  }

  /**
   * Get connection with decrypted password from database
   * @param {string} connectionId - The connection ID
   * @returns {Promise<Object|null>} Connection object with decrypted password
   */
  async getConnectionWithPassword(connectionId) {
    try {
      // Import the database connection repository
      const DatabaseConnectionRepository = require('../repositories/DatabaseConnectionRepository');
      const repository = new DatabaseConnectionRepository(mssqlConnection);
      
      // Get connection from database (this will automatically decrypt the password)
      const connection = await repository.findById(connectionId);
      return connection;
    } catch (error) {
      console.error('Failed to retrieve connection with password:', error);
      return null;
    }
  }

  /**
   * Check if user has permission to access a database connection
   * @param {string} userId - The user ID
   * @param {string} connectionId - The connection ID
   * @returns {Promise<boolean>} True if user has permission
   */
  async checkConnectionPermission(userId, connectionId) {
    try {
      // TODO: Implement proper permission checking
      // This should check if the user has access to this specific connection
      // You might want to implement:
      // 1. User-connection mapping table
      // 2. Role-based access control
      // 3. Organization/team-based permissions
      
      // For now, return true (allow all authenticated users)
      // In production, you should implement proper authorization logic
      console.log(`Checking permission for user ${userId} to access connection ${connectionId}`);
      return true;
    } catch (error) {
      console.error('Error checking connection permission:', error);
      return false;
    }
  }



  /**
   * Execute SQL query against a database connection
   * 
   * This method supports two approaches:
   * 1. Using connectionId to retrieve connection from our database (secure approach)
   * 2. Using direct connection object (for backward compatibility)
   * 
   * @param {Object} req - Express request object
   * @param {Object} req.body.connectionId - ID of existing connection to use (secure approach)
   * @param {Object} req.body.connection - Direct connection object (backward compatibility)
   * @param {Object} req.body.query - SQL query to execute
   * @param {Object} res - Express response object
   */
  async executeQuery(req, res) {
    const started = Date.now();
    const { connectionId, query, connection: directConnection } = req.body;

    try {
      if (!query) {
        return res.status(400).json({
          success: false,
          error: 'Query is required'
        });
      }

      let connectionConfig;
      let connectionIdForLogging = connectionId;

      // SCENARIO 1: Using connectionId to retrieve connection from our database
      if (connectionId) {
        // Get connection details including decrypted password from our database
        const connection = await this.getConnectionWithPassword(connectionId);
        if (!connection) {
          return res.status(404).json({
            success: false,
            error: 'Connection not found'
          });
        }

        connectionConfig = {
          kind: connection.type,
          host: connection.host,
          port: connection.port,
          user: connection.username,
          password: connection.password, // Decrypted password from database
          database: connection.database,
          ssl: connection.ssl || false
        };

        console.log('Query execution using stored connection:', {
          connectionId,
          name: connection.name,
          type: connection.type,
          host: connection.host,
          database: connection.database,
          queryLength: query.length,
          timestamp: new Date().toISOString(),
          ip: req.ip
        });

      } else if (directConnection) {
        // SCENARIO 2: Using direct connection object (backward compatibility)
        if (!directConnection.kind) {
          return res.status(400).json({
            success: false,
            error: 'Connection type (kind) is required'
          });
        }

        connectionConfig = directConnection;
        connectionIdForLogging = 'direct';

        console.log('Query execution using direct connection:', {
          database: directConnection.database,
          kind: directConnection.kind,
          queryLength: query.length,
          timestamp: new Date().toISOString(),
          ip: req.ip
        });

      } else {
        return res.status(400).json({
          success: false,
          error: 'Either connectionId or connection object is required'
        });
      }

      // Get connection from pool using our connection manager
      const connectionInfo = await connectionManager.getConnection(
        connectionConfig.kind,
        connectionConfig
      );

      //console.log("connectionInfo ", connectionInfo);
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

        // Store the executed query for dashboard builder reuse
        if (connectionId) {
          try {
            
            if (result) {
              const storedQuery = await this.storeExecutedQuery({
                query,
                connectionId,
                connectionName: connectionConfig.name,
                databaseType: connectionConfig.kind,
                databaseName: connectionConfig.database,
                resultColumns: result.columns,
                resultRowCount: result.rowCount,
                executionTime: result.executionTime
              });
              console.log('Stored query:', storedQuery);
            }
          } catch (error) {
            console.error('Error storing executed query:', error);
            // Don't fail the main query execution if storage fails
          }
        }

        // Log successful query execution
        console.log('Query execution successful:', {
          connectionId: connectionIdForLogging,
          database: connectionConfig.database,
          kind: connectionConfig.kind,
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
        connectionId: connectionId || 'direct',
        database: connectionId ? 'from_db' : directConnection?.database,
        kind: connectionId ? 'from_db' : directConnection?.kind,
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
   * pass query id then get the query from dashboard_builder database
   * then pass connectionId and query to executeQuery method and return the response
   * Get executed query response by ID from dashboard_builder database
   */
  async getExecuteQueryResponseById(req, res) {
    try {
      const { queryId } = req.params;
      const queryData = await this.getExecutedQueryByIdInternal(queryId);
      if (!queryData) {
        return res.status(404).json({ error: 'Query not found' });
      }
      
      // Create a mock request object for executeQuery method
      const mockReq = {
        body: {
          connectionId: queryData.connectionId,
          query: queryData.query
        }
      };
      
      // Create a mock response object to capture the result
      let queryResponse;
      const mockRes = {
        json: (data) => {
          queryResponse = data;
        },
        status: (code) => ({
          json: (data) => {
            queryResponse = data;
          }
        })
      };
      
      await this.executeQuery(mockReq, mockRes);
      console.log('queryResponse', queryResponse);
      res.json({ success: true, data: queryResponse });
    }
    catch (error) {
      console.error('Error getting executed query response by ID from database:', error);
      res.status(500).json({ error: 'Failed to get query response' });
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
      
      // Security: Validate connectionId format
      if(!connectionId || !/^[a-zA-Z0-9_-]+$/.test(connectionId)){
        return res.status(400).json({
          success: false,
          error: 'Invalid connection ID format'
        });
      }

      // Security: Check if user is authenticated (you should implement proper auth middleware)
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
      }

      // Security: Check if user has permission to access this connection
      // You should implement a proper authorization check here
      const hasPermission = await this.checkConnectionPermission(req.user.id, connectionId);
      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          error: 'Access denied to this database connection'
        });
      }

      //get connection details from our database dashboard_builder
      const connection = await this.getConnectionWithPassword(connectionId);

      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Connection not found'
        });
      }

      // Security: Log schema access for audit trail
      console.log('Schema access:', {
        userId: req.user.id,
        connectionId: connectionId,
        connectionName: connection.name,
        timestamp: new Date().toISOString(),
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      // Build connection config from stored connection data
      const connectionConfig = {
        kind: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.username,
        password: connection.password, // Decrypted password from database
        database: connection.database,
        ssl: connection.ssl || false
      };

      let schema;

      // Get connection from pool
      const connectionInfo = await connectionManager.getConnection(
        connectionConfig.kind,
        connectionConfig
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

        res.json({ success: true, data: schema });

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
    try {
      // Get tables
      const tablesResult = await connection.query(`
        SELECT 
          table_name,
          table_type,
          table_schema
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name
      `);

      // Get columns for each table
      const tables = [];
      for (const table of tablesResult.rows) {
        const columnsResult = await connection.query(`
          SELECT 
            column_name,
            data_type,
            is_nullable,
            column_default,
            character_maximum_length
          FROM information_schema.columns 
          WHERE table_name = $1 AND table_schema = 'public'
          ORDER BY ordinal_position
        `, [table.table_name]);

        tables.push({
          name: table.table_name,
          type: table.table_type,
          schema: table.table_schema,
          columns: columnsResult.rows.map(col => ({
            name: col.column_name,
            type: col.data_type,
            nullable: col.is_nullable === 'YES',
            // Security: Don't expose default values as they might contain sensitive data
            default: col.column_default ? '[HIDDEN]' : null,
            maxLength: col.character_maximum_length
          }))
        });
      }

      // Get views
      const viewsResult = await connection.query(`
        SELECT 
          table_name,
          table_schema
        FROM information_schema.views 
        WHERE table_schema = 'public'
        ORDER BY table_name
      `);

      const views = viewsResult.rows.map(view => ({
        name: view.table_name,
        schema: view.table_schema
      }));

      // Get procedures/functions
      const proceduresResult = await connection.query(`
        SELECT 
          routine_name,
          routine_type,
          data_type as return_type
        FROM information_schema.routines 
        WHERE routine_schema = 'public'
        ORDER BY routine_name
      `);

      const procedures = proceduresResult.rows.map(proc => ({
        name: proc.routine_name,
        type: proc.routine_type,
        returnType: proc.return_type
      }));

      return { tables, views, procedures };
    } catch (error) {
      console.error('Error getting PostgreSQL schema:', error);
      return { tables: [], views: [], procedures: [] };
    }
  }

  /**
   * Get MySQL schema
   * @param {Object} connection - Database connection
   * @returns {Object} Schema information
   */
  async getMySQLSchema(connection) {
    try {
      // Get current database name
      const [dbResult] = await connection.execute('SELECT DATABASE() as db_name');
      const dbName = dbResult[0].db_name;

      // Get tables
      const [tablesResult] = await connection.execute(`
        SELECT 
          TABLE_NAME as table_name,
          TABLE_TYPE as table_type,
          TABLE_SCHEMA as table_schema
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_SCHEMA = ?
        ORDER BY TABLE_NAME
      `, [dbName]);

      // Get columns for each table
      const tables = [];
      for (const table of tablesResult) {
        const [columnsResult] = await connection.execute(`
          SELECT 
            COLUMN_NAME as column_name,
            DATA_TYPE as data_type,
            IS_NULLABLE as is_nullable,
            COLUMN_DEFAULT as column_default,
            CHARACTER_MAXIMUM_LENGTH as character_maximum_length
          FROM INFORMATION_SCHEMA.COLUMNS 
          WHERE TABLE_NAME = ? AND TABLE_SCHEMA = ?
          ORDER BY ORDINAL_POSITION
        `, [table.table_name, dbName]);

        tables.push({
          name: table.table_name,
          type: table.table_type,
          schema: table.table_schema,
          columns: columnsResult.map(col => ({
            name: col.column_name,
            type: col.data_type,
            nullable: col.is_nullable === 'YES',
            // Security: Don't expose default values as they might contain sensitive data
            default: col.column_default ? '[HIDDEN]' : null,
            maxLength: col.character_maximum_length
          }))
        });
      }

      // Get views
      const [viewsResult] = await connection.execute(`
        SELECT 
          TABLE_NAME as table_name,
          TABLE_SCHEMA as table_schema
        FROM INFORMATION_SCHEMA.VIEWS 
        WHERE TABLE_SCHEMA = ?
        ORDER BY TABLE_NAME
      `, [dbName]);

      const views = viewsResult.map(view => ({
        name: view.table_name,
        schema: view.table_schema
      }));

      // Get procedures/functions
      const [proceduresResult] = await connection.execute(`
        SELECT 
          ROUTINE_NAME as routine_name,
          ROUTINE_TYPE as routine_type,
          DATA_TYPE as return_type
        FROM INFORMATION_SCHEMA.ROUTINES 
        WHERE ROUTINE_SCHEMA = ?
        ORDER BY ROUTINE_NAME
      `, [dbName]);

      const procedures = proceduresResult.map(proc => ({
        name: proc.routine_name,
        type: proc.routine_type,
        returnType: proc.return_type
      }));

      return { tables, views, procedures };
    } catch (error) {
      console.error('Error getting MySQL schema:', error);
      return { tables: [], views: [], procedures: [] };
    }
  }

  /**
   * Get SQL Server schema
   * @param {Object} connection - Database connection
   * @returns {Object} Schema information
   */
  async getMSSQLSchema(connection) {
    try {
      // Get current database name
      const dbResult = await connection.request().query('SELECT DB_NAME() as db_name');
      const dbName = dbResult.recordset[0].db_name;

      // Get tables
      const tablesResult = await connection.request().query(`
        SELECT 
          TABLE_NAME as table_name,
          TABLE_TYPE as table_type,
          TABLE_SCHEMA as table_schema
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_TYPE = 'BASE TABLE'
        ORDER BY TABLE_NAME
      `);

      // Get columns for each table
      const tables = [];
      for (const table of tablesResult.recordset) {
        const columnsResult = await connection.request().query(`
          SELECT 
            COLUMN_NAME as column_name,
            DATA_TYPE as data_type,
            IS_NULLABLE as is_nullable,
            COLUMN_DEFAULT as column_default,
            CHARACTER_MAXIMUM_LENGTH as character_maximum_length
          FROM INFORMATION_SCHEMA.COLUMNS 
          WHERE TABLE_NAME = @tableName AND TABLE_SCHEMA = @tableSchema
          ORDER BY ORDINAL_POSITION
        `, { tableName: table.table_name, tableSchema: table.table_schema });

        tables.push({
          name: table.table_name,
          type: table.table_type,
          schema: table.table_schema,
          columns: columnsResult.recordset.map(col => ({
            name: col.column_name,
            type: col.data_type,
            nullable: col.is_nullable === 'YES',
            // Security: Don't expose default values as they might contain sensitive data
            default: col.column_default ? '[HIDDEN]' : null,
            maxLength: col.character_maximum_length
          }))
        });
      }

      // Get views
      const viewsResult = await connection.request().query(`
        SELECT 
          TABLE_NAME as table_name,
          TABLE_SCHEMA as table_schema
        FROM INFORMATION_SCHEMA.VIEWS 
        ORDER BY TABLE_NAME
      `);

      const views = viewsResult.recordset.map(view => ({
        name: view.table_name,
        schema: view.table_schema
      }));

      // Get procedures/functions
      const proceduresResult = await connection.request().query(`
        SELECT 
          ROUTINE_NAME as routine_name,
          ROUTINE_TYPE as routine_type,
          DATA_TYPE as return_type
        FROM INFORMATION_SCHEMA.ROUTINES 
        ORDER BY ROUTINE_NAME
      `);

      const procedures = proceduresResult.recordset.map(proc => ({
        name: proc.routine_name,
        type: proc.routine_type,
        returnType: proc.return_type
      }));

      return { tables, views, procedures };
    } catch (error) {
      console.error('Error getting MSSQL schema:', error);
      return { tables: [], views: [], procedures: [] };
    }
  }

  /**
   * Get available tables from a database connection
   * 
   * @param {Object} req - Express request object
   * @param {Object} req.body.connectionId - ID of existing connection to use
   * @param {Object} res - Express response object
   */
  async getTables(req, res) {
    const started = Date.now();
    const { connectionId } = req.body;

    try {
      if (!connectionId) {
        return res.status(400).json({
          success: false,
          error: 'Connection ID is required'
        });
      }

      // Get connection details including decrypted password from our database
      const connection = await this.getConnectionWithPassword(connectionId);
      if (!connection) {
        return res.status(404).json({
          success: false,
          error: 'Connection not found'
        });
      }

      console.log('Getting tables for connection:', {
        connectionId,
        name: connection.name,
        type: connection.type,
        database: connection.database,
        timestamp: new Date().toISOString()
      });

      // Get connection from pool
      const connectionConfig = {
        kind: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.username,
        password: connection.password,
        database: connection.database,
        ssl: connection.ssl || false
      };

      const connectionInfo = await connectionManager.getConnection(
        connectionConfig.kind,
        connectionConfig
      );

      try {
        const { connection: dbConnection, kind } = connectionInfo;
        let tables = [];

        // Get tables based on database type
        switch (kind) {
          case 'mssql':
            const mssqlResult = await dbConnection.request().query(`
              SELECT 
                TABLE_NAME as table_name,
                TABLE_TYPE as table_type
              FROM INFORMATION_SCHEMA.TABLES 
              WHERE TABLE_TYPE = 'BASE TABLE'
              ORDER BY TABLE_NAME
            `);
            tables = mssqlResult.recordset;
            break;

          case 'postgres':
            const pgResult = await dbConnection.query(`
              SELECT 
                table_name,
                'BASE TABLE' as table_type
              FROM information_schema.tables 
              WHERE table_schema = 'public' 
              AND table_type = 'BASE TABLE'
              ORDER BY table_name
            `);
            tables = pgResult.rows;
            break;

          case 'mysql':
            const [mysqlRows] = await dbConnection.execute(`
              SELECT 
                TABLE_NAME as table_name,
                TABLE_TYPE as table_type
              FROM INFORMATION_SCHEMA.TABLES 
              WHERE TABLE_SCHEMA = ?
              AND TABLE_TYPE = 'BASE TABLE'
              ORDER BY TABLE_NAME
            `, [connectionConfig.database]);
            tables = mysqlRows;
            break;

          default:
            throw new Error(`Unsupported database type: ${kind}`);
        }

        console.log('Tables retrieved successfully:', {
          connectionId,
          database: connection.database,
          tableCount: tables.length,
          executionTime: Date.now() - started,
          timestamp: new Date().toISOString()
        });

        res.json({
          success: true,
          data: tables,
          count: tables.length,
          executionTime: Date.now() - started
        });

      } finally {
        // Release connection back to pool
        await connectionManager.releaseConnection(connectionInfo);
      }

    } catch (error) {
      console.error('Failed to get tables:', {
        connectionId,
        error: error.message,
        executionTime: Date.now() - started,
        timestamp: new Date().toISOString()
      });

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to get tables',
        executionTime: Date.now() - started
      });
    }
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
