# Migration Guide: Updating Existing Controllers

This guide helps you migrate existing controllers to follow the new API standards.

## Overview

The new standards provide:
- Consistent response formats
- Standardized error handling
- Field mapping utilities
- Validation helpers
- Database connection patterns

## Step-by-Step Migration

### 1. Install Helper Utilities

First, ensure the `ApiHelpers` utility is available:

```javascript
const ApiHelpers = require('../utils/apiHelpers');
```

### 2. Update Response Formats

#### Before (Inconsistent):
```javascript
// Different response formats across controllers
res.json({ data: result });  // Some controllers
res.json({ success: true, data: result });  // Other controllers
res.json(result);  // Yet other controllers
```

#### After (Consistent):
```javascript
// Use ApiHelpers for consistent responses
res.json(ApiHelpers.createSuccessResponse(data, message, pagination));
```

### 3. Standardize Error Handling

#### Before (Inconsistent):
```javascript
// Different error formats
res.status(400).json({ error: 'Bad request' });
res.status(404).json({ message: 'Not found' });
res.status(500).json({ success: false, error: error.message });
```

#### After (Consistent):
```javascript
// Use ApiHelpers for consistent error responses
const { response, statusCode } = ApiHelpers.createErrorResponse(
  'Error message',
  400,
  validationErrors,  // optional
  error.message      // optional
);
res.status(statusCode).json(response);
```

### 4. Implement Field Mapping

#### Before (Manual mapping):
```javascript
// Manual field conversion in each method
const data = {
  retryCount: req.body.retryCount,
  rateLimit: req.body.rateLimit,
  cacheEnabled: req.body.cacheEnabled
};
```

#### After (Automatic mapping):
```javascript
// Use ApiHelpers for automatic field mapping
const mappedData = ApiHelpers.mapFieldsToDatabase(req.body);
```

### 5. Update Database Queries

#### Before (Inconsistent connection handling):
```javascript
// Some controllers use different patterns
const result = await sql.query(query, params);
const result = await pool.request().query(query);
```

#### After (Consistent pattern):
```javascript
// Always use connection pool with parameterized queries
const pool = await mssqlConnection.getConnection();
const request = pool.request();
request.input('paramName', sql.Type, value);
const result = await request.query(query);
```

### 6. Add Validation

#### Before (No validation):
```javascript
// Direct database operations without validation
const data = req.body;
await request.query(insertQuery);
```

#### After (With validation):
```javascript
// Validate required fields
const validation = ApiHelpers.validateRequiredFields(data, requiredFields);
if (!validation.isValid) {
  const { response, statusCode } = ApiHelpers.createErrorResponse(
    'Validation failed',
    400,
    validation.errors
  );
  return res.status(statusCode).json(response);
}
```

## Controller-Specific Migration Examples

### Example 1: API Management Controller

#### Current Issues:
- Inconsistent response formats
- Manual field mapping
- Different error handling patterns

#### Migration Steps:

1. **Add ApiHelpers import:**
```javascript
const ApiHelpers = require('../utils/apiHelpers');
```

2. **Update getApiEndpoints method:**
```javascript
// Before
res.json({
  success: true,
  data: {
    endpoints,
    pagination: { ... }
  }
});

// After
res.json(ApiHelpers.createSuccessResponse(endpoints, null, pagination));
```

3. **Update field mapping:**
```javascript
// Before
const fieldMapping = {
  'retryCount': 'retry_count',
  'rateLimit': 'rate_limit',
  // ... manual mapping
};

// After
// Use ApiHelpers.fieldMapping (already includes common mappings)
const mappedData = ApiHelpers.mapFieldsToDatabase(updateData);
```

4. **Update error handling:**
```javascript
// Before
res.status(500).json({
  success: false,
  message: 'Failed to create API endpoint',
  error: error.message
});

// After
const { response, statusCode } = ApiHelpers.createErrorResponse(
  'Failed to create API endpoint',
  500,
  null,
  error.message
);
res.status(statusCode).json(response);
```

