/**
 * Template Controller
 * 
 * This is a template controller that demonstrates the standard patterns
 * for implementing CRUD operations. Use this as a reference when creating
 * new controllers.
 * 
 * To use this template:
 * 1. Copy this file to your new controller
 * 2. Replace 'Resource' with your resource name
 * 3. Update the table name and field mappings
 * 4. Implement resource-specific validation
 */

const ApiHelpers = require('../utils/apiHelpers');
const mssqlConnection = require('../database/mssqlConnection');
const sql = require('mssql');

class ResourceController {
  constructor() {
    // Define the database table name
    this.tableName = 'resources';
    
    // Define required fields for validation
    this.requiredFields = ['name'];
    
    // Define field types for validation
    this.fieldTypes = {
      name: 'string',
      description: 'string',
      isActive: 'boolean',
      timeout: 'number'
    };
    
    // Define JSON fields that need special handling
    this.jsonFields = ['config', 'metadata'];
  }

  /**
   * GET all resources (with pagination and filtering)
   * Route: GET /api/resources
   */
  async getResources(req, res) {
    try {
      const { organizationId } = req.user;
      const { 
        page = 1, 
        limit = 10, 
        search = '', 
        sort = 'created_at', 
        order = 'desc',
        isActive
      } = req.query;

      // Validate pagination parameters
      const pageNum = Math.max(1, parseInt(page));
      const limitNum = Math.min(100, Math.max(1, parseInt(limit)));

      // Get database connection
      const pool = await mssqlConnection.getConnection();
      const request = pool.request();

      // Build base query
      const baseQuery = `SELECT * FROM ${this.tableName}`;
      
      // Build WHERE clause
      const filters = { isActive };
      const whereClause = ApiHelpers.buildWhereClause(request, organizationId, filters);
      
      // Add search clause
      const searchClause = ApiHelpers.buildSearchClause(request, search, ['name', 'description']);
      const finalWhereClause = whereClause + searchClause;

      // Execute paginated query
      const result = await ApiHelpers.executePaginatedQuery(
        baseQuery, 
        finalWhereClause, 
        request, 
        pageNum, 
        limitNum, 
        `${sort} ${order.toUpperCase()}`
      );

      // Parse JSON fields
      const processedData = result.data.map(item => 
        ApiHelpers.parseJsonFields(item, this.jsonFields)
      );

      // Map to frontend field names
      const mappedData = processedData.map(item => 
        ApiHelpers.mapFieldsToFrontend(item)
      );

      // Send response
      res.json(ApiHelpers.createSuccessResponse(mappedData, null, result.pagination));

    } catch (error) {
      console.error('Error fetching resources:', error);
      const { response, statusCode } = ApiHelpers.createErrorResponse(
        'Failed to fetch resources',
        500,
        null,
        error.message
      );
      res.status(statusCode).json(response);
    }
  }

