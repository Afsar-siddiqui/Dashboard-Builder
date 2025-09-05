# 🚀 Quick Setup Guide - Authentication System

## Prerequisites
- Node.js 16+ installed
- MS SQL Server running and accessible
- Dashboard Builder server dependencies installed

## Step-by-Step Setup

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Configure Environment
Create or update your `.env` file:
```env
# Database Configuration
DB_SERVER=localhost
DB_NAME=dashboard_builder
DB_USER=sa
DB_PASSWORD=your_password
DB_ENCRYPT=false
DB_TRUST_CERT=true

# JWT Configuration (IMPORTANT: Change these in production!)
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters-long
JWT_EXPIRES_IN=24h
REFRESH_TOKEN_EXPIRES_IN=7d

# Server Configuration
PORT=3000
NODE_ENV=development
```

### 3. Setup Authentication Database
```bash
npm run setup-auth
```

This will create all authentication tables and insert default data.

### 4. Start the Server
```bash
npm run dev
```

### 5. Test the Authentication System
```bash
npm run test-auth
```

## 🎯 Quick Test with curl

### Register a User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "username": "admin",
    "password": "AdminPass123!",
    "firstName": "Admin",
    "lastName": "User"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "AdminPass123!"
  }'
```

### Access Protected Endpoint
```bash
# Replace YOUR_TOKEN with the token from login response
curl -X GET http://localhost:3000/api/auth/profile \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## 🔍 Verify Setup

### Check Health
```bash
curl http://localhost:3000/api/auth/health
```

### Check Server Health
```bash
curl http://localhost:3000/health
```

## 🎉 You're Ready!

Your authentication system is now ready with:
- ✅ User registration and login
- ✅ JWT token management
- ✅ Role-based access control
- ✅ Session management
- ✅ Audit logging
- ✅ Security features

## 🔐 Default Roles Available

1. **Super Administrator** - Full system access
2. **Administrator** - Organization administration  
3. **Power User** - Advanced dashboard creation
4. **Viewer** - Read-only access
5. **Guest** - Limited external access

## 📚 Next Steps

1. **Integrate with Frontend** - Use the JWT tokens in your Angular app
2. **Protect Existing Routes** - Add authentication middleware to your APIs
3. **Customize Roles** - Create custom roles and permissions for your needs
4. **Monitor Usage** - Check audit logs and user sessions

## 🆘 Troubleshooting

### Database Connection Issues
- Verify MS SQL Server is running
- Check database credentials in `.env`
- Ensure database `dashboard_builder` exists

### Authentication Errors
- Check JWT_SECRET is set (minimum 32 characters)
- Verify token format: `Bearer <token>`
- Check token expiration

### Permission Errors
- Verify user has required roles
- Check role-permission mappings
- Review audit logs for details

## 📖 Full Documentation

See `AUTH_README.md` for comprehensive documentation including:
- Complete API reference
- Security best practices
- Advanced configuration
- Integration examples
- Monitoring and maintenance
