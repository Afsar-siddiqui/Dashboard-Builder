const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors({origin: "*"}));
app.use(express.json());

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.csv', '.json', '.xlsx', '.xls'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only CSV, JSON, and Excel files are allowed.'));
    }
  }
});

// Rate limiting for database operations
const rateLimit = require('express-rate-limit');

const dbTestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many database connection attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

const queryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 query executions per windowMs
  message: 'Too many query executions, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Query validation function
function isValidQuery(query) {
  if (!query || typeof query !== 'string') {
    return false;
  }
  
  const dangerousKeywords = [
    'DROP', 'DELETE', 'TRUNCATE', 'ALTER', 'CREATE', 'GRANT', 'REVOKE',
    'INSERT', 'UPDATE', 'MERGE', 'EXEC', 'EXECUTE', 'sp_', 'xp_'
  ];
  
  const upperQuery = query.toUpperCase().trim();
  
  // Check for dangerous operations
  for (const keyword of dangerousKeywords) {
    if (upperQuery.includes(keyword)) {
      return false;
    }
  }
  
  // Only allow SELECT queries for safety
  if (!upperQuery.startsWith('SELECT')) {
    return false;
  }
  
  return true;
}

// Connection pool management
const connectionPools = new Map();

function getConnectionPool(kind, config) {
  const poolKey = `${kind}_${config.host}_${config.port}_${config.database}`;
  
  if (!connectionPools.has(poolKey)) {
    let pool;
    
    if (kind === 'postgres') {
      const { Pool } = require('pg');
      pool = new Pool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
        max: 10, // Maximum connections
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
        statement_timeout: 30000 // 30 second query timeout
      });
    } else if (kind === 'mysql') {
      const mysql = require('mysql2/promise');
      pool = mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        ssl: config.ssl ? {} : undefined,
        connectionLimit: 10,
        acquireTimeout: 10000,
        timeout: 30000
      });
    }
    
    if (pool) {
      connectionPools.set(poolKey, pool);
      
      // Clean up pool on errors
      pool.on('error', (err) => {
        console.error('Database pool error:', err);
        connectionPools.delete(poolKey);
      });
    }
  }
  
  return connectionPools.get(poolKey);
}

// Cleanup function for graceful shutdown
function cleanupConnections() {
  console.log('Cleaning up database connections...');
  for (const [key, pool] of connectionPools.entries()) {
    if (pool.end) {
      pool.end();
    } else if (pool.close) {
      pool.close();
    }
  }
  connectionPools.clear();
}

// Graceful shutdown handling
process.on('SIGINT', cleanupConnections);
process.on('SIGTERM', cleanupConnections);

