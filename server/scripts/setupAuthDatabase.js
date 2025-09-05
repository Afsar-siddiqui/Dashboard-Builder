/**
 * Setup Authentication Database Script
 * 
 * This script creates the authentication tables and initial data
 * Run this after setting up the main database connection
 */

const fs = require('fs');
const path = require('path');
const sql = require('mssql');

// Database configuration
const dbConfig = {
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_NAME || 'dashboard_builder',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'your_password',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT === 'true'
  }
};

async function setupAuthDatabase() {
  let pool;
  
  try {
    console.log('🔌 Connecting to database...');
    pool = await sql.connect(dbConfig);
    console.log('✅ Connected to database successfully');

    // Read the SQL file
    const sqlFilePath = path.join(__dirname, '..', 'database', 'create_auth_tables.sql');
    
    if (!fs.existsSync(sqlFilePath)) {
      throw new Error(`SQL file not found: ${sqlFilePath}`);
    }

    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');
    
    // Split the SQL content into individual statements
    const statements = sqlContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

    console.log(`📝 Executing ${statements.length} SQL statements...`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      
      if (statement.trim()) {
        try {
          console.log(`   ${i + 1}/${statements.length}: Executing statement...`);
          await pool.request().query(statement);
        } catch (error) {
          // Some statements might fail if tables already exist, which is okay
          if (error.message.includes('already exists') || 
              error.message.includes('duplicate key') ||
              error.message.includes('UNIQUE constraint')) {
            console.log(`   ⚠️  Statement ${i + 1} skipped (already exists): ${error.message.split('\n')[0]}`);
          } else {
            console.error(`   ❌ Statement ${i + 1} failed:`, error.message);
            throw error;
          }
        }
      }
    }

    console.log('✅ Authentication database setup completed successfully!');

    // Verify tables were created
    console.log('🔍 Verifying table creation...');
    const tablesResult = await pool.request().query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_TYPE = 'BASE TABLE' 
      AND TABLE_NAME IN ('users', 'roles', 'permissions', 'role_permissions', 'user_roles', 'user_sessions', 'organizations', 'user_organizations', 'dashboards', 'dashboard_shares', 'audit_logs')
      ORDER BY TABLE_NAME
    `);

    console.log('📋 Created tables:');
    tablesResult.recordset.forEach(row => {
      console.log(`   ✅ ${row.TABLE_NAME}`);
    });

    // Check default roles
    console.log('🔍 Verifying default roles...');
    const rolesResult = await pool.request().query(`
      SELECT name, display_name, is_system_role 
      FROM roles 
      ORDER BY name
    `);

    console.log('👥 Default roles:');
    rolesResult.recordset.forEach(row => {
      console.log(`   ${row.is_system_role ? '🔒' : '👤'} ${row.name} - ${row.display_name}`);
    });

    // Check default permissions
    console.log('🔍 Verifying default permissions...');
    const permissionsResult = await pool.request().query(`
      SELECT COUNT(*) as total_permissions,
             COUNT(DISTINCT resource_type) as resource_types
      FROM permissions
    `);

    const permCount = permissionsResult.recordset[0];
    console.log(`🔐 Total permissions: ${permCount.total_permissions}`);
    console.log(`📁 Resource types: ${permCount.resource_types}`);

    // Check role-permission assignments
    console.log('🔍 Verifying role-permission assignments...');
    const assignmentsResult = await pool.request().query(`
      SELECT r.name as role_name, COUNT(rp.permission_id) as permission_count
      FROM roles r
      LEFT JOIN role_permissions rp ON r.id = rp.role_id
      GROUP BY r.id, r.name
      ORDER BY r.name
    `);

    console.log('🔗 Role-permission assignments:');
    assignmentsResult.recordset.forEach(row => {
      console.log(`   ${row.role_name}: ${row.permission_count} permissions`);
    });

    console.log('\n🎉 Authentication system is ready!');
    console.log('\n📚 Next steps:');
    console.log('   1. Create your first admin user via API: POST /api/auth/register');
    console.log('   2. Login to get access token: POST /api/auth/login');
    console.log('   3. Use the token in Authorization header: Bearer <token>');
    console.log('   4. Access protected endpoints with proper permissions');

  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  } finally {
    if (pool) {
      await pool.close();
      console.log('🔌 Database connection closed');
    }
  }
}

// Run the setup if this file is executed directly
if (require.main === module) {
  setupAuthDatabase()
    .then(() => {
      console.log('✅ Setup completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Setup failed:', error);
      process.exit(1);
    });
}

module.exports = setupAuthDatabase;
