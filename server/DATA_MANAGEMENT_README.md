# Data Management Service - Auto-Discovery & Table Creation

## Overview

The Data Management Service provides automatic table creation and schema inference for MS SQL Server (and other databases) based on uploaded data files. This service eliminates the need for manual database schema design by automatically analyzing data structure and creating optimized tables.

## Features

### 🚀 **Auto-Discovery**
- **Smart Schema Inference**: Automatically detects data types from sample values
- **Multi-Format Support**: CSV, Excel (.xlsx, .xls), and JSON files
- **Intelligent Type Mapping**: Maps JavaScript types to optimal SQL Server data types
- **Column Analysis**: Analyzes data distribution and provides optimization recommendations

### 🗄️ **Automatic Table Creation**
- **Dynamic Table Generation**: Creates tables with appropriate data types and constraints
- **Primary Key Detection**: Automatically identifies and sets primary keys for ID columns
- **Index Optimization**: Creates performance indexes for frequently queried columns
- **Data Insertion**: Automatically inserts all data after table creation

### 📊 **Data Processing**
- **Excel Serial Date Handling**: Converts Excel date numbers to proper SQL Server dates
- **Type Validation**: Ensures data integrity during insertion
- **Null Value Handling**: Properly handles missing data
- **Bulk Insert Optimization**: Efficient data insertion for large datasets

## How It Works

### 1. File Upload & Processing
```
User Uploads File → System Analyzes Structure → Generates Schema → Stores Metadata
```

### 2. Schema Inference Process
```
Sample Data → Type Analysis → SQL Type Mapping → Schema Generation → Validation
```

### 3. Table Creation Flow
```
Schema Validation → Connection Test → Table Existence Check → CREATE TABLE → Data Insert
```

## Supported File Formats

### CSV Files
- **Encoding**: UTF-8, ASCII
- **Delimiters**: Comma, semicolon, tab
- **Headers**: First row as column names
- **Data Types**: Auto-detected from content

### Excel Files (.xlsx, .xls)
- **Sheets**: First sheet automatically selected
- **Headers**: First row as column names
- **Data Types**: Preserves Excel data types
- **Dates**: Handles Excel serial dates automatically

### JSON Files
- **Format**: Array of objects or single object
- **Structure**: Flexible nested object support
- **Data Types**: Inferred from JavaScript types

## Data Type Mapping

### String Types
| JavaScript Type | SQL Server Type | Conditions |
|----------------|-----------------|------------|
| String ≤ 50 chars | `NVARCHAR(50)` | Default for short strings |
| String ≤ 255 chars | `NVARCHAR(255)` | Standard text field |
| String ≤ 1000 chars | `NVARCHAR(1000)` | Medium text field |
| String > 1000 chars | `NVARCHAR(MAX)` | Long text content |
| Date String | `DATETIME2` | Matches date patterns |
| GUID String | `UNIQUEIDENTIFIER` | Valid GUID format |
| Boolean String | `BIT` | true/false, yes/no, 1/0 |

### Numeric Types
| JavaScript Type | SQL Server Type | Conditions |
|----------------|-----------------|------------|
| Integer | `INT` | -2,147,483,648 to 2,147,483,647 |
| Large Integer | `BIGINT` | Beyond INT range |
| Decimal | `DECIMAL(18,4)` | Floating point numbers |
| Excel Date | `DATETIME2` | Excel serial date numbers |

### Other Types
| JavaScript Type | SQL Server Type | Notes |
|----------------|-----------------|-------|
| Boolean | `BIT` | true/false values |
| Date Object | `DATETIME2` | JavaScript Date instances |
| Null/Undefined | `NVARCHAR(255)` | Default nullable type |

## API Endpoints

### File Upload
```http
POST /api/data-management/upload
Content-Type: multipart/form-data

file: [CSV/Excel/JSON file]
```

**Response:**
```json
{
  "success": true,
  "message": "File processed successfully",
  "data": {
    "tableName": "sales_data_123456",
    "fileName": "sales_report.xlsx",
    "recordCount": 1500,
    "columns": [
      {
        "name": "order_id",
        "dataType": "INT",
        "sampleValues": ["1001", "1002", "1003"]
      }
    ],
    "schema": { ... }
  }
}
```

### Create Table in Database
```http
POST /api/data-management/create-table
Content-Type: application/json

{
  "tableName": "sales_data_123456",
  "connectionConfig": {
    "driver": "mssql",
    "server": "localhost",
    "database": "dashboard_db",
    "user": "username",
    "password": "password"
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Table sales_data_123456 created successfully with 1500 records",
  "tableName": "sales_data_123456",
  "action": "created",
  "recordCount": 1500,
  "schema": { ... }
}
```

### Get Uploaded Files
```http
GET /api/data-management/files
```

### Preview Data
```http
GET /api/data-management/preview/sales_data_123456?page=1&pageSize=50
```

### Validate Schema
```http
POST /api/data-management/validate-schema
Content-Type: application/json

{
  "schema": {
    "name": "test_table",
    "columns": [...]
  }
}
```

### Analyze Data
```http
POST /api/data-management/analyze-data
Content-Type: application/json

{
  "data": [...],
  "columns": [...]
}
```

## Configuration