// Database connection testing endpoint
app.post('/api/datasource/test-db', dbTestLimiter, async (req, res) => {
  const started = Date.now();
  const { kind, host, port, user, password, database, ssl } = req.body || {};
  
  // Structured logging for connection attempts
  console.log('Database connection attempt:', {
    kind,
    host,
    port,
    database,
    timestamp: new Date().toISOString(),
    ip: req.ip
  });
  
  try {
    if (!kind) throw new Error('kind is required');
    
    let result;
    
    if (kind === 'postgres') {
      let Client;
      try { ({ Client } = require('pg')); } catch { 
        return res.json({ ok: false, message: 'pg driver not installed on server' }); 
      }
      
      const client = new Client({ 
        host, 
        port, 
        user, 
        password, 
        database, 
        ssl: ssl ? { rejectUnauthorized: false } : undefined, 
        connectionTimeoutMillis: 5000 
      });
      
      await client.connect();
      await client.query('SELECT 1');
      await client.end();
      
      result = { ok: true, message: 'Connected', elapsedMs: Date.now() - started };
    } else if (kind === 'mysql') {
      let mysql;
      try { mysql = require('mysql2/promise'); } catch { 
        return res.json({ ok: false, message: 'mysql2 driver not installed on server' }); 
      }
      
      const conn = await mysql.createConnection({ 
        host, 
        port, 
        user, 
        password, 
        database, 
        ssl: ssl ? {} : undefined 
      });
      
      await conn.query('SELECT 1');
      await conn.end();
      
      result = { ok: true, message: 'Connected', elapsedMs: Date.now() - started };
         } else if (kind === 'mssql') {
       let mssql;
       try { mssql = require('mssql'); } catch { 
         return res.json({ ok: false, message: 'mssql driver not installed on server' }); 
       }
       
       // Enhanced SQL Server configuration for better connectivity
       const config = {
         server: host,
         port: parseInt(port),
         user: user,
         password: password,
         database: database,
         options: {
           encrypt: !!ssl,
           trustServerCertificate: true, // Trust self-signed certificates
           enableArithAbort: true,
           requestTimeout: 30000, // 30 seconds for queries
           connectionTimeout: 15000, // 15 seconds for connection
           cancelTimeout: 5000
         },
         pool: {
           max: 10,
           min: 0,
           idleTimeoutMillis: 30000
         }
       };
       
       console.log('Attempting SQL Server connection with config:', {
         server: config.server,
         port: config.port,
         database: config.database,
         user: config.user,
         encrypt: config.options.encrypt
       });
       
               const pool = await mssql.connect(config);
        
        // Test with a simple query
        const queryResult = await pool.request().query('SELECT 1 as test');
        console.log('SQL Server test query result:', queryResult);
        
        await pool.close();
        
        result = { ok: true, message: 'Connected', elapsedMs: Date.now() - started };
    } else {
      return res.json({ ok: false, message: `Unsupported kind: ${kind}` });
    }
    
    // Log successful connection
    console.log('Database connection successful:', {
      kind,
      host,
      database,
      elapsedMs: result.elapsedMs,
      timestamp: new Date().toISOString()
    });
    
    return res.json(result);
  } catch (e) {
    // Log connection failure
    console.error('Database connection failed:', {
      kind,
      host,
      database,
      error: e?.message || 'Unknown error',
      elapsedMs: Date.now() - started,
      timestamp: new Date().toISOString()
    });
    
    return res.json({ 
      ok: false, 
      message: e?.message || 'Connection failed', 
      elapsedMs: Date.now() - started 
    });
  }
});

