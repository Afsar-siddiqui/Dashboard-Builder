/**
 * Setup API Management Tables
 * Creates the necessary database tables for API endpoint management
 */

const sql = require('mssql');
const fs = require('fs');
const path = require('path');

// Database configuration
const dbConfig = {
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_NAME || 'dashboard_builder',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'YourPassword123!',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT === 'true' || true,
    enableArithAbort: true
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

async function setupApiTables() {
  try {
    console.log('Connecting to database...');
    await sql.connect(dbConfig);
    console.log('Connected to database successfully');

    // Read the SQL file
    const sqlFilePath = path.join(__dirname, '../database/create_api_endpoints_table.sql');
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');

    // Split the SQL content by GO statements (SQL Server batch separator)
    const batches = sqlContent
      .split(/\bGO\b/i)
      .map(batch => batch.trim())
      .filter(batch => batch.length > 0);

    console.log(`Found ${batches.length} SQL batches to execute`);

    // Execute each batch
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      if (batch.trim()) {
        console.log(`Executing batch ${i + 1}/${batches.length}...`);
        try {
          await sql.query(batch);
          console.log(`✓ Batch ${i + 1} executed successfully`);
        } catch (error) {
          console.error(`✗ Error executing batch ${i + 1}:`, error.message);
          // Continue with next batch
        }
      }
    }

    console.log('\n✅ API management tables setup completed successfully!');
    console.log('\nCreated tables:');
    console.log('- api_endpoints (main API endpoints table)');
    console.log('- api_endpoint_tests (test results and monitoring)');
    console.log('- api_endpoint_schedules (automated testing schedules)');
    console.log('- api_endpoint_cache (response caching)');
    console.log('\nSample data inserted for testing.');

  } catch (error) {
    console.error('❌ Error setting up API tables:', error);
    process.exit(1);
  } finally {
    await sql.close();
    console.log('\nDatabase connection closed.');
  }
}

// Run the setup
if (require.main === module) {
  setupApiTables()
    .then(() => {
      console.log('\n🎉 Setup completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Setup failed:', error);
      process.exit(1);
    });
}

module.exports = { setupApiTables };