### File Upload Limits
- **Maximum File Size**: 50MB
- **Allowed Extensions**: .csv, .xlsx, .xls, .json
- **Rate Limiting**: 10 uploads per 15 minutes per IP

### Database Connection
- **Supported Drivers**: MS SQL Server, MySQL, PostgreSQL
- **Connection Pooling**: Automatic connection management
- **Timeout**: 10 seconds for operations
- **SSL**: Configurable per database type

## Error Handling

### Common Error Scenarios
1. **File Too Large**: Returns 413 status with size limit info
2. **Invalid File Type**: Returns 400 status with allowed types
3. **Database Connection Failed**: Returns 503 status with connection details
4. **Schema Validation Failed**: Returns 400 status with validation errors
5. **Table Already Exists**: Returns success with "exists" action

### Error Response Format
```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error information",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Performance Features

### Optimization Strategies
- **Bulk Insert**: Efficient data insertion for large datasets
- **Smart Indexing**: Automatic index creation for performance
- **Connection Pooling**: Reuses database connections
- **Memory Management**: Processes files in chunks when needed

### Monitoring
- **Health Check**: `/api/data-management/health`
- **Statistics**: File counts, schema counts, upload timestamps
- **Rate Limiting**: Prevents abuse and ensures fair usage

## Security Features

### Input Validation
- **File Type Validation**: Only allows safe file formats
- **Schema Validation**: Validates column names and data types
- **SQL Injection Prevention**: Parameterized queries and validation

### Access Control
- **Rate Limiting**: Prevents abuse and DoS attacks
- **File Size Limits**: Prevents large file uploads
- **Input Sanitization**: Cleans file names and content

## Usage Examples

### 1. Upload Excel File and Create Table
```javascript
// 1. Upload file
const formData = new FormData();
formData.append('file', excelFile);

const uploadResponse = await fetch('/api/data-management/upload', {
  method: 'POST',
  body: formData
});

const { data: { tableName } } = await uploadResponse.json();

// 2. Create table in database
const createTableResponse = await fetch('/api/data-management/create-table', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tableName,
    connectionConfig: {
      driver: 'mssql',
      server: 'localhost',
      database: 'dashboard_db',
      user: 'username',
      password: 'password'
    }
  })
});

const result = await createTableResponse.json();
console.log(`Table created: ${result.message}`);
```

### 2. Preview Data Before Creation
```javascript
// Get data preview
const previewResponse = await fetch(`/api/data-management/preview/${tableName}?pageSize=100`);
const preview = await previewResponse.json();

// Display preview data
console.log('Columns:', preview.data.columns);
console.log('Sample Data:', preview.data.data);
console.log('Totals:', preview.data.totals);
```

### 3. Validate Schema
```javascript
// Validate schema before creation
const validationResponse = await fetch('/api/data-management/validate-schema', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ schema: tableSchema })
});

const validation = await validationResponse.json();
if (validation.success) {
  console.log('Schema is valid');
} else {
  console.log('Schema validation failed:', validation.message);
}
```

## Best Practices

### File Preparation
1. **Clean Data**: Remove empty rows and columns before upload
2. **Consistent Headers**: Use clear, descriptive column names
3. **Data Types**: Ensure consistent data types within columns
4. **File Size**: Keep files under 50MB for optimal performance

### Database Considerations
1. **Naming**: Tables are auto-named with timestamps for uniqueness
2. **Indexes**: Automatic index creation for performance
3. **Data Types**: Review inferred types and adjust if needed
4. **Backup**: Always backup database before bulk operations

### Performance Tips
1. **Batch Processing**: Process large files in smaller chunks
2. **Connection Management**: Use connection pooling for multiple operations
3. **Monitoring**: Check health endpoint for service status
4. **Error Handling**: Implement proper error handling for production use

## Troubleshooting

### Common Issues

#### File Upload Fails
- Check file size (max 50MB)
- Verify file format (.csv, .xlsx, .xls, .json)
- Check rate limiting (10 uploads per 15 minutes)

#### Table Creation Fails
- Verify database connection settings
- Check database permissions
- Ensure table name doesn't conflict
- Review schema validation errors

#### Data Type Issues
- Excel dates may appear as numbers
- Large strings may be truncated
- Numeric precision may be limited

### Debug Information
- Check server logs for detailed error messages
- Use health endpoint for service status
- Review schema validation before table creation
- Monitor rate limiting headers in responses

## Future Enhancements

### Planned Features
- **Schema Templates**: Predefined schemas for common data types
- **Data Transformation**: Built-in data cleaning and transformation
- **Bulk Operations**: Support for multiple file uploads
- **Advanced Analytics**: Data quality metrics and insights
- **Custom Validations**: User-defined validation rules

### Integration Opportunities
- **Dashboard Builder**: Direct integration with chart components
- **Data Sources**: Integration with existing data source management
- **Workflow Engine**: Automated data processing pipelines
- **API Gateway**: Centralized data management API

## Support

For issues and questions:
1. Check the health endpoint: `/api/data-management/health`
2. Review server logs for error details
3. Validate schemas before table creation
4. Test with smaller files first
5. Verify database connection settings

---

**Note**: This service is designed for development and testing environments. For production use, implement additional security measures and monitoring.