// Database query execution endpoint
app.post('/api/database/execute-query', queryLimiter, async (req, res) => {
  const started = Date.now();
  const { connectionId, query, connection } = req.body || {};
  
  // Log query execution attempt
  console.log('Query execution attempt:', {
    connectionId,
    database: connection?.database,
    kind: connection?.kind,
    queryLength: query?.length,
    timestamp: new Date().toISOString(),
    ip: req.ip
  });
  
  try {
    if (!connection || !query) {
      throw new Error('Connection and query are required');
    }
    
    // Validate query for security
    if (!isValidQuery(query)) {
      throw new Error('Query contains potentially dangerous operations or is not a SELECT statement');
    }

    let result;
    if (connection.kind === 'postgres') {
      let Client;
      try { ({ Client } = require('pg')); } catch { throw new Error('pg driver not installed on server'); }
      
      // Try to use connection pool first, fallback to single connection
      let pool = getConnectionPool('postgres', connection);
      let client;
      
      try {
        if (pool) {
          // Use connection pool
          client = await pool.connect();
        } else {
          // Fallback to single connection
          client = new Client({ 
            host: connection.host, 
            port: connection.port, 
            user: connection.user, 
            password: connection.password, 
            database: connection.database, 
            ssl: connection.ssl ? { rejectUnauthorized: false } : undefined,
            connectionTimeoutMillis: 10000 
          });
          await client.connect();
        }
        
        const queryResult = await client.query(query);
        
        result = {
          success: true,
          data: queryResult.rows,
          columns: queryResult.fields?.map(f => f.name) || [],
          rowCount: queryResult.rowCount,
          executionTime: Date.now() - started
        };
      } finally {
        if (client) {
          if (pool) {
            client.release(); // Release back to pool
          } else {
            await client.end(); // Close single connection
          }
        }
      }
    } else if (connection.kind === 'mysql') {
      let mysql;
      try { mysql = require('mysql2/promise'); } catch { throw new Error('mysql2 driver not installed on server'); }
      
      // Try to use connection pool first, fallback to single connection
      let pool = getConnectionPool('mysql', connection);
      let conn;
      
      try {
        if (pool) {
          // Use connection pool
          conn = await pool.getConnection();
        } else {
          // Fallback to single connection
          conn = await mysql.createConnection({ 
            host: connection.host, 
            port: connection.port, 
            user: connection.user, 
            password: connection.password, 
            database: connection.database,
            ssl: connection.ssl ? {} : undefined 
          });
        }
        
        const [rows, fields] = await conn.execute(query);
        
        result = {
          success: true,
          data: rows,
          columns: fields?.map(f => f.name) || [],
          rowCount: Array.isArray(rows) ? rows.length : 0,
          executionTime: Date.now() - started
        };
      } finally {
        if (conn) {
          if (pool) {
            conn.release(); // Release back to pool
          } else {
            await conn.end(); // Close single connection
          }
        }
      }
         } else if (connection.kind === 'mssql') {
       let mssql;
       try { mssql = require('mssql'); } catch { throw new Error('mssql driver not installed on server'); }
       
       // Enhanced SQL Server configuration for better connectivity
       const config = {
         server: connection.host,
         port: parseInt(connection.port),
         user: connection.user,
         password: connection.password,
         database: connection.database,
         options: {
           encrypt: !!connection.ssl,
           trustServerCertificate: true, // Trust self-signed certificates
           enableArithAbort: true,
           requestTimeout: 30000, // 30 seconds for queries
           connectionTimeout: 15000, // 15 seconds for connection
           cancelTimeout: 5000
         },
         pool: {
           max: 10,
           min: 0,
           idleTimeoutMillis: 30000
         }
       };
       
       const pool = await mssql.connect(config);
       
       const queryResult = await pool.request().query(query);
       await pool.close();
      
      result = {
        success: true,
        data: queryResult.recordset,
        columns: queryResult.recordset.length > 0 ? Object.keys(queryResult.recordset[0]) : [],
        rowCount: queryResult.rowsAffected[0],
        executionTime: Date.now() - started
      };
    } else {
      throw new Error(`Unsupported database kind: ${connection.kind}`);
    }
    
    // Log successful query execution
    console.log('Query execution successful:', {
      connectionId,
      database: connection.database,
      kind: connection.kind,
      rowCount: result.rowCount,
      executionTime: result.executionTime,
      timestamp: new Date().toISOString()
    });
    
    res.json(result);
  } catch (error) {
    // Log query execution failure
    console.error('Query execution failed:', {
      connectionId,
      database: connection?.database,
      kind: connection?.kind,
      error: error.message || 'Unknown error',
      executionTime: Date.now() - started,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      success: false,
      error: error.message || 'Query execution failed',
      executionTime: Date.now() - started
    });
  }
});

