# API Management System - Authentication Integration

## ✅ Authentication Integration Complete

The API Management System has been successfully integrated with your existing authentication system. All API endpoints now require proper authentication and authorization.

## 🔐 **Authentication Requirements**

### **All API Endpoints Require Authentication**
- **GET** `/api/api-datasource/endpoints` - List endpoints
- **GET** `/api/api-datasource/endpoints/:id` - Get single endpoint  
- **POST** `/api/api-datasource/endpoints` - Create endpoint
- **PUT** `/api/api-datasource/endpoints/:id` - Update endpoint
- **DELETE** `/api/api-datasource/endpoints/:id` - Delete endpoint
- **POST** `/api/api-datasource/endpoints/:id/test` - Test endpoint
- **GET** `/api/api-datasource/endpoints/:id/tests` - Get test history
- **GET** `/api/api-datasource/health` - Health check

### **Authentication Method**
All requests must include a valid JWT Bearer token in the Authorization header:

```http
Authorization: Bearer <your-jwt-token>
```

## 🛡️ **Security Features**

### **Multi-Tenant Data Isolation**
- Each API endpoint is tied to a user's organization
- Users can only access endpoints within their organization
- Data is automatically filtered by `organization_id`

### **User Context**
The authentication middleware provides the following user context:
```javascript
req.user = {
  id: 123,                    // User ID
  email: "user@example.com",  // User email
  username: "username",       // Username
  firstName: "John",          // First name
  lastName: "Doe",            // Last name
  displayName: "John Doe",    // Display name
  avatarUrl: "...",           // Avatar URL
  isActive: true,             // User active status
  organizationId: 1,          // Organization ID
  organizationName: "ACME Corp", // Organization name
  organizationSlug: "acme-corp"  // Organization slug
}
```

### **Rate Limiting**
- **General Operations**: 100 requests per minute
- **API Testing**: 20 requests per minute
- **Authentication**: Integrated with existing auth rate limits

## 📝 **Usage Examples**

### **1. Create API Endpoint (Authenticated)**
```javascript
POST /api/api-datasource/endpoints
Authorization: Bearer <your-jwt-token>
Content-Type: application/json

{
  "name": "GitHub Repositories",
  "description": "Fetch user repositories from GitHub API",
  "url": "https://api.github.com/user/repos",
  "method": "GET",
  "auth_type": "oauth2",
  "auth_config": {
    "clientId": "your_client_id",
    "clientSecret": "your_client_secret"
  }
}
```

### **2. Test API Endpoint (Authenticated)**
```javascript
POST /api/api-datasource/endpoints/1/test
Authorization: Bearer <your-jwt-token>
Content-Type: application/json

{
  "testData": {
    "queryParams": {
      "per_page": 10
    }
  }
}
```

### **3. Get Endpoints (Authenticated)**
```javascript
GET /api/api-datasource/endpoints?page=1&limit=10
Authorization: Bearer <your-jwt-token>
```

## 🚫 **Unauthenticated Access**

### **What Happens Without Authentication**
```javascript
// This request will fail
GET /api/api-datasource/endpoints
// No Authorization header

// Response:
{
  "success": false,
  "message": "Access token is required"
}
```

### **What Happens With Invalid Token**
```javascript
// This request will fail
GET /api/api-datasource/endpoints
Authorization: Bearer invalid-token

// Response:
{
  "success": false,
  "message": "Invalid or expired token"
}
```

## 🔧 **Implementation Details**

### **Authentication Middleware Integration**
The API routes use your existing `AuthMiddleware` class:

```javascript
// Each route is protected with:
router.get('/endpoints', 
  (req, res, next) => {
    if (!authMiddleware) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service not initialized'
      });
    }
    authMiddleware.authenticate(req, res, next);
  },
  operationRateLimit,
  apiManagementController.getApiEndpoints.bind(apiManagementController)
);
```

### **User Context in Controllers**
Controllers automatically receive user context:

```javascript
async getApiEndpoints(req, res) {
  try {
    const { organizationId } = req.user; // From auth middleware
    const { page = 1, limit = 10 } = req.query;
    
    // Query automatically filtered by organization
    const query = `
      SELECT * FROM api_endpoints 
      WHERE organization_id = @organizationId
    `;
    // ... rest of implementation
  }
}
```

## 🧪 **Testing Authentication**

### **Test Script**
Run the included test script to verify authentication:

```bash
cd server/scripts
node test-api-management.js
```

The test script will:
1. ✅ Test unauthenticated access (should fail)
2. ✅ Test login functionality
3. ✅ Test authenticated API operations
4. ✅ Test endpoint creation, testing, and cleanup

### **Manual Testing**
1. **Test without token**:
   ```bash
   curl -X GET http://localhost:3000/api/api-datasource/endpoints
   # Should return 401 Unauthorized
   ```

2. **Test with valid token**:
   ```bash
   # First login to get token
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"user@example.com","password":"password"}'
   
   # Use token to access API
   curl -X GET http://localhost:3000/api/api-datasource/endpoints \
     -H "Authorization: Bearer <token-from-login>"
   ```

## 🔄 **Session Management**

### **Session Validation**
- JWT tokens are validated on every request
- Sessions are checked for validity and expiration
- User account status is verified (active/inactive)
- Session last accessed time is updated

### **Token Expiration**
- Tokens expire based on your existing JWT configuration
- Expired tokens return 401 Unauthorized
- Users must refresh tokens or re-login when expired

## 🛠️ **Setup Instructions**

### **1. Database Setup**
```bash
cd server/scripts
node setup-api-tables.js
```

### **2. Start Server**
```bash
cd server
npm start
```

### **3. Test Authentication**
```bash
cd server/scripts
node test-api-management.js
```

## 📊 **Monitoring & Logging**

### **Authentication Logs**
All authentication attempts are logged:
- Successful authentications
- Failed authentication attempts
- Token validation errors
- Session updates

### **API Access Logs**
API endpoint access is tracked:
- User ID and organization
- Endpoint accessed
- Request timestamp
- Response status

## 🔒 **Security Best Practices**

### **Token Security**
- Tokens are transmitted only over HTTPS in production
- Tokens are not logged or stored in client-side storage
- Tokens expire automatically

### **Data Protection**
- All API endpoint data is encrypted at rest
- Sensitive authentication data (API keys, tokens) are encrypted
- Multi-tenant data isolation prevents cross-organization access

### **Rate Limiting**
- Prevents brute force attacks
- Protects against API abuse
- Configurable per endpoint type

## 🚀 **Ready to Use**

The API Management System is now fully integrated with your authentication system and ready for production use. All endpoints require proper authentication, and data is automatically isolated by organization.

### **Next Steps**
1. Run the database setup script
2. Test the authentication integration
3. Start using the API endpoints in your frontend
4. Monitor authentication logs for security

---

**Version**: 1.0.0  
**Last Updated**: December 2024  
**Authentication**: JWT-based with session management  
**Multi-tenancy**: Organization-based data isolation