  /**
   * GET single resource by ID
   * Route: GET /api/resources/:id
   */
  async getResource(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;

      // Validate ID
      if (!id || isNaN(parseInt(id))) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Invalid resource ID',
          400
        );
        return res.status(statusCode).json(response);
      }

      // Get database connection
      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      request.input('id', sql.Int, id);
      request.input('organizationId', sql.Int, organizationId);

      // Execute query
      const query = `
        SELECT * FROM ${this.tableName} 
        WHERE id = @id AND organization_id = @organizationId
      `;
      
      const result = await request.query(query);

      if (result.recordset.length === 0) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Resource not found',
          404
        );
        return res.status(statusCode).json(response);
      }

      // Process and map data
      const processedData = ApiHelpers.parseJsonFields(result.recordset[0], this.jsonFields);
      const mappedData = ApiHelpers.mapFieldsToFrontend(processedData);

      res.json(ApiHelpers.createSuccessResponse(mappedData));

    } catch (error) {
      console.error('Error fetching resource:', error);
      const { response, statusCode } = ApiHelpers.createErrorResponse(
        'Failed to fetch resource',
        500,
        null,
        error.message
      );
      res.status(statusCode).json(response);
    }
  }

  /**
   * CREATE new resource
   * Route: POST /api/resources
   */
  async createResource(req, res) {
    try {
      const { organizationId } = req.user;
      const userId = req.user.id;
      const resourceData = req.body;

      // Validate required fields
      const validation = ApiHelpers.validateRequiredFields(resourceData, this.requiredFields);
      if (!validation.isValid) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Validation failed',
          400,
          validation.errors
        );
        return res.status(statusCode).json(response);
      }

      // Validate data types
      const typeValidation = ApiHelpers.validateDataTypes(resourceData, this.fieldTypes);
      if (!typeValidation.isValid) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Invalid data types',
          400,
          typeValidation.errors
        );
        return res.status(statusCode).json(response);
      }

      // Process JSON fields
      const processedData = ApiHelpers.processJsonFields(resourceData, this.jsonFields);
      
      // Map to database field names
      const mappedData = ApiHelpers.mapFieldsToDatabase(processedData);

      // Get database connection
      const pool = await mssqlConnection.getConnection();
      const request = pool.request();

      // Add all fields to request
      Object.keys(mappedData).forEach(key => {
        const value = mappedData[key];
        const type = ApiHelpers.getFieldType(key, value);
        request.input(key, type, value);
      });

      // Add system fields
      request.input('organization_id', sql.Int, organizationId);
      request.input('created_by', sql.Int, userId);

      // Build INSERT query
      const fields = Object.keys(mappedData).concat(['organization_id', 'created_by']);
      const values = fields.map(field => `@${field}`).join(', ');
      
      const query = `
        INSERT INTO ${this.tableName} (${fields.join(', ')})
        VALUES (${values})
        SELECT SCOPE_IDENTITY() as id
      `;

      const result = await request.query(query);
      const resourceId = result.recordset[0].id;

      res.status(201).json(ApiHelpers.createSuccessResponse(
        { id: resourceId },
        'Resource created successfully'
      ));

    } catch (error) {
      console.error('Error creating resource:', error);
      const { response, statusCode } = ApiHelpers.createErrorResponse(
        'Failed to create resource',
        500,
        null,
        error.message
      );
      res.status(statusCode).json(response);
    }
  }

  /**
   * UPDATE resource
   * Route: PUT /api/resources/:id
   */
  async updateResource(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;
      const userId = req.user.id;
      const updateData = req.body;

      // Validate ID
      if (!id || isNaN(parseInt(id))) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Invalid resource ID',
          400
        );
        return res.status(statusCode).json(response);
      }

      // Validate data types for provided fields
      const typeValidation = ApiHelpers.validateDataTypes(updateData, this.fieldTypes);
      if (!typeValidation.isValid) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Invalid data types',
          400,
          typeValidation.errors
        );
        return res.status(statusCode).json(response);
      }

      // Get database connection
      const pool = await mssqlConnection.getConnection();
      
      // Check if resource exists
      const checkRequest = pool.request();
      checkRequest.input('id', sql.Int, id);
      checkRequest.input('organizationId', sql.Int, organizationId);

      const checkQuery = `SELECT id FROM ${this.tableName} WHERE id = @id AND organization_id = @organizationId`;
      const checkResult = await checkRequest.query(checkQuery);

      if (checkResult.recordset.length === 0) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Resource not found',
          404
        );
        return res.status(statusCode).json(response);
      }

      // Process and map update data
      const processedData = ApiHelpers.processJsonFields(updateData, this.jsonFields);
      const mappedData = ApiHelpers.mapFieldsToDatabase(processedData);

      // Build dynamic update query
      const updateFields = [];
      const updateRequest = pool.request();
      updateRequest.input('id', sql.Int, id);
      updateRequest.input('updated_by', sql.Int, userId);

      Object.keys(mappedData).forEach(key => {
        if (key !== 'id' && mappedData[key] !== undefined) {
          updateFields.push(`${key} = @${key}`);
          
          const value = mappedData[key];
          const type = ApiHelpers.getFieldType(key, value);
          updateRequest.input(key, type, value);
        }
      });

      if (updateFields.length === 0) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'No valid fields to update',
          400
        );
        return res.status(statusCode).json(response);
      }

      // Add updated_at field
      updateFields.push('updated_at = GETDATE()');

      const query = `
        UPDATE ${this.tableName} 
        SET ${updateFields.join(', ')}
        WHERE id = @id
      `;

      await updateRequest.query(query);

      res.json(ApiHelpers.createSuccessResponse(
        null,
        'Resource updated successfully'
      ));

    } catch (error) {
      console.error('Error updating resource:', error);
      const { response, statusCode } = ApiHelpers.createErrorResponse(
        'Failed to update resource',
        500,
        null,
        error.message
      );
      res.status(statusCode).json(response);
    }
  }

  /**
   * DELETE resource
   * Route: DELETE /api/resources/:id
   */
  async deleteResource(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;

      // Validate ID
      if (!id || isNaN(parseInt(id))) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Invalid resource ID',
          400
        );
        return res.status(statusCode).json(response);
      }

      // Get database connection
      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      request.input('id', sql.Int, id);
      request.input('organizationId', sql.Int, organizationId);

      const query = `
        DELETE FROM ${this.tableName} 
        WHERE id = @id AND organization_id = @organizationId
      `;

      const result = await request.query(query);

      if (result.rowsAffected[0] === 0) {
        const { response, statusCode } = ApiHelpers.createErrorResponse(
          'Resource not found',
          404
        );
        return res.status(statusCode).json(response);
      }

      res.json(ApiHelpers.createSuccessResponse(
        null,
        'Resource deleted successfully'
      ));

    } catch (error) {
      console.error('Error deleting resource:', error);
      const { response, statusCode } = ApiHelpers.createErrorResponse(
        'Failed to delete resource',
        500,
        null,
        error.message
      );
      res.status(statusCode).json(response);
    }
  }
}

module.exports = new ResourceController();
