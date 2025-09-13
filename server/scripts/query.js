/**
 * Simple Database Query Script
 * 
 * Run a single SQL query from the command line
 * Usage: node scripts/query.js "SELECT * FROM users"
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

/**
 * Execute a single query
 */
async function executeQuery(query) {
  let pool;
  
  try {
    // Connect to database
    pool = new sql.ConnectionPool(config);
    await pool.connect();
    console.log('✅ Connected to dashboard_builder database');
    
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
    process.exit(1);
  } finally {
    if (pool) {
      await pool.close();
    }
  }
}

/**
 * Main function
 */
async function main() {
  // Get query from command line arguments
  const query = process.argv[2];
  
  if (!query) {
    console.log('❌ Please provide a SQL query');
    console.log('Usage: node scripts/query.js "SELECT * FROM users"');
    process.exit(1);
  }
  
  console.log('🔍 Executing query:', query);
  await executeQuery(query);
}

// Run the script
main();