// Database schema endpoint
app.get('/api/database/schema/:connectionId', async (req, res) => {
  const { connectionId } = req.params;
  const { connection } = req.query;
  
  try {
    if (!connection) {
      throw new Error('Connection details are required');
    }
    
    const conn = JSON.parse(connection);
    let schema;
    
    if (conn.kind === 'postgres') {
      let Client;
      try { ({ Client } = require('pg')); } catch { throw new Error('pg driver not installed on server'); }
      
      const client = new Client({ 
        host: conn.host, 
        port: conn.port, 
        user: conn.user, 
        password: conn.password, 
        database: conn.database, 
        ssl: conn.ssl ? { rejectUnauthorized: false } : undefined 
      });
      
      await client.connect();
      
      // Get tables
      const tablesResult = await client.query(`
        SELECT 
          t.table_name as name,
          COUNT(c.column_name) as column_count,
          pg_size_pretty(pg_total_relation_size(t.table_name::regclass)) as size
        FROM information_schema.tables t
        LEFT JOIN information_schema.columns c ON t.table_name = c.table_name
        WHERE t.table_schema = 'public'
        GROUP BY t.table_name
        ORDER BY t.table_name
      `);
      
      // Get columns for each table
      const tables = [];
      for (const table of tablesResult.rows) {
        const columnsResult = await client.query(`
          SELECT 
            column_name as name,
            data_type as type,
            is_nullable = 'YES' as nullable,
            column_default as default_value,
            CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key,
            CASE WHEN fk.column_name IS NOT NULL THEN true ELSE false END as is_foreign_key
          FROM information_schema.columns c
          LEFT JOIN (
            SELECT kcu.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
            WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = $1
          ) pk ON c.column_name = pk.column_name
          LEFT JOIN (
            SELECT kcu.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
            WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = $1
          ) fk ON c.column_name = fk.column_name
          WHERE c.table_name = $1
          ORDER BY c.ordinal_position
        `, [table.name]);
        
        tables.push({
          name: table.name,
          columns: columnsResult.rows,
          rowCount: 0, // Would need separate query for actual row count
          size: table.size
        });
      }
      
      // Get views
      const viewsResult = await client.query(`
        SELECT 
          table_name as name,
          view_definition as definition
        FROM information_schema.views
        WHERE table_schema = 'public'
        ORDER BY table_name
      `);
      
      // Get procedures
      const proceduresResult = await client.query(`
        SELECT 
          routine_name as name,
          routine_definition as definition
        FROM information_schema.routines
        WHERE routine_schema = 'public' AND routine_type = 'PROCEDURE'
        ORDER BY routine_name
      `);
      
      await client.end();
      
      schema = {
        tables,
        views: viewsResult.rows,
        procedures: proceduresResult.rows.map(p => ({
          name: p.name,
          parameters: [], // Would need separate query for parameters
          definition: p.definition
        }))
      };
         } else if (conn.kind === 'mssql') {
       let mssql;
       try { mssql = require('mssql'); } catch { throw new Error('mssql driver not installed on server'); }
       
       const config = {
         server: conn.host,
         port: parseInt(conn.port),
         user: conn.user,
         password: conn.password,
         database: conn.database,
         options: {
           encrypt: !!conn.ssl,
           trustServerCertificate: true,
           enableArithAbort: true,
           requestTimeout: 30000,
           connectionTimeout: 15000
         }
       };
       
       const pool = await mssql.connect(config);
       
       // Get tables
       const tablesResult = await pool.request().query(`
         SELECT 
           t.name as name,
           COUNT(c.name) as column_count,
           CAST(ROUND((8.0 * SUM(CASE WHEN c.max_length = -1 THEN 0 ELSE c.max_length END)) / 1024, 2) AS VARCHAR(20)) + ' KB' as size
         FROM sys.tables t
         LEFT JOIN sys.columns c ON t.object_id = c.object_id
         GROUP BY t.name
         ORDER BY t.name
       `);
       
       // Get columns for each table
       const tables = [];
       for (const table of tablesResult.recordset) {
         const columnsResult = await pool.request().query(`
           SELECT 
             c.name as name,
             t.name as type,
             c.is_nullable as nullable,
             c.default_object_id as default_value,
             CASE WHEN pk.column_id IS NOT NULL THEN 1 ELSE 0 END as is_primary_key,
             CASE WHEN fk.parent_column_id IS NOT NULL THEN 1 ELSE 0 END as is_foreign_key
           FROM sys.columns c
           INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
           LEFT JOIN (
             SELECT ic.column_id
             FROM sys.indexes i
             INNER JOIN sys.index_columns ic ON i.object_id = ic.object_id
             WHERE i.is_primary_key = 1 AND i.object_id = OBJECT_ID(@tableName)
           ) pk ON c.column_id = pk.column_id
           LEFT JOIN (
             SELECT fc.parent_column_id
             FROM sys.foreign_key_columns fc
             INNER JOIN sys.foreign_keys fk ON fc.constraint_object_id = fk.object_id
             WHERE fk.parent_object_id = OBJECT_ID(@tableName)
           ) fk ON c.column_id = fk.parent_column_id
           WHERE c.object_id = OBJECT_ID(@tableName)
           ORDER BY c.column_id
         `, { tableName: table.name });
         
         tables.push({
           name: table.name,
           columns: columnsResult.recordset,
           rowCount: 0, // Would need separate query for actual row count
           size: table.size
         });
       }
       
       // Get views
       const viewsResult = await pool.request().query(`
         SELECT 
           name,
           OBJECT_DEFINITION(object_id) as definition
         FROM sys.views
         ORDER BY name
       `);
       
       // Get procedures
       const proceduresResult = await pool.request().query(`
         SELECT 
           name,
           OBJECT_DEFINITION(object_id) as definition
         FROM sys.procedures
         ORDER BY name
       `);
       
       await pool.close();
       
       schema = {
         tables,
         views: viewsResult.recordset,
         procedures: proceduresResult.recordset.map(p => ({
           name: p.name,
           parameters: [], // Would need separate query for parameters
           definition: p.definition
         }))
       };
     } else {
       // For other databases, return mock schema for now
       schema = {
         tables: [
           {
             name: 'users',
             columns: [
               { name: 'id', type: 'integer', nullable: false, isPrimaryKey: true, isForeignKey: false },
               { name: 'name', type: 'varchar(255)', nullable: false, isPrimaryKey: false, isForeignKey: false },
               { name: 'email', type: 'varchar(255)', nullable: false, isPrimaryKey: false, isForeignKey: false }
             ],
             rowCount: 1250,
             size: '2.5 MB'
           }
         ],
         views: [],
         procedures: []
       };
     }
    
    res.json(schema);
  } catch (error) {
    res.json({
      tables: [],
      views: [],
      procedures: []
    });
  }
});

