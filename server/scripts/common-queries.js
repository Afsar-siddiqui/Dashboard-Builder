/**
 * Common Database Queries Script
 * 
 * Collection of useful queries for the dashboard_builder database
 * Run with: node scripts/common-queries.js [query-name]
 */

const sql = require('mssql');

// Database configuration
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

// Common queries
const queries = {
  'users': `
    SELECT 
      u.id,
      u.email,
      u.username,
      u.first_name,
      u.last_name,
      u.display_name,
      u.is_active,
      u.is_verified,
      u.created_at,
      r.name as role_name,
      o.name as organization_name
    FROM users u
    LEFT JOIN user_roles ur ON u.id = ur.user_id
    LEFT JOIN roles r ON ur.role_id = r.id
    LEFT JOIN user_organizations uo ON u.id = uo.user_id
    LEFT JOIN organizations o ON uo.organization_id = o.id
    ORDER BY u.created_at DESC
  `,
  
  'organizations': `
    SELECT 
      id,
      name,
      slug,
      description,
      created_at,
      (SELECT COUNT(*) FROM users u 
       JOIN user_organizations uo ON u.id = uo.user_id 
       WHERE uo.organization_id = organizations.id) as user_count
    FROM organizations
    ORDER BY created_at DESC
  `,
  
  'dashboards': `
    SELECT 
      d.id,
      d.name,
      d.description,
      d.is_public,
      d.is_template,
      d.is_active,
      d.created_at,
      d.updated_at,
      u.email as created_by_email,
      o.name as organization_name,
      (SELECT COUNT(*) FROM dashboard_versions dv WHERE dv.dashboard_id = d.id) as version_count
    FROM dashboards d
    LEFT JOIN users u ON d.created_by = u.id
    LEFT JOIN organizations o ON d.organization_id = o.id
    ORDER BY d.updated_at DESC
  `,
  
  'user-orgs': `
    SELECT 
      uo.id,
      u.email as user_email,
      u.username,
      o.name as organization_name,
      r.name as role_name,
      uo.is_active,
      uo.joined_at
    FROM user_organizations uo
    LEFT JOIN users u ON uo.user_id = u.id
    LEFT JOIN organizations o ON uo.organization_id = o.id
    LEFT JOIN roles r ON uo.role_id = r.id
    ORDER BY uo.joined_at DESC
  `,
  
  'dashboard-shares': `
    SELECT 
      ds.id,
      d.name as dashboard_name,
      u.email as shared_with_user,
      o.name as shared_with_org,
      ds.permission_type,
      ds.shared_at,
      ds.expires_at,
      ds.is_active,
      u2.email as shared_by
    FROM dashboard_shares ds
    LEFT JOIN dashboards d ON ds.dashboard_id = d.id
    LEFT JOIN users u ON ds.shared_with_user_id = u.id
    LEFT JOIN organizations o ON ds.shared_with_organization_id = o.id
    LEFT JOIN users u2 ON ds.shared_by = u2.id
    ORDER BY ds.shared_at DESC
  `,
  
  'stats': `
    SELECT 
      'Users' as table_name, COUNT(*) as count FROM users
    UNION ALL
    SELECT 'Organizations', COUNT(*) FROM organizations
    UNION ALL
    SELECT 'Dashboards', COUNT(*) FROM dashboards
    UNION ALL
    SELECT 'Active Dashboards', COUNT(*) FROM dashboards WHERE is_active = 1
    UNION ALL
    SELECT 'Dashboard Shares', COUNT(*) FROM dashboard_shares
    UNION ALL
    SELECT 'Data Sources', COUNT(*) FROM data_sources
    UNION ALL
    SELECT 'User Sessions', COUNT(*) FROM user_sessions WHERE is_active = 1
    UNION ALL
    SELECT 'Roles', COUNT(*) FROM roles
    ORDER BY count DESC
  `,
  
  'recent-activity': `
    SELECT 
      'Dashboard Created' as activity,
      d.name as resource_name,
      u.email as user_email,
      d.created_at as timestamp
    FROM dashboards d
    JOIN users u ON d.created_by = u.id
    WHERE d.created_at >= DATEADD(day, -7, GETDATE())
    
    UNION ALL
    
    SELECT 
      'User Login',
      'Session Started',
      u.email,
      s.created_at
    FROM user_sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.created_at >= DATEADD(day, -7, GETDATE())
    
    ORDER BY timestamp DESC
  `,
  
  'inactive-users': `
    SELECT 
      u.id,
      u.email,
      u.username,
      u.first_name,
      u.last_name,
      u.last_login_at,
      DATEDIFF(day, u.last_login_at, GETDATE()) as days_since_login
    FROM users u
    WHERE u.last_login_at IS NULL 
       OR u.last_login_at < DATEADD(day, -30, GETDATE())
    ORDER BY u.last_login_at ASC
  `,
  
  'dashboard-usage': `
    SELECT 
      d.name as dashboard_name,
      o.name as organization_name,
      u.email as created_by,
      d.created_at,
      d.updated_at,
      DATEDIFF(day, d.created_at, d.updated_at) as days_active,
      (SELECT COUNT(*) FROM dashboard_versions dv WHERE dv.dashboard_id = d.id) as versions,
      (SELECT COUNT(*) FROM dashboard_shares ds WHERE ds.dashboard_id = d.id) as shares
    FROM dashboards d
    LEFT JOIN organizations o ON d.organization_id = o.id
    LEFT JOIN users u ON d.created_by = u.id
    ORDER BY d.updated_at DESC
  `,
  
  'data-sources': `
    SELECT 
      ds.id,
      ds.name,
      ds.type,
      ds.is_active,
      ds.created_at,
      u.email as created_by,
      o.name as organization_name
    FROM data_sources ds
    LEFT JOIN users u ON ds.created_by = u.id
    LEFT JOIN organizations o ON ds.organization_id = o.id
    ORDER BY ds.created_at DESC
  `
};

/**
 * Execute a query by name
 */
async function executeQuery(queryName) {
  let pool;
  
  try {
    // Connect to database
    pool = new sql.ConnectionPool(config);
    await pool.connect();
    console.log('✅ Connected to dashboard_builder database');
    
    // Get query
    const query = queries[queryName];
    if (!query) {
      console.log('❌ Query not found:', queryName);
      console.log('Available queries:', Object.keys(queries).join(', '));
      return;
    }
    
    console.log(`🔍 Executing query: ${queryName}`);
    
    // Execute query
    const result = await pool.request().query(query);
    
    console.log('\n📊 Query Results:');
    console.log('================');
    
    if (result.recordset && result.recordset.length > 0) {
      console.log(`📋 Found ${result.recordset.length} rows:`);
      console.table(result.recordset);
    } else {
      console.log('📭 No rows returned');
    }
    
    if (result.rowsAffected && result.rowsAffected.length > 0) {
      console.log(`\n✅ Rows affected: ${result.rowsAffected[0]}`);
    }
    
  } catch (error) {
    console.error('❌ Query execution failed:', error.message);
    console.error('SQL Error:', error.code);
  } finally {
    if (pool) {
      await pool.close();
    }
  }
}

/**
 * List available queries
 */
function listQueries() {
  console.log('📋 Available Queries:');
  console.log('=====================');
  Object.keys(queries).forEach(name => {
    console.log(`  ${name}`);
  });
  console.log('\nUsage: node scripts/common-queries.js [query-name]');
}

/**
 * Main function
 */
async function main() {
  const queryName = process.argv[2];
  
  if (!queryName) {
    listQueries();
    return;
  }
  
  await executeQuery(queryName);
}

// Run the script
main();
