# 🔐 Dashboard Builder Authentication System

A comprehensive role-based authentication system similar to Power BI, built for the Dashboard Builder application.

## 🚀 Features

### Core Authentication
- **User Registration & Login** - Secure user account creation and authentication
- **JWT Token Management** - Access tokens with refresh token support
- **Session Management** - Track and manage user sessions across devices
- **Password Security** - Bcrypt hashing with configurable salt rounds

### Role-Based Access Control (RBAC)
- **Hierarchical Roles** - Super Admin, Admin, Power User, Viewer, Guest
- **Granular Permissions** - Resource-specific permissions (dashboard, datasource, user, etc.)
- **Permission Inheritance** - Roles inherit permissions from role-permission mappings
- **Dynamic Role Assignment** - Assign/remove roles with expiration support

### Security Features
- **Rate Limiting** - Configurable rate limits for authentication endpoints
- **Audit Logging** - Comprehensive audit trail for all user actions
- **Input Validation** - Server-side validation and sanitization
- **Session Security** - Device tracking, IP logging, and session expiration

### Multi-Tenant Support
- **Organizations** - Support for multiple organizations/tenants
- **Organization Roles** - Users can have different roles in different organizations
- **Dashboard Sharing** - Control dashboard access across organizations

## 📊 Database Schema

### Core Tables
- `users` - User accounts and profile information
- `roles` - System and custom roles
- `permissions` - Granular permissions for resources
- `role_permissions` - Role-permission mappings
- `user_roles` - User-role assignments
- `user_sessions` - Active user sessions
- `organizations` - Multi-tenant organizations
- `user_organizations` - User-organization relationships
- `dashboards` - Dashboard metadata and ownership
- `dashboard_shares` - Dashboard sharing permissions
- `audit_logs` - Comprehensive audit trail

### Default Roles
1. **Super Administrator** - Full system access
2. **Administrator** - Organization administration
3. **Power User** - Advanced dashboard creation
4. **Viewer** - Read-only access
5. **Guest** - Limited external access

### Default Permissions
- **User Management**: create, read, update, delete, manage_roles
- **Dashboard Management**: create, read, update, delete, share, publish
- **Data Source Management**: create, read, update, delete, test
- **Organization Management**: create, read, update, delete, manage_members
- **System Administration**: admin, audit, settings

## 🛠️ Setup Instructions

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Environment Configuration
Create a `.env` file in the server directory:
```env
# Database Configuration
DB_SERVER=localhost
DB_NAME=dashboard_builder
DB_USER=sa
DB_PASSWORD=your_password
DB_ENCRYPT=false
DB_TRUST_CERT=true

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=24h
REFRESH_TOKEN_EXPIRES_IN=7d

# Server Configuration
PORT=3000
NODE_ENV=development
```

### 3. Setup Authentication Database
```bash
# Run the authentication database setup script
npm run setup-auth
```

This will:
- Create all authentication tables
- Insert default roles and permissions
- Set up role-permission mappings
- Create a default organization

### 4. Start the Server
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## 🔌 API Endpoints

### Authentication Endpoints

#### Public Endpoints (No Authentication Required)
```http
POST /api/auth/register          # Register new user
POST /api/auth/login             # User login
POST /api/auth/refresh           # Refresh access token
GET  /api/auth/health            # Health check
```

#### Protected Endpoints (Authentication Required)
```http
POST /api/auth/logout            # User logout
GET  /api/auth/profile           # Get user profile
PUT  /api/auth/profile           # Update user profile
POST /api/auth/change-password   # Change password
GET  /api/auth/sessions          # Get user sessions
DELETE /api/auth/sessions/:id    # Revoke session
```

#### Admin Endpoints (Admin/Super Admin Required)
```http
GET  /api/auth/users             # Get all users
GET  /api/auth/roles             # Get all roles
```

### Example API Usage

#### 1. Register a New User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "username": "admin",
    "password": "SecurePass123!",
    "firstName": "Admin",
    "lastName": "User"
  }'
```

#### 2. Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "SecurePass123!"
  }'
```

