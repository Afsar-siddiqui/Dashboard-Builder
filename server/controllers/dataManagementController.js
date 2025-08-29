/**
 * Data Management Controller
 * Handles file uploads, data processing, and automatic table creation
 */
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const csv = require('csv-parser');
const xlsx = require('xlsx');
const TableSchema = require('../models/TableSchema');
const connectionManager = require('../database/connectionManager');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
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
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.csv', '.xlsx', '.xls', '.json'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only CSV, Excel, and JSON files are allowed.'));
    }
  }
});

class DataManagementController {
  constructor() {
    this.uploadedFiles = new Map();
    this.tableSchemas = new Map();
  }

  /**
   * Get multer upload middleware
   * @returns {multer.Multer} Configured multer instance
   */
  getUploadMiddleware() {
    return upload.single('file');
  }

  /**
   * Process uploaded file and infer schema
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async processFileUpload(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      const filePath = req.file.path;
      const fileName = req.file.originalname;
      const fileExt = path.extname(fileName).toLowerCase();

      console.log(`Processing file: ${fileName} (${fileExt})`);

      let data, columns;
      
      // Process file based on type
      switch (fileExt) {
        case '.csv':
          ({ data, columns } = await this.processCSVFile(filePath));
          break;
        case '.xlsx':
        case '.xls':
          ({ data, columns } = await this.processExcelFile(filePath));
          break;
        case '.json':
          ({ data, columns } = await this.processJSONFile(filePath));
          break;
        default:
          throw new Error(`Unsupported file type: ${fileExt}`);
      }

      // Generate table name from filename
      const tableName = this.generateTableName(fileName);
      
      // Create table schema
      const schema = new TableSchema(tableName, columns);
      schema.updateSchemaFromData(data);

      // Store schema and data
      this.tableSchemas.set(tableName, schema);
      this.uploadedFiles.set(tableName, {
        fileName,
        filePath,
        data,
        columns,
        schema: schema.toJSON(),
        uploadedAt: new Date(),
        recordCount: data.length
      });

      // Clean up uploaded file
      await fs.unlink(filePath);

      res.json({
        success: true,
        message: 'File processed successfully',
        data: {
          tableName,
          fileName,
          recordCount: data.length,
          columns: columns.map(col => ({
            name: col.name,
            dataType: col.dataType,
            sampleValues: col.sampleValues?.slice(0, 5) || []
          })),
          schema: schema.toJSON()
        }
      });

    } catch (error) {
      console.error('File processing error:', error);
      
      // Clean up file on error
      if (req.file) {
        try {
          await fs.unlink(req.file.path);
        } catch (cleanupError) {
          console.error('Failed to cleanup file:', cleanupError);
        }
      }

      res.status(500).json({
        success: false,
        message: 'File processing failed',
        error: error.message
      });
    }
  }

  /**
   * Process CSV file
   * @param {string} filePath - Path to CSV file
   * @returns {Object} Object containing data and columns
   */
  async processCSVFile(filePath) {
    return new Promise((resolve, reject) => {
      const data = [];
      const columns = new Map();
      
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => {
          data.push(row);
          
          // Analyze columns for schema inference
          Object.keys(row).forEach(key => {
            if (!columns.has(key)) {
              columns.set(key, {
                name: key,
                dataType: 'NVARCHAR(255)',
                sampleValues: [],
                nullable: true,
                isIdentity: false
              });
            }
            
            const column = columns.get(key);
            if (column.sampleValues.length < 10) {
              column.sampleValues.push(row[key]);
            }
            
            // Infer data type from sample values
            const inferredType = TableSchema.inferDataType(row[key], key);
            if (this.shouldUpgradeDataType(column.dataType, inferredType)) {
              column.dataType = inferredType;
            }
          });
        })
        .on('end', () => {
          resolve({
            data,
            columns: Array.from(columns.values())
          });
        })
        .on('error', reject);
    });
  }

  /**
   * Process Excel file
   * @param {string} filePath - Path to Excel file
   * @returns {Object} Object containing data and columns
   */
  async processExcelFile(filePath) {
    try {
      const buffer = await fs.readFile(filePath);
      const workbook = xlsx.read(buffer, { 
        type: 'buffer',
        cellDates: true,
        cellNF: false,
        cellText: false
      });

      // Get first sheet
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert to JSON with options
      const data = xlsx.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: null,
        blankrows: false
      });

      if (data.length === 0) {
        throw new Error('Excel file is empty or has no data');
      }

      // Extract headers from first row
      const headers = data[0];
      const rows = data.slice(1);

      // Convert to object format
      const objectData = rows.map(row => {
        const obj = {};
        headers.forEach((header, index) => {
          if (header) {
            obj[header] = row[index] || null;
          }
        });
        return obj;
      }).filter(row => Object.keys(row).some(key => row[key] !== null));

      // Analyze columns for schema inference
      const columns = new Map();
      headers.forEach(header => {
        if (header) {
          columns.set(header, {
            name: header,
            dataType: 'NVARCHAR(255)',
            sampleValues: [],
            nullable: true,
            isIdentity: false
          });
        }
      });

      // Analyze data types from sample values
      objectData.forEach(row => {
        Object.keys(row).forEach(key => {
          if (columns.has(key)) {
            const column = columns.get(key);
            if (column.sampleValues.length < 10) {
              column.sampleValues.push(row[key]);
            }
            
            const inferredType = TableSchema.inferDataType(row[key], key);
            if (this.shouldUpgradeDataType(column.dataType, inferredType)) {
              column.dataType = inferredType;
            }
          }
        });
      });

      return {
        data: objectData,
        columns: Array.from(columns.values())
      };

    } catch (error) {
      throw new Error(`Excel processing failed: ${error.message}`);
    }
  }

  /**
   * Process JSON file
   * @param {string} filePath - Path to JSON file
   * @returns {Object} Object containing data and columns
   */
  async processJSONFile(filePath) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const jsonData = JSON.parse(content);
      
      let data;
      if (Array.isArray(jsonData)) {
        data = jsonData;
      } else if (typeof jsonData === 'object') {
        // If it's a single object, wrap it in an array
        data = [jsonData];
      } else {
        throw new Error('Invalid JSON format. Expected array or object.');
      }

      if (data.length === 0) {
        throw new Error('JSON file is empty or has no data');
      }

      // Analyze columns for schema inference
      const columns = new Map();
      
      data.forEach(row => {
        Object.keys(row).forEach(key => {
          if (!columns.has(key)) {
            columns.set(key, {
              name: key,
              dataType: 'NVARCHAR(255)',
              sampleValues: [],
              nullable: true,
              isIdentity: false
            });
          }
          
          const column = columns.get(key);
          if (column.sampleValues.length < 10) {
            column.sampleValues.push(row[key]);
          }
          
          const inferredType = TableSchema.inferDataType(row[key], key);
          if (this.shouldUpgradeDataType(column.dataType, inferredType)) {
            column.dataType = inferredType;
          }
        });
      });

      return {
        data,
        columns: Array.from(columns.values())
      };

    } catch (error) {
      throw new Error(`JSON processing failed: ${error.message}`);
    }
  }

  /**
   * Generate table name from filename
   * @param {string} fileName - Original filename
   * @returns {string} Generated table name
   */
  generateTableName(fileName) {
    // Remove extension and special characters
    let tableName = path.basename(fileName, path.extname(fileName))
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    // Ensure it starts with a letter
    if (!/^[a-zA-Z]/.test(tableName)) {
      tableName = 'Table_' + tableName;
    }

    // Add timestamp to ensure uniqueness
    const timestamp = Date.now().toString().slice(-6);
    tableName = `${tableName}_${timestamp}`;

    return tableName;
  }

  /**
   * Check if data type should be upgraded
   * @param {string} currentType - Current data type
   * @param {string} newType - New inferred data type
   * @returns {boolean} True if upgrade is needed
   */
  shouldUpgradeDataType(currentType, newType) {
    const typeHierarchy = {
      'NVARCHAR(50)': ['NVARCHAR(255)', 'NVARCHAR(1000)', 'NVARCHAR(MAX)'],
      'NVARCHAR(255)': ['NVARCHAR(1000)', 'NVARCHAR(MAX)'],
      'NVARCHAR(1000)': ['NVARCHAR(MAX)'],
      'VARCHAR(50)': ['VARCHAR(255)', 'NVARCHAR(255)', 'NVARCHAR(1000)', 'NVARCHAR(MAX)'],
      'VARCHAR(255)': ['NVARCHAR(255)', 'NVARCHAR(1000)', 'NVARCHAR(MAX)'],
      'INT': ['BIGINT', 'DECIMAL(18,4)'],
      'BIGINT': ['DECIMAL(18,4)'],
      'DECIMAL(18,0)': ['DECIMAL(18,4)']
    };

    return typeHierarchy[currentType]?.includes(newType) || false;
  }

  /**
   * Create table in database
   * @param {string} tableName - Name of table to create
   * @param {Object} connectionConfig - Database connection configuration
   * @returns {Object} Result of table creation
   */
  async createTableInDatabase(tableName, connectionConfig) {
    try {
      const schema = this.tableSchemas.get(tableName);
      if (!schema) {
        throw new Error(`Table schema not found for: ${tableName}`);
      }

      // Validate and format connection configuration
      if (!connectionConfig.driver) {
        throw new Error('Database driver is required');
      }

      // Ensure MSSQL connections have the correct property names
      const formattedConfig = { ...connectionConfig };
      if (connectionConfig.driver === 'mssql') {
        // MSSQL expects 'server' instead of 'host'
        if (connectionConfig.host && !connectionConfig.server) {
          formattedConfig.server = connectionConfig.host;
        }
        // Add MSSQL-specific options
        formattedConfig.encrypt = connectionConfig.encrypt !== false;
        formattedConfig.trustServerCertificate = connectionConfig.trustServerCertificate !== false;
        formattedConfig.enableArithAbort = connectionConfig.enableArithAbort !== false;
      }

      // Get database connection
      const connectionInfo = await connectionManager.getConnection(formattedConfig.driver, formattedConfig);
      if (!connectionInfo || !connectionInfo.connection) {
        throw new Error('Failed to get database connection');
      }

      const { connection, pool, kind } = connectionInfo;

      try {
        // Check if table already exists
        const tableExists = await this.checkTableExists(connection, tableName, kind);
        if (tableExists) {
          return {
            success: true,
            message: `Table ${tableName} already exists`,
            tableName,
            action: 'exists'
          };
        }

        // Generate CREATE TABLE SQL
        const createTableSQL = schema.generateCreateTableSQL();
        console.log(`Creating table with SQL:\n${createTableSQL}`);

        // Execute CREATE TABLE
        await this.executeSQL(connection, createTableSQL, kind);

        // Insert data
        const insertSQL = schema.generateInsertSQL(this.uploadedFiles.get(tableName).data);
        console.log(`Inserting data with SQL:\n${insertSQL}`);

        await this.executeSQL(connection, insertSQL, kind);

        return {
          success: true,
          message: `Table ${tableName} created successfully with ${this.uploadedFiles.get(tableName).data.length} records`,
          tableName,
          action: 'created',
          recordCount: this.uploadedFiles.get(tableName).data.length,
          schema: schema.toJSON()
        };

      } finally {
        // Release connection
        await connectionManager.releaseConnection(connectionInfo);
      }

    } catch (error) {
      console.error('Table creation error:', error);
      throw error;
    }
  }

  /**
   * Check if table exists in database
   * @param {Object} connection - Database connection
   * @param {string} tableName - Table name to check
   * @param {string} driver - Database driver type
   * @returns {boolean} True if table exists
   */
  async checkTableExists(connection, tableName, driver) {
    try {
      let sql;
      
      switch (driver) {
        case 'mssql':
          sql = `
            SELECT COUNT(*) as count 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = @tableName
          `;
          const mssqlResult = await connection.request()
            .input('tableName', tableName)
            .query(sql);
          return mssqlResult.recordset[0].count > 0;

        case 'mysql':
          sql = `
            SELECT COUNT(*) as count 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME = ? AND TABLE_SCHEMA = DATABASE()
          `;
          const mysqlResult = await connection.execute(sql, [tableName]);
          return mysqlResult[0][0].count > 0;

        case 'postgresql':
          sql = `
            SELECT COUNT(*) as count 
            FROM information_schema.tables 
            WHERE table_name = $1
          `;
          const pgResult = await connection.query(sql, [tableName]);
          return parseInt(pgResult.rows[0].count) > 0;

        default:
          throw new Error(`Unsupported database driver: ${driver}`);
      }
    } catch (error) {
      console.error('Error checking table existence:', error);
      return false;
    }
  }

  /**
   * Execute SQL statement
   * @param {Object} connection - Database connection
   * @param {string} sql - SQL statement to execute
   * @param {string} driver - Database driver type
   * @returns {Object} Query result
   */
  async executeSQL(connection, sql, driver) {
    try {
      switch (driver) {
        case 'mssql':
          return await connection.request().query(sql);

        case 'mysql':
          return await connection.execute(sql);

        case 'postgresql':
          return await connection.query(sql);

        default:
          throw new Error(`Unsupported database driver: ${driver}`);
      }
    } catch (error) {
      console.error('SQL execution error:', error);
      throw new Error(`SQL execution failed: ${error.message}`);
    }
  }

  /**
   * Get list of uploaded files
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getUploadedFiles(req, res) {
    try {
      const files = Array.from(this.uploadedFiles.entries()).map(([tableName, fileInfo]) => ({
        tableName,
        fileName: fileInfo.fileName,
        uploadedAt: fileInfo.uploadedAt,
        recordCount: fileInfo.recordCount,
        columns: fileInfo.columns,
        schema: fileInfo.schema
      }));

      res.json({
        success: true,
        data: files
      });
    } catch (error) {
      console.error('Error getting uploaded files:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get uploaded files',
        error: error.message
      });
    }
  }

  /**
   * Get file details by table name
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  getFileDetails(req, res) {
    try {
      const { tableName } = req.params;
      
      if (!this.uploadedFiles.has(tableName)) {
        return res.status(404).json({
          success: false,
          message: `File not found for table: ${tableName}`
        });
      }

      const fileInfo = this.uploadedFiles.get(tableName);
      const schema = this.tableSchemas.get(tableName);

      res.json({
        success: true,
        data: {
          tableName,
          fileName: fileInfo.fileName,
          uploadedAt: fileInfo.uploadedAt,
          recordCount: fileInfo.recordCount,
          columns: fileInfo.columns,
          schema: schema ? schema.toJSON() : null,
          sampleData: fileInfo.data.slice(0, 10) // First 10 rows
        }
      });
    } catch (error) {
      console.error('Error getting file details:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get file details',
        error: error.message
      });
    }
  }

  /**
   * Delete uploaded file
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  deleteUploadedFile(req, res) {
    try {
      const { tableName } = req.params;
      
      if (!this.uploadedFiles.has(tableName)) {
        return res.status(404).json({
          success: false,
          message: `File not found for table: ${tableName}`
        });
      }

      // Remove from storage
      this.uploadedFiles.delete(tableName);
      this.tableSchemas.delete(tableName);

      res.json({
        success: true,
        message: `File for table ${tableName} deleted successfully`
      });
    } catch (error) {
      console.error('Error deleting file:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete file',
        error: error.message
      });
    }
  }

  /**
   * Preview data from uploaded file
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  previewData(req, res) {
    try {
      const { tableName } = req.params;
      const { page = 1, pageSize = 50 } = req.query;
      
      if (!this.uploadedFiles.has(tableName)) {
        return res.status(404).json({
          success: false,
          message: `File not found for table: ${tableName}`
        });
      }

      const fileInfo = this.uploadedFiles.get(tableName);
      const data = fileInfo.data;
      
      // Pagination
      const startIndex = (page - 1) * pageSize;
      const endIndex = startIndex + parseInt(pageSize);
      const paginatedData = data.slice(startIndex, endIndex);
      
      // Calculate totals for numeric columns
      const totals = {};
      fileInfo.columns.forEach(column => {
        if (column.dataType.includes('INT') || column.dataType.includes('DECIMAL')) {
          totals[column.name] = data.reduce((sum, row) => {
            const value = parseFloat(row[column.name]);
            return sum + (isNaN(value) ? 0 : value);
          }, 0);
        }
      });

      res.json({
        success: true,
        data: {
          tableName,
          fileName: fileInfo.fileName,
          columns: fileInfo.columns,
          data: paginatedData,
          pagination: {
            currentPage: parseInt(page),
            pageSize: parseInt(pageSize),
            totalRecords: data.length,
            totalPages: Math.ceil(data.length / pageSize)
          },
          totals
        }
      });
    } catch (error) {
      console.error('Error previewing data:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to preview data',
        error: error.message
      });
    }
  }
}

module.exports = new DataManagementController();
