# API Management System

A comprehensive API endpoint management system for the Dashboard Builder that allows users to create, test, monitor, and manage API data sources.

## Features

### 🔧 **API Endpoint Management**
- Create, read, update, and delete API endpoints
- Support for multiple HTTP methods (GET, POST, PUT, DELETE, PATCH)
- Flexible request body configuration (JSON, Form Data, Raw Text)
- Custom headers and query parameters
- Request/response timeout and retry configuration

### 🔐 **Authentication Support**
- **No Authentication**: Direct API calls
- **API Key**: Custom header-based authentication
- **Bearer Token**: OAuth-style bearer token authentication
- **Basic Auth**: Username/password authentication
- **OAuth 2.0**: Full OAuth 2.0 flow support

### 🧪 **Testing & Monitoring**
- Manual API endpoint testing
- Automated scheduled testing
- Response time monitoring
- Success/failure rate tracking
- Detailed test history and logs
- Error message capture and analysis

### 📊 **Response Processing**
- JSONPath-based data extraction
- Custom response parsing rules
- Data transformation and filtering
- Array and object data handling

### ⚡ **Performance Features**
- Response caching with configurable TTL
- Rate limiting per endpoint
- Request retry with exponential backoff
- Connection pooling and optimization

## Database Schema

### Core Tables

#### `api_endpoints`
Main table storing API endpoint configurations.

```sql
- id (Primary Key)
- name, description, url, method
- headers, body_type, body_content
- timeout, retry_count, rate_limit
- cache_enabled, cache_duration
- auth_type, auth_config
- response_parser, data_path
- is_active, last_tested, last_success, last_error
- test_count, success_count, error_count
- organization_id, created_by, updated_by
- created_at, updated_at
```

#### `api_endpoint_tests`
Stores test results and monitoring data.

```sql
- id (Primary Key)
- endpoint_id (Foreign Key)
- test_type, status_code, response_time, response_size
- success, error_message
- response_headers, response_body, test_data
- created_at
```

#### `api_endpoint_schedules`
Manages automated testing schedules.

```sql
- id (Primary Key)
- endpoint_id (Foreign Key)
- schedule_name, cron_expression
- is_active, last_run, next_run
- run_count, success_count, failure_count
- created_at, updated_at
```

#### `api_endpoint_cache`
Response caching for improved performance.

```sql
- id (Primary Key)
- endpoint_id (Foreign Key)
- cache_key, response_data, response_headers
- expires_at, created_at, last_accessed, access_count
```

## API Endpoints

### Base URL: `/api/api-datasource`

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/endpoints` | Get all API endpoints | Yes |
| GET | `/endpoints/:id` | Get single API endpoint | Yes |
| POST | `/endpoints` | Create new API endpoint | Yes |
| PUT | `/endpoints/:id` | Update API endpoint | Yes |
| DELETE | `/endpoints/:id` | Delete API endpoint | Yes |
| POST | `/endpoints/:id/test` | Test API endpoint | Yes |
| GET | `/endpoints/:id/tests` | Get test history | Yes |
| GET | `/health` | Health check | Yes |

## Usage Examples

### 1. Create a New API Endpoint

```javascript
POST /api/api-datasource/endpoints
Content-Type: application/json

{
  "name": "GitHub Repositories",
  "description": "Fetch user repositories from GitHub API",
  "url": "https://api.github.com/user/repos",
  "method": "GET",
  "headers": {
    "Accept": "application/vnd.github.v3+json",
    "User-Agent": "DashboardBuilder/1.0"
  },
  "auth_type": "oauth2",
  "auth_config": {
    "clientId": "your_client_id",
    "clientSecret": "your_client_secret",
    "authorizationUrl": "https://github.com/login/oauth/authorize",
    "tokenUrl": "https://github.com/login/oauth/access_token",
    "scope": "repo"
  },
  "response_parser": {
    "dataPath": "$",
    "arrayPath": "$",
    "idField": "id",
    "nameField": "name"
  },
  "data_path": "$",
  "timeout": 30000,
  "retry_count": 3,
  "rate_limit": 30,
  "cache_enabled": true,
  "cache_duration": 600
}
```

### 2. Test an API Endpoint

```javascript
POST /api/api-datasource/endpoints/1/test
Content-Type: application/json

