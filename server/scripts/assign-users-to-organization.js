/**
 * Script to assign existing users to the default organization
 * This ensures all users have an organization context for multi-tenant functionality
 */

const sql = require('mssql');
const config = {
  server: 'localhost',
  database: 'dashboard_builder',
  user: 'sa',
  password: '1234',
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true,
    requestTimeout: 30000,
    connectionTimeout: 30000
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

async function assignUsersToOrganization() {
  try {
    const pool = await sql.connect(config);
    console.log('✅ Connected to database');
    
    // Get the default organization
    let defaultOrgId;
    const orgResult = await pool.request().query(`
      SELECT id, name FROM organizations WHERE slug = 'default'
    `);
    
    if (orgResult.recordset.length === 0) {
      console.log('❌ Default organization not found. Creating...');
      
      // Create default organization
      const createOrgResult = await pool.request().query(`
        INSERT INTO organizations (name, slug, description, created_by)
        OUTPUT INSERTED.id
        VALUES ('Default Organization', 'default', 'Default organization for the dashboard builder', 1)
      `);
      
      defaultOrgId = createOrgResult.recordset[0].id;
      console.log('✅ Created default organization with ID:', defaultOrgId);
    } else {
      defaultOrgId = orgResult.recordset[0].id;
      console.log('✅ Found default organization:', orgResult.recordset[0].name, '(ID:', defaultOrgId + ')');
    }
    
    // Get all users
    const usersResult = await pool.request().query('SELECT id, email FROM users');
    console.log('👥 Found', usersResult.recordset.length, 'users');
    
    // Get default role (or create one)
    let defaultRoleId;
    const roleResult = await pool.request().query(`
      SELECT id FROM roles WHERE name = 'user' OR name = 'member'
    `);
    
    if (roleResult.recordset.length === 0) {
      console.log('❌ Default role not found. Creating...');
      
      // Create default role
      const createRoleResult = await pool.request().query(`
        INSERT INTO roles (name, display_name, description, created_by)
        OUTPUT INSERTED.id
        VALUES ('user', 'User', 'Default user role', 1)
      `);
      
      defaultRoleId = createRoleResult.recordset[0].id;
      console.log('✅ Created default role with ID:', defaultRoleId);
    } else {
      defaultRoleId = roleResult.recordset[0].id;
      console.log('✅ Found default role with ID:', defaultRoleId);
    }
    
    // Assign users to default organization
    let assignedCount = 0;
    for (const user of usersResult.recordset) {
      try {
        // Check if user is already assigned to an organization
        const existingAssignment = await pool.request()
          .input('userId', sql.Int, user.id)
          .query('SELECT id FROM user_organizations WHERE user_id = @userId');
        
        if (existingAssignment.recordset.length === 0) {
          // Assign user to default organization
          await pool.request()
            .input('userId', sql.Int, user.id)
            .input('organizationId', sql.Int, defaultOrgId)
            .input('roleId', sql.Int, defaultRoleId)
            .query(`
              INSERT INTO user_organizations (user_id, organization_id, role_id, invited_by)
              VALUES (@userId, @organizationId, @roleId, 1)
            `);
          
          console.log('✅ Assigned user', user.email, 'to default organization');
          assignedCount++;
        } else {
          console.log('⏭️  User', user.email, 'already assigned to an organization');
        }
      } catch (error) {
        console.error('❌ Error assigning user', user.email + ':', error.message);
      }
    }
    
    console.log('✅ Assignment completed. Assigned', assignedCount, 'users to default organization');
    
    await pool.close();
    console.log('✅ Script completed successfully');
  } catch (error) {
    console.error('❌ Script failed:', error.message);
  }
}

// Run the script
assignUsersToOrganization();
