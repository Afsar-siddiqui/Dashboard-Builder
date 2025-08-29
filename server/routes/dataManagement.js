/**
 * Data Management Routes
 * Handles file uploads, data processing, and table creation
 */
const express = require('express');
const router = express.Router();
const dataManagementController = require('../controllers/dataManagementController');
const rateLimiter = require('../middleware/rateLimiter');

// Apply rate limiting to file uploads
const uploadRateLimit = rateLimiter.createFileUploadLimiter();

// Apply rate limiting to other operations
const operationRateLimit = rateLimiter.createGeneralLimiter();

/**
 * @route POST /api/data-management/upload
 * @desc Upload and process file (CSV, Excel, JSON)
 * @access Public
 */
router.post('/upload', 
  uploadRateLimit,
  dataManagementController.getUploadMiddleware(),
  dataManagementController.processFileUpload.bind(dataManagementController)
);

/**
 * @route POST /api/data-management/create-table
 * @desc Create table in database from uploaded file
 * @access Public
 */
router.post('/create-table', 
  operationRateLimit,
  async (req, res) => {
    try {
      const { tableName, connectionConfig } = req.body;
      
      if (!tableName || !connectionConfig) {
        return res.status(400).json({
          success: false,
          message: 'Table name and connection configuration are required'
        });
      }

      const result = await dataManagementController.createTableInDatabase(tableName, connectionConfig);
      res.json(result);
    } catch (error) {
      console.error('Table creation error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create table',
        error: error.message
      });
    }
  }
);

/**
 * @route GET /api/data-management/files
 * @desc Get list of uploaded files
 * @access Public
 */
router.get('/files', 
  operationRateLimit,
  dataManagementController.getUploadedFiles.bind(dataManagementController)
);

/**
 * @route GET /api/data-management/files/:tableName
 * @desc Get details of specific uploaded file
 * @access Public
 */
router.get('/files/:tableName', 
  operationRateLimit,
  dataManagementController.getFileDetails.bind(dataManagementController)
);

/**
 * @route GET /api/data-management/preview/:tableName
 * @desc Preview data from uploaded file with pagination
 * @access Public
 */
router.get('/preview/:tableName', 
  operationRateLimit,
  dataManagementController.previewData.bind(dataManagementController)
);

/**
 * @route DELETE /api/data-management/files/:tableName
 * @desc Delete uploaded file
 * @access Public
 */
router.delete('/files/:tableName', 
  operationRateLimit,
  dataManagementController.deleteUploadedFile.bind(dataManagementController)
);

/**
 * @route POST /api/data-management/validate-schema
 * @desc Validate table schema before creation
 * @access Public
 */
router.post('/validate-schema', 
  operationRateLimit,
  (req, res) => {
    try {
      const { schema } = req.body;
      
      if (!schema || !schema.columns || !Array.isArray(schema.columns)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid schema format'
        });
      }

      // Validate column names
      const invalidColumns = schema.columns.filter(col => 
        !col.name || 
        typeof col.name !== 'string' || 
        col.name.trim() === '' ||
        /[^a-zA-Z0-9_]/.test(col.name)
      );

      if (invalidColumns.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid column names found',
          invalidColumns: invalidColumns.map(col => col.name)
        });
      }

      // Validate data types
      const validDataTypes = [
        'NVARCHAR(50)', 'NVARCHAR(255)', 'NVARCHAR(1000)', 'NVARCHAR(MAX)',
        'VARCHAR(50)', 'VARCHAR(255)', 'VARCHAR(1000)', 'VARCHAR(MAX)',
        'INT', 'BIGINT', 'DECIMAL(18,4)', 'DECIMAL(18,0)',
        'DATETIME2', 'BIT', 'UNIQUEIDENTIFIER'
      ];

      const invalidDataTypes = schema.columns.filter(col => 
        !validDataTypes.includes(col.dataType)
      );

      if (invalidDataTypes.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid data types found',
          invalidDataTypes: invalidDataTypes.map(col => ({
            column: col.name,
            dataType: col.dataType
          }))
        });
      }

      res.json({
        success: true,
        message: 'Schema validation passed',
        schema: schema
      });

    } catch (error) {
      console.error('Schema validation error:', error);
      res.status(500).json({
        success: false,
        message: 'Schema validation failed',
        error: error.message
      });
    }
  }
);

/**
 * @route POST /api/data-management/analyze-data
 * @desc Analyze data structure and suggest optimizations
 * @access Public
 */