{
  "testData": {
    "queryParams": {
      "per_page": 10,
      "sort": "updated"
    }
  }
}
```

### 3. Get Test History

```javascript
GET /api/api-datasource/endpoints/1/tests?page=1&limit=20
```

## Setup Instructions

### 1. Database Setup

Run the database setup script to create the necessary tables:

```bash
cd server/scripts
node setup-api-tables.js
```

### 2. Environment Variables

Ensure these environment variables are set:

```env
DB_SERVER=your_database_server
DB_NAME=dashboard_builder
DB_USER=your_username
DB_PASSWORD=your_password
DB_ENCRYPT=true
DB_TRUST_CERT=true
```

### 3. Dependencies

Install required npm packages:

```bash
npm install axios mssql node-cron uuid
```

## Configuration

### Rate Limiting

The API management system includes built-in rate limiting:

- **General Operations**: 100 requests per minute
- **API Testing**: 20 requests per minute
- **File Uploads**: 10 requests per minute

### Caching

Response caching is configurable per endpoint:

- **Cache Duration**: 300-3600 seconds (5 minutes to 1 hour)
- **Cache Key**: Based on URL + query parameters + request body
- **Cache Invalidation**: Automatic expiration or manual clearing

### Authentication Types

#### API Key Authentication
```json
{
  "auth_type": "apiKey",
  "auth_config": {
    "apiKey": "your_api_key",
    "apiKeyHeader": "X-API-Key"
  }
}
```

#### Bearer Token Authentication
```json
{
  "auth_type": "bearer",
  "auth_config": {
    "bearerToken": "your_bearer_token"
  }
}
```

#### Basic Authentication
```json
{
  "auth_type": "basic",
  "auth_config": {
    "username": "your_username",
    "password": "your_password"
  }
}
```

#### OAuth 2.0 Authentication
```json
{
  "auth_type": "oauth2",
  "auth_config": {
    "clientId": "your_client_id",
    "clientSecret": "your_client_secret",
    "authorizationUrl": "https://auth.example.com/oauth/authorize",
    "tokenUrl": "https://auth.example.com/oauth/token",
    "redirectUri": "https://yourapp.com/callback",
    "scope": "read write"
  }
}
```

## Monitoring & Analytics

### Test Statistics

Each API endpoint tracks:
- Total test count
- Success count and rate
- Error count and types
- Average response time
- Last successful test
- Last error message

### Health Monitoring

The system provides health checks for:
- Database connectivity
- API endpoint availability
- Service performance metrics
- Error rates and trends

## Security Features

### Data Protection
- Sensitive authentication data is encrypted
- API keys and tokens are not logged
- Request/response bodies are truncated in logs
- Multi-tenant data isolation

### Access Control
- Organization-based data segregation
- User-based permissions and access control
- Audit logging for all operations
- Rate limiting to prevent abuse

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Check database credentials
   - Verify network connectivity
   - Ensure database server is running

2. **API Test Failures**
   - Verify endpoint URL and method
   - Check authentication configuration
   - Review request headers and body format

3. **Rate Limiting**
   - Check current rate limit settings
   - Implement exponential backoff
   - Consider caching for frequently accessed endpoints

### Debug Mode

Enable debug logging by setting:
```env
DEBUG=api-management:*
```

## Future Enhancements

- [ ] Webhook support for real-time notifications
- [ ] Advanced response transformation rules
- [ ] API endpoint versioning
- [ ] Bulk operations and batch processing
- [ ] Advanced analytics and reporting
- [ ] Integration with external monitoring tools
- [ ] API documentation generation
- [ ] Mock server capabilities

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review the API documentation
3. Check server logs for detailed error messages
4. Contact the development team

---

**Version**: 1.0.0  
**Last Updated**: December 2024  
**Compatibility**: Node.js 14+, SQL Server 2016+
