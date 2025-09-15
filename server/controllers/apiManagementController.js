/**
 * API Management Controller
 * Handles API endpoint management, testing, and monitoring
 */

const sql = require('mssql');
const axios = require('axios');
const crypto = require('crypto');
const mssqlConnection = require('../database/mssqlConnection');

class ApiManagementController {
  constructor() {
    this.cache = new Map();
    this.rateLimiters = new Map();
  }

  /**
   * Get all API endpoints for an organization
   */
  async getApiEndpoints(req, res) {
    try {
      const { organizationId } = req.user;
      const { page = 1, limit = 10, search = '', method = '', authType = '' } = req.query;

      const offset = (page - 1) * limit;
      let whereClause = 'WHERE organization_id = @organizationId';

      if (search) {
        whereClause += ' AND (name LIKE @search OR description LIKE @search OR url LIKE @search)';
      }

      if (method) {
        whereClause += ' AND method = @method';
      }

      if (authType) {
        whereClause += ' AND auth_type = @authType';
      }

      const query = `
        SELECT 
          id, name, description, url, method, headers, body_type, body_content,
          timeout, retry_count, rate_limit, cache_enabled, cache_duration,
          auth_type, auth_config, response_parser, data_path,
          is_active, last_tested, last_success, last_error,
          test_count, success_count, error_count,
          created_at, updated_at
        FROM api_endpoints 
        ${whereClause}
        ORDER BY created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      
      // Add all parameters to the request
      request.input('organizationId', sql.Int, organizationId);
      if (search) {
        request.input('search', sql.NVarChar, `%${search}%`);
      }
      if (method) {
        request.input('method', sql.NVarChar, method);
      }
      if (authType) {
        request.input('authType', sql.NVarChar, authType);
      }
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, parseInt(limit));

      const result = await request.query(query);
      
      // Get total count
      const countRequest = pool.request();
      countRequest.input('organizationId', sql.Int, organizationId);
      if (search) {
        countRequest.input('search', sql.NVarChar, `%${search}%`);
      }
      if (method) {
        countRequest.input('method', sql.NVarChar, method);
      }
      if (authType) {
        countRequest.input('authType', sql.NVarChar, authType);
      }
      
      const countQuery = `SELECT COUNT(*) as total FROM api_endpoints ${whereClause}`;
      const countResult = await countRequest.query(countQuery);
      const total = countResult.recordset[0].total;

      // Parse JSON fields
      const endpoints = result.recordset.map(endpoint => ({
        ...endpoint,
        headers: endpoint.headers ? JSON.parse(endpoint.headers) : {},
        auth_config: endpoint.auth_config ? JSON.parse(endpoint.auth_config) : {},
        response_parser: endpoint.response_parser ? JSON.parse(endpoint.response_parser) : {},
        body_content: endpoint.body_content ? JSON.parse(endpoint.body_content) : null
      }));

      res.json({
        success: true,
        data: endpoints,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      });

    } catch (error) {
      console.error('Error fetching API endpoints:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch API endpoints',
        error: error.message
      });
    }
  }

  /**
   * Get single API endpoint by ID
   */
  async getApiEndpoint(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;

      const query = `
        SELECT 
          id, name, description, url, method, headers, body_type, body_content,
          timeout, retry_count, rate_limit, cache_enabled, cache_duration,
          auth_type, auth_config, response_parser, data_path,
          is_active, last_tested, last_success, last_error,
          test_count, success_count, error_count,
          created_at, updated_at
        FROM api_endpoints 
        WHERE id = @id AND organization_id = @organizationId
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      request.input('id', sql.Int, id);
      request.input('organizationId', sql.Int, organizationId);
      
      const result = await request.query(query);

      if (result.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'API endpoint not found'
        });
      }

      const endpoint = result.recordset[0];
      
      // Parse JSON fields
      endpoint.headers = endpoint.headers ? JSON.parse(endpoint.headers) : {};
      endpoint.auth_config = endpoint.auth_config ? JSON.parse(endpoint.auth_config) : {};
      endpoint.response_parser = endpoint.response_parser ? JSON.parse(endpoint.response_parser) : {};
      endpoint.body_content = endpoint.body_content ? JSON.parse(endpoint.body_content) : null;