router.post('/analyze-data', 
  operationRateLimit,
  (req, res) => {
    try {
      const { data, columns } = req.body;
      
      if (!data || !Array.isArray(data) || !columns || !Array.isArray(columns)) {
        return res.status(400).json({
          success: false,
          message: 'Data and columns arrays are required'
        });
      }

      if (data.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Data array cannot be empty'
        });
      }

      const analysis = {
        totalRecords: data.length,
        columnAnalysis: [],
        recommendations: [],
        estimatedTableSize: 0
      };

      // Analyze each column
      columns.forEach(column => {
        const columnData = data.map(row => row[column.name]);
        const nonNullValues = columnData.filter(val => val !== null && val !== undefined);
        const nullCount = columnData.length - nonNullValues.length;
        const nullPercentage = (nullCount / columnData.length) * 100;

        // Get unique values
        const uniqueValues = new Set(nonNullValues.map(val => String(val)));
        const uniquePercentage = (uniqueValues.size / nonNullValues.length) * 100;

        // Analyze data distribution
        let distribution = {};
        if (column.dataType.includes('NVARCHAR') || column.dataType.includes('VARCHAR')) {
          // String distribution
          const lengths = nonNullValues.map(val => String(val).length);
          distribution = {
            minLength: Math.min(...lengths),
            maxLength: Math.max(...lengths),
            avgLength: Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length)
          };
        } else if (column.dataType.includes('INT') || column.dataType.includes('DECIMAL')) {
          // Numeric distribution
          const numericValues = nonNullValues.map(val => parseFloat(val)).filter(val => !isNaN(val));
          if (numericValues.length > 0) {
            distribution = {
              min: Math.min(...numericValues),
              max: Math.max(...numericValues),
              avg: Math.round((numericValues.reduce((a, b) => a + b, 0) / numericValues.length) * 100) / 100
            };
          }
        }

        const columnAnalysis = {
          name: column.name,
          dataType: column.dataType,
          nullCount,
          nullPercentage: Math.round(nullPercentage * 100) / 100,
          uniqueCount: uniqueValues.size,
          uniquePercentage: Math.round(uniquePercentage * 100) / 100,
          distribution
        };

        analysis.columnAnalysis.push(columnAnalysis);

        // Generate recommendations
        if (nullPercentage > 50) {
          analysis.recommendations.push(`Column '${column.name}' has ${nullPercentage}% null values. Consider if this column is necessary.`);
        }

        if (uniquePercentage < 10 && column.dataType.includes('NVARCHAR')) {
          analysis.recommendations.push(`Column '${column.name}' has low uniqueness (${uniquePercentage}%). Consider using ENUM or a smaller VARCHAR size.`);
        }

        if (column.dataType.includes('NVARCHAR(MAX)') && distribution.avgLength < 100) {
          analysis.recommendations.push(`Column '${column.name}' average length is ${distribution.avgLength}. Consider using NVARCHAR(255) instead of NVARCHAR(MAX).`);
        }
      });

      // Estimate table size (rough calculation)
      let estimatedSize = 0;
      columns.forEach(column => {
        let columnSize = 0;
        if (column.dataType.includes('NVARCHAR(50)')) columnSize = 50;
        else if (column.dataType.includes('NVARCHAR(255)')) columnSize = 255;
        else if (column.dataType.includes('NVARCHAR(1000)')) columnSize = 1000;
        else if (column.dataType.includes('NVARCHAR(MAX)')) columnSize = 1000; // Estimate
        else if (column.dataType.includes('INT')) columnSize = 4;
        else if (column.dataType.includes('BIGINT')) columnSize = 8;
        else if (column.dataType.includes('DECIMAL')) columnSize = 8;
        else if (column.dataType.includes('DATETIME2')) columnSize = 8;
        else if (column.dataType.includes('BIT')) columnSize = 1;
        else if (column.dataType.includes('UNIQUEIDENTIFIER')) columnSize = 16;
        else columnSize = 255; // Default

        estimatedSize += columnSize * data.length;
      });

      analysis.estimatedTableSize = Math.round(estimatedSize / 1024); // KB

      res.json({
        success: true,
        data: analysis
      });

    } catch (error) {
      console.error('Data analysis error:', error);
      res.status(500).json({
        success: false,
        message: 'Data analysis failed',
        error: error.message
      });
    }
  }
);

/**
 * @route GET /api/data-management/health
 * @desc Health check for data management service
 * @access Public
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Data Management Service is healthy',
    timestamp: new Date().toISOString(),
    stats: {
      uploadedFiles: dataManagementController.uploadedFiles.size,
      tableSchemas: dataManagementController.tableSchemas.size
    }
  });
});

module.exports = router;
