# Dashboard Builder Server

A robust backend server for the Dashboard Builder application with comprehensive database connection management.

## 🚀 Features

- **Database Connection Management**: Store and manage database connections in PostgreSQL
- **Multi-Database Support**: PostgreSQL, MySQL, SQL Server, MongoDB
- **Secure Password Storage**: AES-256 encryption for sensitive data
- **Connection Testing**: Validate database connections before saving
- **RESTful API**: Complete CRUD operations for database connections
- **Rate Limiting**: Built-in protection against abuse
- **Security**: Helmet.js for security headers, CORS configuration

## 📋 Prerequisites

- Node.js 16.0.0 or higher
- PostgreSQL database (for storing connection metadata)
- Access to target databases (PostgreSQL, MySQL, SQL Server, MongoDB)

## 🛠️ Installation

1. **Clone the repository and navigate to server directory:**
   ```bash
   cd server
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create environment file:**
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables in `.env`:**
   ```env
   # Server Configuration
   NODE_ENV=development
   PORT=3000
   HOST=localhost
   
   # PostgreSQL (for storing connection metadata)
   POSTGRES_HOST=localhost
   POSTGRES_PORT=5432
   POSTGRES_DB=dashboard_builder
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=your_password
   POSTGRES_SSL=false
   
   # Security
   JWT_SECRET=your_jwt_secret_here
   ENCRYPTION_KEY=your_32_character_encryption_key
   ```

5. **Setup database:**
   ```bash
   npm run setup-db
   ```

## 🗄️ Database Setup

The setup script will create the necessary tables and insert sample data:

```bash
npm run setup-db
```

This creates:
- `database_connections` table with proper indexes
- Sample connections for local development
- Proper constraints and validation

## 🚀 Running the Server

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on `http://localhost:3000` (or your configured port).

## 📚 API Endpoints

### Database Connections

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/database-connections/initialize` | Initialize database table |
| `POST` | `/api/database-connections/` | Create new connection |
| `GET` | `/api/database-connections/` | Get all connections |
| `GET` | `/api/database-connections/:id` | Get connection by ID |
| `PUT` | `/api/database-connections/:id` | Update connection |
| `DELETE` | `/api/database-connections/:id` | Delete connection |
| `POST` | `/api/database-connections/test` | Test connection |
| `POST` | `/api/database-connections/:id/activate` | Activate connection |
| `POST` | `/api/database-connections/:id/deactivate` | Deactivate connection |
| `GET` | `/api/database-connections/stats/overview` | Get connection statistics |
| `GET` | `/api/database-connections/export/json` | Export connections |
| `POST` | `/api/database-connections/import/json` | Import connections |
| `GET` | `/api/database-connections/health` | Health check |

### Data Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/datasource/test` | Test database connection |
| `POST` | `/api/datasource/upload` | Upload file (CSV, Excel, JSON) |
| `POST` | `/api/datasource/create-table` | Create table from uploaded data |
| `GET` | `/api/datasource/preview/:tableName` | Preview table data |
| `GET` | `/api/datasource/schema/:tableName` | Get table schema |

## 🔐 Security Features

- **Password Encryption**: All passwords are encrypted using AES-256
- **Rate Limiting**: Prevents API abuse
- **CORS Protection**: Configurable cross-origin requests
- **Security Headers**: Helmet.js for security headers
- **Input Validation**: Comprehensive validation for all inputs

## 🏗️ Architecture

```
server/
├── app.js                          # Express app configuration
├── server.js                       # Server entry point
├── config/                         # Configuration files
│   ├── app.js                     # Application configuration
│   └── database.js                # Database configuration
├── controllers/                    # Request handlers
│   ├── databaseController.js      # Database operations
│   ├── dataManagementController.js # File upload and table creation
│   └── databaseConnectionController.js # Connection management
├── models/                         # Data models
│   └── DatabaseConnection.js      # Connection model
├── repositories/                   # Data access layer
│   └── DatabaseConnectionRepository.js # Connection CRUD operations
├── services/                       # Business logic
│   └── DatabaseConnectionService.js # Connection management service
├── routes/                         # API route definitions
│   ├── dataManagement.js          # Data management routes
│   └── databaseConnections.js     # Connection management routes
├── middleware/                     # Express middleware
│   ├── rateLimiter.js             # Rate limiting
│   └── errorHandler.js            # Error handling
├── database/                       # Database utilities
│   └── connectionManager.js       # Connection pooling
├── utils/                          # Utility functions
│   └── fileProcessor.js           # File processing utilities
└── scripts/                        # Setup and utility scripts
    └── setupDatabase.js           # Database initialization
```

## 🔧 Configuration

### Database Connection Types

The system supports multiple database types with specific configurations:

#### PostgreSQL
```javascript
{
  type: 'postgres',
  host: 'localhost',
  port: 5432,
  database: 'mydb',
  username: 'user',
  password: 'password',
  ssl: false
}
```

#### MySQL
```javascript
{
  type: 'mysql',
  host: 'localhost',
  port: 3306,
  database: 'mydb',
  username: 'user',
  password: 'password',
  ssl: false
}
```

#### SQL Server
```javascript
{
  type: 'mssql',
  host: 'localhost',
  port: 1433,
  database: 'mydb',
  username: 'user',
  password: 'password',
  ssl: false
}
```

#### MongoDB
```javascript
{
  type: 'mongodb',
  host: 'localhost',
  port: 27017,
  database: 'mydb',
  username: 'user',
  password: 'password',
  ssl: false
}
```

## 📊 Monitoring and Health

### Health Check
```bash
GET /api/database-connections/health
```

### Statistics
```bash
GET /api/database-connections/stats/overview
```

## 🚨 Error Handling

The API returns standardized error responses:

```json
{
  "success": false,
  "message": "Error description",
  "errors": ["Detailed error list"],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 🔄 Import/Export

### Export Connections
```bash
GET /api/database-connections/export/json
```

### Import Connections
```bash
POST /api/database-connections/import/json
Content-Type: application/json

{
  "connections": [...]
}
```

## 🧪 Testing

```bash
npm test
```

## 📝 Logging

The server uses Morgan for HTTP request logging and console logging for application events.

## 🤝 Contributing

1. Follow the existing code structure
2. Add proper JSDoc comments
3. Include error handling
4. Add tests for new features
5. Update documentation

## 📄 License

MIT License - see LICENSE file for details.

## 🆘 Support

For issues and questions:
1. Check the logs for error details
2. Verify database connectivity
3. Check environment configuration
4. Review API documentation

## 🔄 Migration from Local Storage

If you're migrating from localStorage-based connections:

1. Export existing connections from frontend
2. Use the import API endpoint
3. Update frontend to use new backend APIs
4. Remove localStorage dependency

## 🚀 Next Steps

- [ ] Add user authentication and authorization
- [ ] Implement connection pooling optimization
- [ ] Add connection monitoring and alerts
- [ ] Implement backup and restore functionality
- [ ] Add connection performance metrics