// API proxy endpoint for external API calls
app.all('/api/proxy/*', async (req, res) => {
  try {
    const targetUrl = req.url.replace('/api/proxy/', '');
    const method = req.method;
    const headers = { ...req.headers };
    delete headers.host; // Remove host header
    
    // Forward the request to the target URL
    const response = await fetch(targetUrl, {
      method,
      headers,
      body: method !== 'GET' ? JSON.stringify(req.body) : undefined
    });
    
    const data = await response.text();
    
    res.status(response.status).set(response.headers.raw()).send(data);
  } catch (error) {
    res.status(500).json({ error: 'Proxy request failed', message: error.message });
  }
});

// Database statistics endpoint
app.get('/api/database/stats', (req, res) => {
  const stats = {
    connectionPools: connectionPools.size,
    activeConnections: 0,
    totalBindings: 0,
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  };
  
  // Calculate active connections from pools
  for (const [key, pool] of connectionPools.entries()) {
    if (pool.totalCount !== undefined) {
      stats.activeConnections += pool.totalCount;
    }
  }
  
  res.json(stats);
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    databaseConnections: connectionPools.size
  });
});

// ===== DATA MANAGEMENT APIs =====

// File upload and management endpoints
app.post('/api/files/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      });
    }

    const fileInfo = {
      id: `file_${Date.now()}`,
      originalName: req.file.originalname,
      fileName: req.file.filename,
      filePath: req.file.path,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      uploadDate: new Date().toISOString(),
      status: 'uploaded'
    };

    // Process the file based on type
    try {
      const fileExt = path.extname(req.file.originalname).toLowerCase();
      let processedData = null;
      let columns = [];
      let recordCount = 0;

      if (fileExt === '.csv') {
        // Process CSV file
        const csvData = await processCSVFile(req.file.path);
        processedData = csvData.data;
        columns = csvData.columns;
        recordCount = csvData.data.length;
      } else if (fileExt === '.json') {
        // Process JSON file
        const jsonData = await processJSONFile(req.file.path);
        processedData = jsonData.data;
        columns = jsonData.columns;
        recordCount = jsonData.data.length;
      } else if (fileExt === '.xlsx' || fileExt === '.xls') {
        // Process Excel file
        const excelData = await processExcelFile(req.file.path);
        processedData = excelData.data;
        columns = excelData.columns;
        recordCount = excelData.data.length;
      }

      fileInfo.status = 'processed';
      fileInfo.data = processedData;
      fileInfo.columns = columns;
      fileInfo.recordCount = recordCount;

      res.json({
        success: true,
        data: fileInfo,
        message: 'File uploaded and processed successfully'
      });

    } catch (processingError) {
      fileInfo.status = 'processing_failed';
      fileInfo.error = processingError.message;
      
      res.json({
        success: false,
        data: fileInfo,
        error: `File uploaded but processing failed: ${processingError.message}`
      });
    }

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'File upload failed'
    });
  }
});

