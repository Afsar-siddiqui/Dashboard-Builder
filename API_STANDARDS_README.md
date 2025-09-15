# API Standards & Guidelines

## Overview
This document establishes consistent patterns and rules for all API endpoints across the dashboard builder application. Following these standards ensures maintainability, scalability, and developer experience.

## Table of Contents
1. [General API Standards](#general-api-standards)
2. [CRUD Operations Standards](#crud-operations-standards)
3. [Response Format Standards](#response-format-standards)
4. [Error Handling Standards](#error-handling-standards)
5. [Authentication & Authorization](#authentication--authorization)
6. [Field Naming Conventions](#field-naming-conventions)
7. [Database Connection Standards](#database-connection-standards)
8. [Validation Standards](#validation-standards)
9. [Implementation Examples](#implementation-examples)
10. [Code Review Checklist](#code-review-checklist)

---

## General API Standards

### 1. HTTP Methods
- **GET**: Retrieve data (list or single item)
- **POST**: Create new resources
- **PUT**: Update entire resource (replace)
- **PATCH**: Partial update of resource
- **DELETE**: Remove resource

### 2. URL Patterns
```
GET    /api/{resource}           # List all resources
GET    /api/{resource}/{id}      # Get single resource
POST   /api/{resource}           # Create new resource
PUT    /api/{resource}/{id}      # Update entire resource
PATCH  /api/{resource}/{id}      # Partial update
DELETE /api/{resource}/{id}      # Delete resource
```

### 3. Query Parameters (for GET endpoints)
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10, max: 100)
- `search`: Search term
- `sort`: Sort field
- `order`: Sort direction (asc/desc)
- `filter`: Additional filters

---

## CRUD Operations Standards

### 1. GET All Resources (List)
```javascript
// Route: GET /api/{resource}
async getResources(req, res) {
  try {
    const { organizationId } = req.user;
    const { page = 1, limit = 10, search = '', sort = 'created_at', order = 'desc' } = req.query;

    // Validate pagination
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    // Build query with filters
    let whereClause = 'WHERE organization_id = @organizationId';
    const request = pool.request();
    request.input('organizationId', sql.Int, organizationId);

    if (search) {
      whereClause += ' AND (name LIKE @search OR description LIKE @search)';
      request.input('search', sql.NVarChar, `%${search}%`);
    }

    // Execute query
    const query = `
      SELECT * FROM {table_name} 
      ${whereClause}
      ORDER BY ${sort} ${order.toUpperCase()}
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;
    
    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, limitNum);
    
    const result = await request.query(query);

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM {table_name} ${whereClause}`;
    const countResult = await request.query(countQuery);
    const total = countResult.recordset[0].total;

    res.json({
      success: true,
      data: result.recordset,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: total,
        totalPages: Math.ceil(total / limitNum)
      }
    });

  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch resources',
      error: error.message
    });
  }
}
```

### 2. GET Single Resource
```javascript
// Route: GET /api/{resource}/{id}
async getResource(req, res) {
  try {
    const { id } = req.params;
    const { organizationId } = req.user;

    const pool = await mssqlConnection.getConnection();
    const request = pool.request();
    request.input('id', sql.Int, id);
    request.input('organizationId', sql.Int, organizationId);

    const query = `
      SELECT * FROM {table_name} 
      WHERE id = @id AND organization_id = @organizationId
    `;

    const result = await request.query(query);

    if (result.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.json({
      success: true,
      data: result.recordset[0]
    });

  } catch (error) {
    console.error('Error fetching resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch resource',
      error: error.message
    });
  }
}
```

### 3. CREATE Resource
```javascript
// Route: POST /api/{resource}
async createResource(req, res) {
  try {
    const { organizationId } = req.user;
    const userId = req.user.id;
    const resourceData = req.body;

    // Validate required fields
    const requiredFields = ['name']; // Define per resource
    for (const field of requiredFields) {
      if (!resourceData[field]) {
        return res.status(400).json({
          success: false,
          message: `${field} is required`
        });
      }
    }

    const pool = await mssqlConnection.getConnection();
    const request = pool.request();

    // Add all fields to request
    Object.keys(resourceData).forEach(key => {
      const dbColumn = fieldMapping[key] || key;
      const value = resourceData[key];
      const type = getFieldType(dbColumn, value);
      request.input(key, type, value);
    });

    request.input('organization_id', sql.Int, organizationId);
    request.input('created_by', sql.Int, userId);

    const query = `
      INSERT INTO {table_name} (${Object.keys(resourceData).map(key => fieldMapping[key] || key).join(', ')}, organization_id, created_by)
      VALUES (${Object.keys(resourceData).map(key => `@${key}`).join(', ')}, @organization_id, @created_by)
      SELECT SCOPE_IDENTITY() as id
    `;

    const result = await request.query(query);
    const resourceId = result.recordset[0].id;

    res.status(201).json({
      success: true,
      message: 'Resource created successfully',
      data: { id: resourceId }
    });

  } catch (error) {
    console.error('Error creating resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create resource',
      error: error.message
    });
  }
}
```

### 4. UPDATE Resource
```javascript
// Route: PUT /api/{resource}/{id}
async updateResource(req, res) {
  try {
    const { id } = req.params;
    const { organizationId } = req.user;
    const userId = req.user.id;
    const updateData = req.body;

    // Check if resource exists
    const pool = await mssqlConnection.getConnection();
    const checkRequest = pool.request();
    checkRequest.input('id', sql.Int, id);
    checkRequest.input('organizationId', sql.Int, organizationId);

    const checkQuery = `SELECT id FROM {table_name} WHERE id = @id AND organization_id = @organizationId`;
    const checkResult = await checkRequest.query(checkQuery);

    if (checkResult.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    // Build dynamic update query
    const updateFields = [];
    const updateRequest = pool.request();
    updateRequest.input('id', sql.Int, id);
    updateRequest.input('updated_by', sql.Int, userId);

    Object.keys(updateData).forEach(key => {
      if (key !== 'id' && updateData[key] !== undefined) {
        const dbColumn = fieldMapping[key] || key;
        updateFields.push(`${dbColumn} = @${key}`);
        
        const value = updateData[key];
        const type = getFieldType(dbColumn, value);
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
      UPDATE {table_name} 
      SET ${updateFields.join(', ')}
      WHERE id = @id
    `;

    await updateRequest.query(query);

    res.json({
      success: true,
      message: 'Resource updated successfully'
    });

  } catch (error) {
    console.error('Error updating resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update resource',
      error: error.message
    });
  }
}
```

### 5. DELETE Resource
```javascript
// Route: DELETE /api/{resource}/{id}
async deleteResource(req, res) {
  try {
    const { id } = req.params;
    const { organizationId } = req.user;

    const pool = await mssqlConnection.getConnection();
    const request = pool.request();
    request.input('id', sql.Int, id);
    request.input('organizationId', sql.Int, organizationId);

    const query = `
      DELETE FROM {table_name} 
      WHERE id = @id AND organization_id = @organizationId
    `;

    const result = await request.query(query);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.json({
      success: true,
      message: 'Resource deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete resource',
      error: error.message
    });
  }
}
```

---

## Response Format Standards

### 1. Success Responses

#### List Response
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

#### Single Item Response
```json
{
  "success": true,
  "data": { ... }
}
```

#### Create Response
```json
{
  "success": true,
  "message": "Resource created successfully",
  "data": { "id": 123 }
}
```

#### Update/Delete Response
```json
{
  "success": true,
  "message": "Resource updated successfully"
}
```

### 2. Error Responses

#### Validation Error (400)
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "field1": "Field1 is required",
    "field2": "Field2 must be a valid email"
  }
}
```

#### Not Found Error (404)
```json
{
  "success": false,
  "message": "Resource not found"
}
```

#### Server Error (500)
```json
{
  "success": false,
  "message": "Internal server error",
  "error": "Detailed error message for debugging"
}
```

---

## Error Handling Standards

### 1. HTTP Status Codes
- **200**: Success (GET, PUT, PATCH, DELETE)
- **201**: Created (POST)
- **400**: Bad Request (validation errors)
- **401**: Unauthorized (authentication required)
- **403**: Forbidden (insufficient permissions)
- **404**: Not Found
- **409**: Conflict (duplicate resource)
- **422**: Unprocessable Entity (validation failed)
- **500**: Internal Server Error

### 2. Error Response Structure
```javascript
// Always include these fields
{
  "success": false,
  "message": "Human-readable error message",
  "error": "Technical error details (development only)",
  "code": "ERROR_CODE" // Optional error code
}
```

---

## Authentication & Authorization

### 1. Required Middleware
```javascript
// All protected routes must use:
router.get('/resource', authenticate, createRateLimiter(), controller.getResources);
router.post('/resource', authenticate, createRateLimiter(), controller.createResource);
router.put('/resource/:id', authenticate, createRateLimiter(), controller.updateResource);
router.delete('/resource/:id', authenticate, createRateLimiter(), controller.deleteResource);
```

### 2. User Context
```javascript
// Always extract from req.user:
const { organizationId } = req.user;
const userId = req.user.id;

// Always validate organization context
if (!organizationId) {
  return res.status(400).json({
    success: false,
    message: 'Organization context required'
  });
}
```

---

## Field Naming Conventions

### 1. Frontend to Database Mapping
```javascript
const fieldMapping = {
  // Common fields
  'createdAt': 'created_at',
  'updatedAt': 'updated_at',
  'isActive': 'is_active',
  
  // Resource-specific fields
  'retryCount': 'retry_count',
  'rateLimit': 'rate_limit',
  'cacheEnabled': 'cache_enabled',
  'cacheDuration': 'cache_duration',
  'bodyType': 'body_type',
  'bodyContent': 'body_content',
  'authType': 'auth_type',
  'authConfig': 'auth_config',
  'responseParser': 'response_parser',
  'dataPath': 'data_path'
};
```

### 2. Field Type Detection
```javascript
function getFieldType(columnName, value) {
  // Integer fields
  if (['timeout', 'retry_count', 'rate_limit', 'cache_duration', 'organization_id', 'created_by', 'updated_by'].includes(columnName)) {
    return sql.Int;
  }
  
  // Boolean fields
  if (['cache_enabled', 'is_active'].includes(columnName)) {
    return sql.Bit;
  }
  
  // JSON fields
  if (['headers', 'auth_config', 'response_parser', 'body_content'].includes(columnName)) {
    return sql.NVarChar;
  }
  
  // Default to string
  return sql.NVarChar;
}
```

---

## Database Connection Standards

### 1. Connection Pool Usage
```javascript
// Always use connection pool
const pool = await mssqlConnection.getConnection();
const request = pool.request();

// Add parameters
request.input('paramName', sql.Type, value);

// Execute query
const result = await request.query(query);
```

### 2. Parameter Binding
```javascript
// Always use parameterized queries
const query = 'SELECT * FROM table WHERE id = @id AND organization_id = @orgId';
request.input('id', sql.Int, id);
request.input('orgId', sql.Int, organizationId);
```

---

## Validation Standards

### 1. Required Field Validation
```javascript
const requiredFields = ['name', 'description'];
for (const field of requiredFields) {
  if (!data[field] || data[field].toString().trim() === '') {
    return res.status(400).json({
      success: false,
      message: `${field} is required`
    });
  }
}
```

### 2. Data Type Validation
```javascript
// Validate integers
if (data.timeout && (isNaN(data.timeout) || data.timeout < 0)) {
  return res.status(400).json({
    success: false,
    message: 'Timeout must be a positive number'
  });
}

// Validate booleans
if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
  return res.status(400).json({
    success: false,
    message: 'isActive must be a boolean value'
  });
}
```

---

## Implementation Examples

### 1. Complete Controller Template
```javascript
const mssqlConnection = require('../database/mssqlConnection');
const sql = require('mssql');

class ResourceController {
  // Field mapping for frontend to database conversion
  static fieldMapping = {
    'createdAt': 'created_at',
    'updatedAt': 'updated_at',
    'isActive': 'is_active'
    // Add resource-specific mappings
  };

  // Get field type for SQL parameter binding
  static getFieldType(columnName, value) {
    if (['id', 'organization_id', 'created_by', 'updated_by'].includes(columnName)) {
      return sql.Int;
    }
    if (['is_active'].includes(columnName)) {
      return sql.Bit;
    }
    return sql.NVarChar;
  }

  // GET all resources
  async getResources(req, res) {
    // Implementation following the standard pattern
  }

  // GET single resource
  async getResource(req, res) {
    // Implementation following the standard pattern
  }

  // CREATE resource
  async createResource(req, res) {
    // Implementation following the standard pattern
  }

  // UPDATE resource
  async updateResource(req, res) {
    // Implementation following the standard pattern
  }

  // DELETE resource
  async deleteResource(req, res) {
    // Implementation following the standard pattern
  }
}

module.exports = new ResourceController();
```

### 2. Route Configuration
```javascript
const express = require('express');
const router = express.Router();
const resourceController = require('../controllers/resourceController');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimiter');

// Apply authentication to all routes
router.use(authenticate);

// CRUD routes
router.get('/', createRateLimiter(), resourceController.getResources);
router.get('/:id', createRateLimiter(), resourceController.getResource);
router.post('/', createRateLimiter(), resourceController.createResource);
router.put('/:id', createRateLimiter(), resourceController.updateResource);
router.delete('/:id', createRateLimiter(), resourceController.deleteResource);

module.exports = router;
```

---

## Code Review Checklist

### Before Submitting Code:
- [ ] All CRUD operations follow the standard patterns
- [ ] Response format matches the standards
- [ ] Error handling is consistent
- [ ] Field mapping is implemented for frontend/database conversion
- [ ] Authentication middleware is applied
- [ ] Rate limiting is implemented
- [ ] Parameterized queries are used (no SQL injection)
- [ ] Organization context is validated
- [ ] Required field validation is implemented
- [ ] HTTP status codes are appropriate
- [ ] Console logging is added for debugging
- [ ] Database connection pool is used correctly

### Testing Checklist:
- [ ] GET list returns paginated results
- [ ] GET single returns 404 for non-existent resource
- [ ] POST creates resource with proper validation
- [ ] PUT updates resource with proper validation
- [ ] DELETE removes resource and returns 404 for non-existent
- [ ] All endpoints require authentication
- [ ] Organization isolation is enforced
- [ ] Error responses follow standard format

---

## Migration Guide

### For Existing Controllers:
1. **Update Response Format**: Ensure all responses follow the standard format
2. **Add Field Mapping**: Implement frontend to database field mapping
3. **Standardize Error Handling**: Use consistent error response structure
4. **Add Validation**: Implement required field validation
5. **Update Database Queries**: Use connection pool and parameterized queries
6. **Add Authentication**: Ensure all routes are protected

### For New Controllers:
1. **Use Template**: Start with the provided controller template
2. **Follow Standards**: Implement all CRUD operations using standard patterns
3. **Add Tests**: Write tests for all endpoints
4. **Document**: Add JSDoc comments for all methods

---

## Conclusion

Following these standards ensures:
- **Consistency**: All APIs behave the same way
- **Maintainability**: Easy to understand and modify
- **Scalability**: Patterns work for any resource type
- **Security**: Proper authentication and validation
- **Developer Experience**: Predictable API behavior

**Remember**: Consistency is key to a maintainable codebase. Always follow these standards when creating or modifying API endpoints.