#### 3. Access Protected Endpoint
```bash
curl -X GET http://localhost:3000/api/auth/profile \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## 🔒 Security Features

### Password Requirements
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character

### Rate Limiting
- **Registration**: 5 attempts per 15 minutes
- **Login**: 10 attempts per 15 minutes
- **Password Change**: 5 attempts per 15 minutes
- **Token Refresh**: 20 attempts per 15 minutes

### Session Management
- **Access Token**: 24 hours (configurable)
- **Refresh Token**: 7 days (configurable)
- **Device Tracking**: IP address and user agent logging
- **Session Revocation**: Individual and bulk session termination

### Audit Logging
All important actions are logged with:
- User ID and action performed
- Resource type and ID
- IP address and user agent
- Timestamp and additional details

## 🎯 Integration with Dashboard Builder

### Protecting Routes
```javascript
const { authMiddleware } = require('./middleware/auth');

// Require authentication
app.get('/api/protected', authMiddleware.authenticate, handler);

// Require specific permission
app.get('/api/dashboards', 
  authMiddleware.authenticate,
  authMiddleware.requirePermission('dashboard.read'),
  handler
);

// Require specific role
app.get('/api/admin', 
  authMiddleware.authenticate,
  authMiddleware.requireRole('admin'),
  handler
);
```

### Frontend Integration
```typescript
// Store JWT token in localStorage or secure storage
const token = response.data.session.token;
localStorage.setItem('authToken', token);

// Include token in API requests
const headers = {
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json'
};
```

## 🔧 Configuration

### JWT Configuration
```javascript
// In your .env file
JWT_SECRET=your-super-secret-key-minimum-32-characters
JWT_EXPIRES_IN=24h
REFRESH_TOKEN_EXPIRES_IN=7d
```

### Database Configuration
```javascript
// MSSQL Configuration
const dbConfig = {
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT === 'true'
  }
};
```

## 🚨 Security Best Practices

### Production Deployment
1. **Change Default Secrets**: Update JWT_SECRET and database passwords
2. **Enable HTTPS**: Use SSL/TLS certificates
3. **Database Security**: Use encrypted connections and strong passwords
4. **Rate Limiting**: Configure appropriate rate limits for your use case
5. **Audit Monitoring**: Monitor audit logs for suspicious activity

### Password Security
- Use strong, unique passwords
- Implement password complexity requirements
- Consider password expiration policies
- Enable two-factor authentication (future enhancement)

### Session Security
- Use secure, HTTP-only cookies (future enhancement)
- Implement session timeout policies
- Monitor for suspicious login patterns
- Regular session cleanup

## 🔍 Monitoring and Maintenance

### Health Checks
```bash
# Check authentication service health
curl http://localhost:3000/api/auth/health

# Check overall server health
curl http://localhost:3000/health
```

### Database Maintenance
```sql
-- Clean up expired sessions
UPDATE user_sessions SET is_active = 0 WHERE expires_at < GETDATE();

-- View audit logs
SELECT * FROM audit_logs ORDER BY created_at DESC;

-- Check user activity
SELECT u.email, u.last_login_at, COUNT(s.id) as active_sessions
FROM users u
LEFT JOIN user_sessions s ON u.id = s.user_id AND s.is_active = 1
GROUP BY u.id, u.email, u.last_login_at;
```

## 🚀 Future Enhancements

### Planned Features
- **Two-Factor Authentication (2FA)** - SMS/Email/TOTP support
- **OAuth Integration** - Google, Microsoft, GitHub login
- **API Key Management** - For programmatic access
- **Advanced Audit Analytics** - Dashboard for security monitoring
- **Password Policies** - Configurable password requirements
- **Account Lockout** - Brute force protection
- **Email Verification** - Account activation via email

### Integration Opportunities
- **LDAP/Active Directory** - Enterprise authentication
- **Single Sign-On (SSO)** - SAML/OIDC support
- **Multi-Factor Authentication** - Hardware tokens, biometrics
- **Advanced Analytics** - User behavior analysis

## 📞 Support

For issues, questions, or contributions:
1. Check the audit logs for error details
2. Review the health check endpoints
3. Verify database connectivity
4. Check environment configuration

## 📄 License

This authentication system is part of the Dashboard Builder project and follows the same MIT license.