// File processing functions
async function processCSVFile(filePath) {
  const fs = require('fs').promises;
  const csv = require('csv-parser');
  const results = [];
  
  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => {
        if (results.length === 0) {
          reject(new Error('CSV file is empty or invalid'));
          return;
        }
        
        const columns = Object.keys(results[0]);
        resolve({ data: results, columns });
      })
      .on('error', reject);
  });
}

async function processJSONFile(filePath) {
  const fs = require('fs').promises;
  const content = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(content);
  
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('JSON file must contain an array of objects');
  }
  
  const columns = Object.keys(data[0]);
  return { data, columns };
}

async function processExcelFile(filePath) {
  const XLSX = require('xlsx');
  const workbook = XLSX.readFile(filePath, { cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  
  const data = XLSX.utils.sheet_to_json(worksheet, { 
    header: 1,
    defval: '',
    raw: false
  });
  
  if (data.length < 2) {
    throw new Error('Excel file must have at least a header row and one data row');
  }
  
  const headers = data[0];
  const rows = data.slice(1).map(row => {
    const obj = {};
    headers.forEach((header, index) => {
      obj[header] = row[index] || '';
    });
    return obj;
  });
  
  return { data: rows, columns: headers };
}

app.get('/api/files/history', (req, res) => {
  try {
    // Return mock file upload history
    const mockHistory = [
      {
        id: 'file_1',
        fileName: 'sample_data.csv',
        fileSize: 1024 * 50, // 50KB
        uploadDate: new Date().toISOString(),
        status: 'completed',
        recordCount: 1000,
        columns: ['id', 'name', 'email', 'created_at']
      },
      {
        id: 'file_2',
        fileName: 'users.xlsx',
        fileSize: 1024 * 25, // 25KB
        uploadDate: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
        status: 'completed',
        recordCount: 500,
        columns: ['user_id', 'username', 'email', 'role']
      }
    ];
    
    res.json({
      success: true,
      data: mockHistory,
      total: mockHistory.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get file history'
    });
  }
});

app.delete('/api/files/:fileId', (req, res) => {
  try {
    const { fileId } = req.params;
    
    // Mock file deletion
    res.json({
      success: true,
      message: `File ${fileId} deleted successfully`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete file'
    });
  }
});

// Database connection management endpoints
app.post('/api/database/connections', async (req, res) => {
  try {
    const { name, type, host, port, database, username, password, ssl, connectionTimeout, maxConnections } = req.body;
    
    if (!name || !type || !host || !database || !username || !password) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, type, host, database, username, password'
      });
    }
    
    // Mock connection creation
    const newConnection = {
      id: `conn_${Date.now()}`,
      name,
      type,
      host,
      port: port || 5432,
      database,
      username,
      password,
      ssl: ssl || false,
      connectionTimeout: connectionTimeout || 10000,
      maxConnections: maxConnections || 10,
      active: false,
      lastConnected: null,
      lastQuery: null,
      createdAt: new Date().toISOString()
    };
    
    res.json({
      success: true,
      data: newConnection,
      message: 'Database connection created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create database connection'
    });
  }
});

app.get('/api/database/connections', (req, res) => {
  try {
    // Return mock database connections
    const mockConnections = [
      {
        id: 'conn_1',
        name: 'Local PostgreSQL',
        type: 'postgres',
        host: 'localhost',
        port: 5432,
        database: 'dashboard_builder',
        username: 'postgres',
        password: '****',
        ssl: false,
        connectionTimeout: 10000,
        maxConnections: 10,
        active: true,
        lastConnected: new Date().toISOString(),
        lastQuery: 'SELECT * FROM users LIMIT 10',
        createdAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 'conn_2',
        name: 'Production MySQL',
        type: 'mysql',
        host: 'prod-db.company.com',
        port: 3306,
        database: 'analytics',
        username: 'analytics_user',
        password: '****',
        ssl: true,
        connectionTimeout: 15000,
        maxConnections: 20,
        active: false,
        lastConnected: new Date(Date.now() - 172800000).toISOString(), // 2 days ago
        lastQuery: 'SELECT COUNT(*) FROM sales',
        createdAt: new Date(Date.now() - 259200000).toISOString() // 3 days ago
      }
    ];
    
    res.json({
      success: true,
      data: mockConnections,
      total: mockConnections.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get database connections'
    });
  }
});

