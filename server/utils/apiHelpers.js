/**
 * API Helper Utilities
 * 
 * Common utilities for implementing consistent API patterns
 * across all controllers in the dashboard builder application.
 */

const sql = require('mssql');
const mssqlConnection = require('../database/mssqlConnection');

class ApiHelpers {
  /**
   * Standard field mapping from frontend camelCase to database snake_case
   */
  static fieldMapping = {
    // Common fields
    'createdAt': 'created_at',
    'updatedAt': 'updated_at',
    'isActive': 'is_active',
    'createdBy': 'created_by',
    'updatedBy': 'updated_by',
    
    // API Management fields
    'retryCount': 'retry_count',
    'rateLimit': 'rate_limit',
    'cacheEnabled': 'cache_enabled',
    'cacheDuration': 'cache_duration',
    'bodyType': 'body_type',
    'bodyContent': 'body_content',
    'authType': 'auth_type',
    'authConfig': 'auth_config',
    'responseParser': 'response_parser',
    'dataPath': 'data_path',
    'lastTested': 'last_tested',
    'lastSuccess': 'last_success',
    'lastError': 'last_error',
    'testCount': 'test_count',
    'successCount': 'success_count',
    'errorCount': 'error_count',
    
    // Database Management fields
    'connectionName': 'connection_name',
    'databaseType': 'database_type',
    'databaseName': 'database_name',
    'connectionId': 'connection_id',
    'queryName': 'query_name',
    'executionCount': 'execution_count',
    'lastExecuted': 'last_executed',
    'resultColumns': 'result_columns',
    'resultRowCount': 'result_row_count',
    'executionTime': 'execution_time'
  };

  /**
   * Get SQL data type for a given column name
   * @param {string} columnName - Database column name
   * @param {any} value - Value to determine type
   * @returns {Object} SQL data type
   */
  static getFieldType(columnName, value) {
    // Integer fields
    const intFields = [
      'id', 'organization_id', 'created_by', 'updated_by',
      'timeout', 'retry_count', 'rate_limit', 'cache_duration',
      'connection_id', 'execution_count', 'result_row_count', 'execution_time',
      'test_count', 'success_count', 'error_count'
    ];
    
    if (intFields.includes(columnName)) {
      return sql.Int;
    }
    
    // Boolean fields
    const bitFields = [
      'is_active', 'cache_enabled', 'favorite'
    ];
    
    if (bitFields.includes(columnName)) {
      return sql.Bit;
    }
    
    // DateTime fields
    const dateFields = [
      'created_at', 'updated_at', 'last_tested', 'last_success', 'last_error',
      'last_executed', 'last_connected'
    ];
    
    if (dateFields.includes(columnName)) {
      return sql.DateTime;
    }
    
    // JSON fields (stored as NVARCHAR)
    const jsonFields = [
      'headers', 'auth_config', 'response_parser', 'body_content',
      'result_columns', 'tags', 'layout_config', 'widgets_config'
    ];
    
    if (jsonFields.includes(columnName)) {
      return sql.NVarChar;
    }
    
    // Default to string
    return sql.NVarChar;
  }

  /**
   * Map frontend field names to database column names
   * @param {Object} data - Frontend data object
   * @returns {Object} Mapped data object
   */
  static mapFieldsToDatabase(data) {
    const mapped = {};
    
    Object.keys(data).forEach(key => {
      const dbColumn = this.fieldMapping[key] || key;
      mapped[dbColumn] = data[key];
    });
    
    return mapped;
  }

  /**
   * Map database field names to frontend field names
   * @param {Object} data - Database data object
   * @returns {Object} Mapped data object
   */
  static mapFieldsToFrontend(data) {
    const mapped = {};
    const reverseMapping = {};
    
    // Create reverse mapping
    Object.keys(this.fieldMapping).forEach(frontendKey => {
      reverseMapping[this.fieldMapping[frontendKey]] = frontendKey;
    });
    
    Object.keys(data).forEach(key => {
      const frontendKey = reverseMapping[key] || key;
      mapped[frontendKey] = data[key];
    });
    
    return mapped;
  }

  /**
   * Validate required fields
   * @param {Object} data - Data to validate
   * @param {Array} requiredFields - Array of required field names
   * @returns {Object} Validation result
   */
  static validateRequiredFields(data, requiredFields) {
    const errors = {};
    
    requiredFields.forEach(field => {
      if (!data[field] || data[field].toString().trim() === '') {
        errors[field] = `${field} is required`;
      }
    });
    
    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }

  /**
   * Validate data types
   * @param {Object} data - Data to validate
   * @param {Object} fieldTypes - Field type definitions
   * @returns {Object} Validation result
   */
  static validateDataTypes(data, fieldTypes) {
    const errors = {};
    
    Object.keys(fieldTypes).forEach(field => {
      if (data[field] !== undefined) {
        const expectedType = fieldTypes[field];
        const value = data[field];
        
        switch (expectedType) {
          case 'string':
            if (typeof value !== 'string') {
              errors[field] = `${field} must be a string`;
            }
            break;
          case 'number':
            if (isNaN(value) || typeof value !== 'number') {
              errors[field] = `${field} must be a number`;
            }
            break;
          case 'boolean':
            if (typeof value !== 'boolean') {
              errors[field] = `${field} must be a boolean`;
            }
            break;
          case 'email':
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
              errors[field] = `${field} must be a valid email`;
            }
            break;
          case 'url':
            try {
              new URL(value);
            } catch {
              errors[field] = `${field} must be a valid URL`;
            }
            break;
        }
      }
    });
    
    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }

  /**
   * Create standardized success response
   * @param {Object} data - Response data
   * @param {string} message - Success message
   * @param {Object} pagination - Pagination info (optional)
   * @returns {Object} Standardized response
   */
  static createSuccessResponse(data, message = null, pagination = null) {
    const response = {
      success: true,
      data
    };
    
    if (message) {
      response.message = message;
    }
    
    if (pagination) {
      response.pagination = pagination;
    }
    
    return response;
  }

  /**
   * Create standardized error response
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code
   * @param {Object} errors - Validation errors (optional)
   * @param {string} error - Technical error details (optional)
   * @returns {Object} Standardized error response
   */
  static createErrorResponse(message, statusCode = 500, errors = null, error = null) {
    const response = {
      success: false,
      message
    };
    
    if (errors) {
      response.errors = errors;
    }
    
    if (error) {
      response.error = error;
    }
    
    return { response, statusCode };
  }

  /**
   * Build pagination info
   * @param {number} page - Current page
   * @param {number} limit - Items per page
   * @param {number} total - Total items
   * @returns {Object} Pagination info
   */
  static buildPagination(page, limit, total) {
    return {
      page: parseInt(page),
      limit: parseInt(limit),
      total: parseInt(total),
      totalPages: Math.ceil(total / limit)
    };
  }

  /**
   * Build WHERE clause for organization filtering
   * @param {Object} request - SQL request object
   * @param {number} organizationId - Organization ID
   * @param {Object} filters - Additional filters
   * @returns {string} WHERE clause
   */
  static buildWhereClause(request, organizationId, filters = {}) {
    let whereClause = 'WHERE organization_id = @organizationId';
    request.input('organizationId', sql.Int, organizationId);
    
    Object.keys(filters).forEach(key => {
      if (filters[key] !== undefined && filters[key] !== null && filters[key] !== '') {
        whereClause += ` AND ${key} = @${key}`;
        request.input(key, this.getFieldType(key, filters[key]), filters[key]);
      }
    });
    
    return whereClause;
  }

  /**
   * Build search WHERE clause
   * @param {Object} request - SQL request object
   * @param {string} search - Search term
   * @param {Array} searchFields - Fields to search in
   * @returns {string} Search WHERE clause
   */
  static buildSearchClause(request, search, searchFields = ['name', 'description']) {
    if (!search || search.trim() === '') {
      return '';
    }
    
    const searchConditions = searchFields.map(field => `${field} LIKE @search`).join(' OR ');
    request.input('search', sql.NVarChar, `%${search}%`);
    
    return ` AND (${searchConditions})`;
  }

  /**
   * Execute paginated query
   * @param {string} baseQuery - Base SELECT query
   * @param {string} whereClause - WHERE clause
   * @param {Object} request - SQL request object
   * @param {number} page - Page number
   * @param {number} limit - Items per page
   * @param {string} orderBy - Order by clause
   * @returns {Object} Query result with pagination
   */
  static async executePaginatedQuery(baseQuery, whereClause, request, page, limit, orderBy = 'created_at DESC') {
    const offset = (page - 1) * limit;
    
    // Add pagination parameters
    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, limit);
    
    // Build final query
    const query = `
      ${baseQuery}
      ${whereClause}
      ORDER BY ${orderBy}
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;
    
    const result = await request.query(query);
    
    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM (${baseQuery} ${whereClause}) as count_table`;
    const countResult = await request.query(countQuery);
    const total = countResult.recordset[0].total;
    
    return {
      data: result.recordset,
      total: parseInt(total),
      pagination: this.buildPagination(page, limit, total)
    };
  }

  /**
   * Process JSON fields for database storage
   * @param {Object} data - Data object
   * @param {Array} jsonFields - Fields that should be JSON stringified
   * @returns {Object} Processed data
   */
  static processJsonFields(data, jsonFields = ['headers', 'auth_config', 'response_parser', 'body_content', 'tags']) {
    const processed = { ...data };
    
    jsonFields.forEach(field => {
      if (processed[field] && typeof processed[field] === 'object') {
        processed[field] = JSON.stringify(processed[field]);
      }
    });
    
    return processed;
  }

  /**
   * Parse JSON fields from database
   * @param {Object} data - Data object from database
   * @param {Array} jsonFields - Fields that should be JSON parsed
   * @returns {Object} Processed data
   */
  static parseJsonFields(data, jsonFields = ['headers', 'auth_config', 'response_parser', 'body_content', 'tags']) {
    const processed = { ...data };
    
    jsonFields.forEach(field => {
      if (processed[field] && typeof processed[field] === 'string') {
        try {
          processed[field] = JSON.parse(processed[field]);
        } catch (error) {
          console.warn(`Failed to parse JSON field ${field}:`, error);
          processed[field] = null;
        }
      }
    });
    
    return processed;
  }
}

module.exports = ApiHelpers;
