# 🚀 Quick Setup Guide

## Prerequisites
- Node.js 16+ installed
- PostgreSQL database running
- npm or yarn package manager

## ⚡ Quick Start

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Environment Configuration
```bash
# Copy the environment template
cp env.template .env

# Edit .env file with your database credentials
# At minimum, update these values:
POSTGRES_HOST=your_postgres_host
POSTGRES_USER=your_postgres_user
POSTGRES_PASSWORD=your_postgres_password
POSTGRES_DB=your_database_name
```

### 3. Generate Security Keys
```bash
# Generate JWT secret (32+ characters)
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"

# Generate encryption key (32 characters)
node -e "console.log('ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
```

### 4. Setup Database
```bash
npm run setup-db
```

### 5. Start Server
```bash
npm run dev
```

## 🧪 Test the Setup

### Check Health
```bash
curl http://localhost:3000/api/database-connections/health
```

### Test Sample Connection
```bash
curl -X POST http://localhost:3000/api/database-connections/test \
  -H "Content-Type: application/json" \
  -d '{
    "type": "postgres",
    "host": "localhost",
    "port": 5432,
    "database": "test_db",
    "username": "test_user",
    "password": "test_password",
    "ssl": false
  }'
```

## 🔧 Troubleshooting

### Common Issues

1. **Database Connection Failed**
   - Verify PostgreSQL is running
   - Check credentials in `.env`
   - Ensure database exists

2. **Port Already in Use**
   - Change `PORT` in `.env`
   - Kill existing process: `lsof -ti:3000 | xargs kill -9`

3. **Permission Denied**
   - Check file permissions
   - Ensure you can write to the directory

4. **Module Not Found**
   - Run `npm install` again
   - Check Node.js version: `node --version`

### Logs
- Check console output for error messages
- Look for specific error codes
- Verify environment variables are loaded

## 📱 Next Steps

1. **Frontend Integration**: Update your Angular app to use the new backend APIs
2. **Connection Management**: Use the API to create, test, and manage database connections
3. **Data Upload**: Test file upload and table creation functionality
4. **Customization**: Modify the configuration to match your needs

## 🆘 Need Help?

- Check the main [README.md](README.md) for detailed documentation
- Review the API endpoints in the README
- Check the console logs for specific error messages
- Verify your environment configuration

## 🎯 What's Working Now

✅ **Database Connection Storage**: Connections are stored in PostgreSQL  
✅ **Password Encryption**: Secure AES-256 encryption  
✅ **Connection Testing**: Validate connections before saving  
✅ **CRUD Operations**: Full create, read, update, delete support  
✅ **File Upload**: CSV, Excel, JSON file processing  
✅ **Table Creation**: Auto-create tables from uploaded data  
✅ **Security**: Rate limiting, CORS, Helmet.js protection  

## 🔄 Migration from Local Storage

If you're currently using localStorage for connections:

1. **Export Current Connections**: Save your existing connections
2. **Import to Backend**: Use the import API endpoint
3. **Update Frontend**: Modify your Angular service to use the new APIs
4. **Test**: Verify everything works with the new backend

## 🚀 Ready to Go!

Your server is now ready to handle database connections securely and efficiently. The next step is to integrate this with your frontend Angular application.