app.put('/api/database/connections/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const updateData = req.body;
    
    // Mock connection update
    res.json({
      success: true,
      message: `Database connection ${connectionId} updated successfully`,
      data: { id: connectionId, ...updateData },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update database connection'
    });
  }
});

app.delete('/api/database/connections/:connectionId', (req, res) => {
  try {
    const { connectionId } = req.params;
    
    // Mock connection deletion
    res.json({
      success: true,
      message: `Database connection ${connectionId} deleted successfully`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete database connection'
    });
  }
});

app.post('/api/database/connections/:connectionId/activate', (req, res) => {
  try {
    const { connectionId } = req.params;
    
    // Mock connection activation
    res.json({
      success: true,
      message: `Database connection ${connectionId} activated successfully`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to activate database connection'
    });
  }
});

// API endpoint management
app.post('/api/api/endpoints', async (req, res) => {
  try {
    const endpointData = req.body;
    
    if (!endpointData.name || !endpointData.url || !endpointData.method) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, url, method'
      });
    }
    
    // Mock endpoint creation
    const newEndpoint = {
      id: `api_${Date.now()}`,
      ...endpointData,
      createdAt: new Date().toISOString(),
      lastTested: null,
      status: 'active'
    };
    
    res.json({
      success: true,
      data: newEndpoint,
      message: 'API endpoint created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create API endpoint'
    });
  }
});

app.get('/api/api/endpoints', (req, res) => {
  try {
    // Return mock API endpoints
    const mockEndpoints = [
      {
        id: 'api_1',
        name: 'User Management API',
        url: 'https://api.company.com/users',
        method: 'GET',
        headers: { 'Authorization': 'Bearer ****' },
        params: { 'limit': '100' },
        body: null,
        bodyType: 'json',
        timeout: 30000,
        retryCount: 3,
        cacheEnabled: true,
        cacheDuration: 300,
        rateLimit: 60,
        authentication: { type: 'bearer' },
        dataTransformation: { type: 'none' },
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        lastTested: new Date().toISOString(),
        status: 'active'
      },
      {
        id: 'api_2',
        name: 'Sales Data API',
        url: 'https://api.company.com/sales',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        params: {},
        body: { 'date_range': 'last_30_days' },
        bodyType: 'json',
        timeout: 45000,
        retryCount: 2,
        cacheEnabled: false,
        cacheDuration: 0,
        rateLimit: 30,
        authentication: { type: 'apiKey' },
        dataTransformation: { type: 'none' },
        createdAt: new Date(Date.now() - 172800000).toISOString(),
        lastTested: new Date(Date.now() - 86400000).toISOString(),
        status: 'active'
      }
    ];
    
    res.json({
      success: true,
      data: mockEndpoints,
      total: mockEndpoints.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get API endpoints'
    });
  }
});

app.put('/api/api/endpoints/:endpointId', async (req, res) => {
  try {
    const { endpointId } = req.params;
    const updateData = req.body;
    
    // Mock endpoint update
    res.json({
      success: true,
      message: `API endpoint ${endpointId} updated successfully`,
      data: { id: endpointId, ...updateData },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update API endpoint'
    });
  }
});

app.delete('/api/api/endpoints/:endpointId', (req, res) => {
  try {
    const { endpointId } = req.params;
    
    // Mock endpoint deletion
    res.json({
      success: true,
      message: `API endpoint ${endpointId} deleted successfully`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete API endpoint'
    });
  }
});

app.post('/api/api/endpoints/:endpointId/test', async (req, res) => {
  try {
    const { endpointId } = req.params;
    const endpoint = req.body;
    
    // Mock API test execution
    const startTime = Date.now();
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));
    
    const executionTime = Date.now() - startTime;
    
    // Mock success response
    res.json({
      success: true,
      data: {
        status: 200,
        headers: { 'content-type': 'application/json' },
        body: { message: 'API test successful', timestamp: new Date().toISOString() },
        executionTime
      },
      message: 'API test completed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'API test failed'
    });
  }
});