### Example 2: Database Controller

#### Current Issues:
- Different response patterns
- Inconsistent error handling
- Manual JSON field processing

#### Migration Steps:

1. **Update executed queries response:**
```javascript
// Before
const queries = result.recordset.map(row => ({
  id: row.id,
  name: row.name,
  // ... manual mapping
}));

// After
const processedData = result.recordset.map(item => 
  ApiHelpers.parseJsonFields(item, ['tags', 'resultColumns'])
);
const mappedData = processedData.map(item => 
  ApiHelpers.mapFieldsToFrontend(item)
);
```

2. **Standardize error responses:**
```javascript
// Before
res.status(404).json({ error: 'Query not found' });

// After
const { response, statusCode } = ApiHelpers.createErrorResponse(
  'Query not found',
  404
);
res.status(statusCode).json(response);
```

## Testing Your Migration

### 1. Test All CRUD Operations

```bash
# Test GET (list)
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/resources

# Test GET (single)
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/resources/1

# Test POST (create)
curl -X POST -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"name":"Test","description":"Test description"}' \
  http://localhost:3000/api/resources

# Test PUT (update)
curl -X PUT -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"name":"Updated Test"}' \
  http://localhost:3000/api/resources/1

# Test DELETE
curl -X DELETE -H "Authorization: Bearer <token>" http://localhost:3000/api/resources/1
```

### 2. Verify Response Formats

All responses should follow the standard format:

```json
{
  "success": true,
  "data": { ... },
  "message": "Optional message",
  "pagination": { ... }  // For list endpoints only
}
```

### 3. Check Error Handling

All errors should follow the standard format:

```json
{
  "success": false,
  "message": "Human-readable message",
  "errors": { ... },  // For validation errors
  "error": "Technical details"  // For server errors
}
```

## Common Migration Issues

### Issue 1: Field Mapping Conflicts

**Problem:** Custom field mappings conflict with ApiHelpers mappings.

**Solution:** Extend ApiHelpers.fieldMapping or create custom mapping:

```javascript
const customMapping = {
  ...ApiHelpers.fieldMapping,
  'customField': 'custom_field'
};
```

### Issue 2: JSON Field Processing

**Problem:** Different JSON field names across controllers.

**Solution:** Specify custom JSON fields:

```javascript
const processedData = ApiHelpers.parseJsonFields(data, ['customJsonField']);
```

### Issue 3: Validation Requirements

**Problem:** Different validation rules per controller.

**Solution:** Define controller-specific validation:

```javascript
const requiredFields = ['name', 'email'];  // Controller-specific
const fieldTypes = {
  name: 'string',
  email: 'email',
  age: 'number'
};
```

## Migration Checklist

- [ ] Import ApiHelpers utility
- [ ] Update all response formats to use ApiHelpers.createSuccessResponse()
- [ ] Update all error handling to use ApiHelpers.createErrorResponse()
- [ ] Implement field mapping using ApiHelpers.mapFieldsToDatabase()
- [ ] Add validation using ApiHelpers.validateRequiredFields()
- [ ] Update database queries to use connection pool consistently
- [ ] Test all CRUD operations
- [ ] Verify response format consistency
- [ ] Update documentation
- [ ] Remove old manual field mapping code

## Benefits After Migration

1. **Consistency:** All APIs behave the same way
2. **Maintainability:** Easier to understand and modify
3. **Scalability:** Patterns work for any resource type
4. **Developer Experience:** Predictable API behavior
5. **Error Handling:** Consistent error responses
6. **Field Mapping:** Automatic frontend/database conversion
7. **Validation:** Standardized validation patterns

## Need Help?

If you encounter issues during migration:

1. Check the template controller for reference
2. Review the API standards documentation
3. Test with the provided curl commands
4. Verify field mappings are correct
5. Ensure all required fields are validated

Remember: The goal is consistency across all controllers. Take your time to ensure each controller follows the same patterns.
