/**
 * Database Query Runner Script
 * 
 * This script allows you to run SQL queries against the dashboard_builder database
 * Useful for testing, debugging, and database management
 */

const sql = require('mssql');
const readline = require('readline');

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

// Create readline interface for interactive input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

let pool = null;

/**
 * Connect to the database
 */
async function connectToDatabase() {
  try {
    if (!pool) {
      pool = new sql.ConnectionPool(config);
      await pool.connect();
      console.log('✅ Connected to dashboard_builder database');
    }
    return pool;
  } catch (error) {
    console.error('❌ Failed to connect to database:', error.message);
    process.exit(1);
  }
}

/**
 * Execute a SQL query
 * @param {string} query - SQL query to execute
 * @param {Object} params - Query parameters (optional)
 */
async function executeQuery(query, params = {}) {
  try {
    const request = pool.request();
    
    // Add parameters if provided
    for (const [key, value] of Object.entries(params)) {
      request.input(key, value);
    }
    
    const result = await request.query(query);
    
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
  }
}

/**
 * Display available commands
 */
function showHelp() {
  console.log('\n🔧 Available Commands:');
  console.log('======================');
  console.log('help, h          - Show this help message');
  console.log('exit, quit, q    - Exit the script');
  console.log('tables           - List all tables');
  console.log('users            - Show all users');
  console.log('organizations    - Show all organizations');
  console.log('dashboards       - Show all dashboards');
  console.log('user-orgs        - Show user-organization mappings');
  console.log('stats            - Show database statistics');
  console.log('clear            - Clear the screen');
  console.log('\n💡 You can also run any SQL query directly!');
  console.log('   Example: SELECT * FROM users WHERE is_active = 1');
}

/**
 * List all tables in the database
 */
async function listTables() {
  const query = `
    SELECT 
      TABLE_NAME as table_name,
      TABLE_TYPE as table_type
    FROM INFORMATION_SCHEMA.TABLES 
    WHERE TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME
  `;
  await executeQuery(query);
}

/**
 * Show all users
 */
async function showUsers() {
  const query = `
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
      r.name as role_name
    FROM users u
    LEFT JOIN user_roles ur ON u.id = ur.user_id
    LEFT JOIN roles r ON ur.role_id = r.id
    ORDER BY u.created_at DESC
  `;
  await executeQuery(query);
}

/**
 * Show all organizations
 */
async function showOrganizations() {
  const query = `
    SELECT 
      id,
      name,
      slug,
      description,
      created_at
    FROM organizations
    ORDER BY created_at DESC
  `;
  await executeQuery(query);
}

/**
 * Show all dashboards
 */
async function showDashboards() {
  const query = `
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
      o.name as organization_name
    FROM dashboards d
    LEFT JOIN users u ON d.created_by = u.id
    LEFT JOIN organizations o ON d.organization_id = o.id
    ORDER BY d.updated_at DESC
  `;
  await executeQuery(query);
}

/**
 * Show user-organization mappings
 */
async function showUserOrganizations() {
  const query = `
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
  `;
  await executeQuery(query);
}

/**
 * Show database statistics
 */
async function showStats() {
  const queries = [
    {
      name: 'Users',
      query: 'SELECT COUNT(*) as count FROM users'
    },
    {
      name: 'Organizations',
      query: 'SELECT COUNT(*) as count FROM organizations'
    },
    {
      name: 'Dashboards',
      query: 'SELECT COUNT(*) as count FROM dashboards'
    },
    {
      name: 'Active Dashboards',
      query: 'SELECT COUNT(*) as count FROM dashboards WHERE is_active = 1'
    },
    {
      name: 'Dashboard Shares',
      query: 'SELECT COUNT(*) as count FROM dashboard_shares'
    },
    {
      name: 'Data Sources',
      query: 'SELECT COUNT(*) as count FROM data_sources'
    },
    {
      name: 'User Sessions',
      query: 'SELECT COUNT(*) as count FROM user_sessions WHERE is_active = 1'
    }
  ];
  
  console.log('\n📊 Database Statistics:');
  console.log('=======================');
  
  for (const { name, query } of queries) {
    try {
      const result = await pool.request().query(query);
      const count = result.recordset[0].count;
      console.log(`${name.padEnd(20)}: ${count}`);
    } catch (error) {
      console.log(`${name.padEnd(20)}: Error - ${error.message}`);
    }
  }
}

/**
 * Process user input
 */
async function processInput(input) {
  const trimmedInput = input.trim();
  
  if (!trimmedInput) return;
  
  // Handle special commands
  switch (trimmedInput.toLowerCase()) {
    case 'help':
    case 'h':
      showHelp();
      return;
      
    case 'exit':
    case 'quit':
    case 'q':
      console.log('👋 Goodbye!');
      process.exit(0);
      
    case 'tables':
      await listTables();
      return;
      
    case 'users':
      await showUsers();
      return;
      
    case 'organizations':
      await showOrganizations();
      return;
      
    case 'dashboards':
      await showDashboards();
      return;
      
    case 'user-orgs':
      await showUserOrganizations();
      return;
      
    case 'stats':
      await showStats();
      return;
      
    case 'clear':
      console.clear();
      return;
  }
  
  // Execute as SQL query
  await executeQuery(trimmedInput);
}

/**
 * Main function
 */
async function main() {
  try {
    // Connect to database
    await connectToDatabase();
    
    console.log('\n🚀 Dashboard Builder Database Query Runner');
    console.log('==========================================');
    console.log('Type "help" for available commands or enter SQL queries directly');
    console.log('Type "exit" to quit\n');
    
    // Start interactive mode
    const askQuestion = () => {
      rl.question('SQL> ', async (input) => {
        await processInput(input);
        console.log(''); // Add blank line
        askQuestion(); // Continue asking
      });
    };
    
    askQuestion();
    
  } catch (error) {
    console.error('❌ Script failed:', error.message);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n\n👋 Shutting down...');
  if (pool) {
    await pool.close();
  }
  rl.close();
  process.exit(0);
});

// Run the script
main();