// Data binding management
app.post('/api/data-binding/create', async (req, res) => {
  try {
    const { sourceId, sourceType, targetWidgetId, bindingConfig } = req.body;
    
    if (!sourceId || !sourceType || !targetWidgetId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: sourceId, sourceType, targetWidgetId'
      });
    }
    
    // Mock binding creation
    const newBinding = {
      id: `binding_${Date.now()}`,
      sourceId,
      sourceType,
      targetWidgetId,
      bindingConfig: bindingConfig || {},
      createdAt: new Date().toISOString(),
      status: 'active'
    };
    
    res.json({
      success: true,
      data: newBinding,
      message: 'Data binding created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create data binding'
    });
  }
});

app.get('/api/data-binding/list', (req, res) => {
  try {
    // Return mock data bindings
    const mockBindings = [
      {
        id: 'binding_1',
        sourceId: 'file_1',
        sourceType: 'file',
        targetWidgetId: 'widget_chart_1',
        bindingConfig: {
          xAxis: 'created_at',
          yAxis: 'count',
          aggregation: 'sum'
        },
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        status: 'active'
      },
      {
        id: 'binding_2',
        sourceId: 'conn_1',
        sourceType: 'database',
        targetWidgetId: 'widget_table_1',
        bindingConfig: {
          query: 'SELECT * FROM users LIMIT 100',
          refreshInterval: 300
        },
        createdAt: new Date(Date.now() - 172800000).toISOString(),
        status: 'active'
      }
    ];
    
    res.json({
      success: true,
      data: mockBindings,
      total: mockBindings.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get data bindings'
    });
  }
});

app.delete('/api/data-binding/:bindingId', (req, res) => {
  try {
    const { bindingId } = req.params;
    
    // Mock binding deletion
    res.json({
      success: true,
      message: `Data binding ${bindingId} deleted successfully`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete data binding'
    });
  }
});

// Data source discovery and metadata
app.get('/api/data-sources/discover', (req, res) => {
  try {
    // Return mock data source discovery
    const mockDiscovery = {
      files: [
        { id: 'file_1', name: 'sample_data.csv', type: 'csv', recordCount: 1000, columns: ['id', 'name', 'email'] },
        { id: 'file_2', name: 'users.xlsx', type: 'excel', recordCount: 500, columns: ['user_id', 'username', 'role'] }
      ],
      databases: [
        { id: 'conn_1', name: 'Local PostgreSQL', type: 'postgres', tables: ['users', 'orders', 'products'] },
        { id: 'conn_2', name: 'Production MySQL', type: 'mysql', tables: ['sales', 'customers', 'inventory'] }
      ],
      apis: [
        { id: 'api_1', name: 'User Management API', type: 'rest', endpoints: ['/users', '/users/{id}'] },
        { id: 'api_2', name: 'Sales Data API', type: 'rest', endpoints: ['/sales', '/analytics'] }
      ]
    };
    
    res.json({
      success: true,
      data: mockDiscovery,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to discover data sources'
    });
  }
});

// Export/Import functionality
app.post('/api/export/connections', (req, res) => {
  try {
    const { connections } = req.body;
    
    // Mock export response
    res.json({
      success: true,
      data: {
        exportId: `export_${Date.now()}`,
        connections: connections || [],
        format: 'json',
        timestamp: new Date().toISOString()
      },
      message: 'Connections exported successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to export connections'
    });
  }
});

app.post('/api/import/connections', (req, res) => {
  try {
    const { connections, overwrite } = req.body;
    
    if (!connections || !Array.isArray(connections)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid connections data'
      });
    }
    
    // Mock import response
    res.json({
      success: true,
      data: {
        importId: `import_${Date.now()}`,
        importedCount: connections.length,
        overwrittenCount: overwrite ? connections.length : 0,
        timestamp: new Date().toISOString()
      },
      message: 'Connections imported successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to import connections'
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server error:', error);
  
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 50MB.'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        error: 'Too many files. Only one file allowed.'
      });
    }
  }
  
  res.status(500).json({
    success: false,
    error: error.message || 'Internal server error'
  });
});

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.originalUrl} not found`
  });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Dashboard Builder Server running on port ${port}`);
  console.log(`📁 Upload directory: ${path.join(__dirname, 'uploads')}`);
  console.log(`🔗 Server URL: http://localhost:${port}`);
  console.log(`📊 Data Management APIs ready!`);
});