      res.json({
        success: true,
        data: endpoint
      });

    } catch (error) {
      console.error('Error fetching API endpoint:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch API endpoint',
        error: error.message
      });
    }
  }

  /**
   * Create new API endpoint
   */
  async createApiEndpoint(req, res) {
    try {
      console.log('User object:', req.user);
      const { organizationId } = req.user;
      const userId = req.user.id;
      console.log('OrganizationId:', organizationId, 'UserId:', userId);
      const {
        name, description, url, method = 'GET', headers = {}, body_type = 'json',
        body_content = null, timeout = 30000, retry_count = 3, rate_limit = 60,
        cache_enabled = false, cache_duration = 300, auth_type = 'none',
        auth_config = {}, response_parser = {}, data_path = '$'
      } = req.body;

      // Validate required fields
      if (!name || !url) {
        return res.status(400).json({
          success: false,
          message: 'Name and URL are required'
        });
      }

      // Validate URL format
      try {
        new URL(url);
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: 'Invalid URL format'
        });
      }

      const query = `
        INSERT INTO api_endpoints (
          name, description, url, method, headers, body_type, body_content,
          timeout, retry_count, rate_limit, cache_enabled, cache_duration,
          auth_type, auth_config, response_parser, data_path,
          organization_id, created_by
        ) VALUES (
          @name, @description, @url, @method, @headers, @body_type, @body_content,
          @timeout, @retry_count, @rate_limit, @cache_enabled, @cache_duration,
          @auth_type, @auth_config, @response_parser, @data_path,
          @organization_id, @created_by
        )
        SELECT SCOPE_IDENTITY() as id
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      
      request.input('name', sql.NVarChar, name);
      request.input('description', sql.NVarChar, description || null);
      request.input('url', sql.NVarChar, url);
      request.input('method', sql.NVarChar, method.toUpperCase());
      request.input('headers', sql.NVarChar, JSON.stringify(headers));
      request.input('body_type', sql.NVarChar, body_type);
      request.input('body_content', sql.NVarChar, body_content ? JSON.stringify(body_content) : null);
      request.input('timeout', sql.Int, timeout);
      request.input('retry_count', sql.Int, retry_count);
      request.input('rate_limit', sql.Int, rate_limit);
      request.input('cache_enabled', sql.Bit, cache_enabled);
      request.input('cache_duration', sql.Int, cache_duration);
      request.input('auth_type', sql.NVarChar, auth_type);
      request.input('auth_config', sql.NVarChar, JSON.stringify(auth_config));
      request.input('response_parser', sql.NVarChar, JSON.stringify(response_parser));
      request.input('data_path', sql.NVarChar, data_path);
      request.input('organization_id', sql.Int, organizationId);
      request.input('created_by', sql.Int, userId);

      console.log('About to execute query with organizationId:', organizationId, 'userId:', userId);
      console.log('Query:', query);

      const result = await request.query(query);

      const endpointId = result.recordset[0].id;

      res.status(201).json({
        success: true,
        message: 'API endpoint created successfully',
        data: { id: endpointId }
      });

    } catch (error) {
      console.error('Error creating API endpoint:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create API endpoint',
        error: error.message
      });
    }
  }

  /**
   * Update API endpoint
   */
  async updateApiEndpoint(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;
      const userId = req.user.id;
      const updateData = req.body;

      console.log('Updating API endpoint:', id, 'with data:', updateData);

      // Check if endpoint exists and belongs to organization
      const checkQuery = `
        SELECT id FROM api_endpoints 
        WHERE id = @id AND organization_id = @organizationId
      `;
      
      const pool = await mssqlConnection.getConnection();
      const checkRequest = pool.request();
      checkRequest.input('id', sql.Int, id);
      checkRequest.input('organizationId', sql.Int, organizationId);
      
      const checkResult = await checkRequest.query(checkQuery);

      if (checkResult.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'API endpoint not found'
        });
      }

      // Build dynamic update query
      const updateFields = [];
      const updateRequest = pool.request();
      updateRequest.input('id', sql.Int, id);
      updateRequest.input('updated_by', sql.Int, userId);

      // Field mapping from frontend camelCase to database snake_case
      const fieldMapping = {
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
        'isActive': 'is_active',
        'lastTested': 'last_tested',
        'lastSuccess': 'last_success',
        'lastError': 'last_error',
        'testCount': 'test_count',
        'successCount': 'success_count',
        'errorCount': 'error_count',
        'createdAt': 'created_at',
        'updatedAt': 'updated_at'
      };

      Object.keys(updateData).forEach(key => {
        if (key !== 'id' && updateData[key] !== undefined) {
          // Map frontend field name to database column name
          const dbColumn = fieldMapping[key] || key;
          updateFields.push(`${dbColumn} = @${key}`);
          
          let value = updateData[key];
          let type = sql.NVarChar;
          
          // Handle different data types based on database column names
          if (dbColumn === 'timeout' || dbColumn === 'retry_count' || dbColumn === 'rate_limit' || dbColumn === 'cache_duration') {
            type = sql.Int;
          } else if (dbColumn === 'cache_enabled' || dbColumn === 'is_active') {
            type = sql.Bit;
          } else if (dbColumn === 'headers' || dbColumn === 'auth_config' || dbColumn === 'response_parser' || dbColumn === 'body_content') {
            value = JSON.stringify(value);
          }
          
          updateRequest.input(key, type, value);
        }
      });

      if (updateFields.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No valid fields to update'
        });
      }

      updateFields.push('updated_at = GETDATE()');

      const query = `
        UPDATE api_endpoints 
        SET ${updateFields.join(', ')}
        WHERE id = @id
      `;

      await updateRequest.query(query);

      res.json({
        success: true,
        message: 'API endpoint updated successfully'
      });

    } catch (error) {
      console.error('Error updating API endpoint:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update API endpoint',
        error: error.message
      });
    }
  }

  /**
   * Delete API endpoint
   */
  async deleteApiEndpoint(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;

      const query = `
        DELETE FROM api_endpoints 
        WHERE id = @id AND organization_id = @organizationId
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      request.input('id', sql.Int, id);
      request.input('organizationId', sql.Int, organizationId);

      const result = await request.query(query);

      if (result.rowsAffected[0] === 0) {
        return res.status(404).json({
          success: false,
          message: 'API endpoint not found'
        });
      }

      res.json({
        success: true,
        message: 'API endpoint deleted successfully'
      });

    } catch (error) {
      console.error('Error deleting API endpoint:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete API endpoint',
        error: error.message
      });
    }
  }

  /**
   * Test API endpoint
   */
  async testApiEndpoint(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;
      const { testData = {} } = req.body;

      // Get endpoint configuration
      const endpointQuery = `
        SELECT * FROM api_endpoints 
        WHERE id = @id AND organization_id = @organizationId
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      request.input('id', sql.Int, id);
      request.input('organizationId', sql.Int, organizationId);

      const endpointResult = await request.query(endpointQuery);

      if (endpointResult.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'API endpoint not found'
        });
      }

      const endpoint = endpointResult.recordset[0];
      
      // Parse JSON fields
      endpoint.headers = endpoint.headers ? JSON.parse(endpoint.headers) : {};
      endpoint.auth_config = endpoint.auth_config ? JSON.parse(endpoint.auth_config) : {};
      endpoint.response_parser = endpoint.response_parser ? JSON.parse(endpoint.response_parser) : {};
      endpoint.body_content = endpoint.body_content ? JSON.parse(endpoint.body_content) : null;

      // Prepare request configuration
      const requestConfig = await this.prepareRequestConfig(endpoint, testData);
      
      // Make the API call
      const startTime = Date.now();
      let response;
      let success = false;
      let errorMessage = null;

      try {
        response = await axios(requestConfig);
        success = true;
      } catch (error) {
        errorMessage = error.message;
        if (error.response) {
          response = error.response;
        }
      }

      const responseTime = Date.now() - startTime;

      // Record test result
      await this.recordTestResult(id, 'manual', {
        statusCode: response?.status,
        responseTime,
        responseSize: response?.data ? JSON.stringify(response.data).length : 0,
        success,
        errorMessage,
        responseHeaders: response?.headers,
        responseBody: response?.data ? JSON.stringify(response.data).substring(0, 1000) : null,
        testData
      });

      // Update endpoint statistics
      await this.updateEndpointStats(id, success);

      // Parse response data if successful
      let parsedData = null;
      if (success && response?.data) {
        parsedData = this.parseResponseData(response.data, endpoint.response_parser, endpoint.data_path);
      }

      res.json({
        success: true,
        data: {
          statusCode: response?.status,
          responseTime,
          responseSize: response?.data ? JSON.stringify(response.data).length : 0,
          success,
          errorMessage,
          responseHeaders: response?.headers,
          responseData: parsedData,
          rawResponse: response?.data
        }
      });

    } catch (error) {
      console.error('Error testing API endpoint:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to test API endpoint',
        error: error.message
      });
    }
  }

  /**
   * Prepare request configuration for API call
   */
  async prepareRequestConfig(endpoint, testData = {}) {
    const config = {
      method: endpoint.method.toLowerCase(),
      url: endpoint.url,
      timeout: endpoint.timeout,
      headers: { ...endpoint.headers }
    };

    // Add authentication
    if (endpoint.auth_type !== 'none') {
      await this.addAuthentication(config, endpoint.auth_type, endpoint.auth_config);
    }

    // Add request body for methods that support it
    if (['post', 'put', 'patch'].includes(endpoint.method.toLowerCase()) && endpoint.body_content) {
      config.data = this.prepareRequestBody(endpoint.body_type, endpoint.body_content, testData);
    }

    // Add query parameters from test data
    if (testData.queryParams) {
      config.params = testData.queryParams;
    }

    return config;
  }

  /**
   * Add authentication to request configuration
   */
  async addAuthentication(config, authType, authConfig) {
    switch (authType) {
      case 'apiKey':
        config.headers[authConfig.apiKeyHeader || 'X-API-Key'] = authConfig.apiKey;
        break;
      
      case 'bearer':
        config.headers['Authorization'] = `Bearer ${authConfig.bearerToken}`;
        break;
      
      case 'basic':
        const credentials = Buffer.from(`${authConfig.username}:${authConfig.password}`).toString('base64');
        config.headers['Authorization'] = `Basic ${credentials}`;
        break;
      
      case 'oauth2':
        // For OAuth2, we would need to handle token refresh
        // This is a simplified version
        if (authConfig.accessToken) {
          config.headers['Authorization'] = `Bearer ${authConfig.accessToken}`;
        }
        break;
    }
  }

  /**
   * Prepare request body based on body type
   */
  prepareRequestBody(bodyType, bodyContent, testData) {
    switch (bodyType) {
      case 'json':
        return typeof bodyContent === 'string' ? JSON.parse(bodyContent) : bodyContent;
      
      case 'form':
        const formData = new URLSearchParams();
        Object.entries(bodyContent).forEach(([key, value]) => {
          formData.append(key, value);
        });
        return formData;
      
      case 'raw':
        return bodyContent;
      
      default:
        return bodyContent;
    }
  }

  /**
   * Parse response data using response parser configuration
   */
  parseResponseData(responseData, responseParser, dataPath) {
    try {
      // Simple JSONPath-like parsing
      if (dataPath === '$') {
        return responseData;
      }
      
      // For more complex parsing, you might want to use a JSONPath library
      // This is a simplified version
      const pathParts = dataPath.replace('$', '').split('.');
      let result = responseData;
      
      for (const part of pathParts) {
        if (part && result && typeof result === 'object') {
          result = result[part];
        }
      }
      
      return result;
    } catch (error) {
      console.error('Error parsing response data:', error);
      return responseData;
    }
  }

  /**
   * Record test result in database
   */
  async recordTestResult(endpointId, testType, testResult) {
    try {
      const query = `
        INSERT INTO api_endpoint_tests (
          endpoint_id, test_type, status_code, response_time, response_size,
          success, error_message, response_headers, response_body, test_data
        ) VALUES (
          @endpoint_id, @test_type, @status_code, @response_time, @response_size,
          @success, @error_message, @response_headers, @response_body, @test_data
        )
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      
      request.input('endpoint_id', sql.Int, endpointId);
      request.input('test_type', sql.NVarChar, testType);
      request.input('status_code', sql.Int, testResult.statusCode);
      request.input('response_time', sql.Int, testResult.responseTime);
      request.input('response_size', sql.Int, testResult.responseSize);
      request.input('success', sql.Bit, testResult.success);
      request.input('error_message', sql.NVarChar, testResult.errorMessage);
      request.input('response_headers', sql.NVarChar, JSON.stringify(testResult.responseHeaders));
      request.input('response_body', sql.NVarChar, testResult.responseBody);
      request.input('test_data', sql.NVarChar, JSON.stringify(testResult.testData));

      await request.query(query);
    } catch (error) {
      console.error('Error recording test result:', error);
    }
  }

  /**
   * Update endpoint statistics
   */
  async updateEndpointStats(endpointId, success) {
    try {
      const query = `
        UPDATE api_endpoints 
        SET 
          test_count = test_count + 1,
          success_count = success_count + @successIncrement,
          error_count = error_count + @errorIncrement,
          last_tested = GETDATE(),
          last_success = CASE WHEN @success = 1 THEN GETDATE() ELSE last_success END,
          last_error = CASE WHEN @success = 0 THEN @errorMessage ELSE last_error END
        WHERE id = @endpoint_id
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      
      request.input('endpoint_id', sql.Int, endpointId);
      request.input('success', sql.Bit, success);
      request.input('successIncrement', sql.Int, success ? 1 : 0);
      request.input('errorIncrement', sql.Int, success ? 0 : 1);
      request.input('errorMessage', sql.NVarChar, success ? null : 'Test failed');

      await request.query(query);
    } catch (error) {
      console.error('Error updating endpoint stats:', error);
    }
  }

  /**
   * Get test history for an endpoint
   */
  async getTestHistory(req, res) {
    try {
      const { id } = req.params;
      const { organizationId } = req.user;
      const { page = 1, limit = 20 } = req.query;

      const offset = (page - 1) * limit;

      // Verify endpoint belongs to organization
      const checkQuery = `
        SELECT id FROM api_endpoints 
        WHERE id = @id AND organization_id = @organizationId
      `;
      
      const pool = await mssqlConnection.getConnection();
      const checkRequest = pool.request();
      checkRequest.input('id', sql.Int, id);
      checkRequest.input('organizationId', sql.Int, organizationId);
      
      const checkResult = await checkRequest.query(checkQuery);

      if (checkResult.recordset.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'API endpoint not found'
        });
      }

      const query = `
        SELECT 
          id, test_type, status_code, response_time, response_size,
          success, error_message, response_headers, response_body, test_data,
          created_at
        FROM api_endpoint_tests 
        WHERE endpoint_id = @endpoint_id
        ORDER BY created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `;

      const request = pool.request();
      request.input('endpoint_id', sql.Int, id);
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, parseInt(limit));

      const result = await request.query(query);

      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM api_endpoint_tests WHERE endpoint_id = @endpoint_id`;
      const countRequest = pool.request();
      countRequest.input('endpoint_id', sql.Int, id);
      
      const countResult = await countRequest.query(countQuery);
      const total = countResult.recordset[0].total;

      // Parse JSON fields
      const tests = result.recordset.map(test => ({
        ...test,
        response_headers: test.response_headers ? JSON.parse(test.response_headers) : {},
        test_data: test.test_data ? JSON.parse(test.test_data) : {}
      }));

      res.json({
        success: true,
        data: {
          tests,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
          }
        }
      });

    } catch (error) {
      console.error('Error fetching test history:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch test history',
        error: error.message
      });
    }
  }

  /**
   * Health check for API management service
   */
  async healthCheck(req, res) {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_endpoints,
          SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_endpoints,
          AVG(CAST(success_count AS FLOAT) / NULLIF(test_count, 0)) as avg_success_rate
        FROM api_endpoints
      `;

      const pool = await mssqlConnection.getConnection();
      const request = pool.request();
      
      const result = await request.query(query);
      const stats = result.recordset[0];

      res.json({
        success: true,
        message: 'API Management Service is healthy',
        timestamp: new Date().toISOString(),
        stats: {
          totalEndpoints: stats.total_endpoints,
          activeEndpoints: stats.active_endpoints,
          averageSuccessRate: stats.avg_success_rate ? Math.round(stats.avg_success_rate * 100) / 100 : 0
        }
      });

    } catch (error) {
      console.error('Health check error:', error);
      res.status(500).json({
        success: false,
        message: 'API Management Service is unhealthy',
        error: error.message
      });
    }
  }
}

module.exports = new ApiManagementController();
