/**
 * TableSchema - Handles automatic table creation and schema inference
 * for MS SQL Server based on uploaded data
 */
class TableSchema {
  constructor(name, columns = []) {
    this.name = name;
    this.columns = columns;
    this.createdAt = new Date();
    this.lastModified = new Date();
  }

  /**
   * Infer SQL Server data type from JavaScript value
   * @param {any} value - The value to analyze
   * @param {string} columnName - Column name for context
   * @returns {string} SQL Server data type
   */
  static inferDataType(value, columnName = '') {
    if (value === null || value === undefined) {
      return 'NVARCHAR(255)';
    }

    const type = typeof value;
    
    switch (type) {
      case 'string':
        // Check if it's a date string
        if (this.isDateString(value)) {
          return 'DATETIME2';
        }
        // Check if it's a GUID
        if (this.isGuid(value)) {
          return 'UNIQUEIDENTIFIER';
        }
        // Check if it's a boolean string
        if (this.isBooleanString(value)) {
          return 'BIT';
        }
        // Check length for appropriate VARCHAR size
        if (value.length <= 50) {
          return 'NVARCHAR(50)';
        } else if (value.length <= 255) {
          return 'NVARCHAR(255)';
        } else if (value.length <= 1000) {
          return 'NVARCHAR(1000)';
        } else {
          return 'NVARCHAR(MAX)';
        }

      case 'number':
        if (Number.isInteger(value)) {
          if (value >= -2147483648 && value <= 2147483647) {
            return 'INT';
          } else if (value >= -9223372036854775808 && value <= 9223372036854775807) {
            return 'BIGINT';
          } else {
            return 'DECIMAL(18,0)';
          }
        } else {
          // Check if it's a date (Excel serial date)
          if (this.isExcelDate(value)) {
            return 'DATETIME2';
          }
          return 'DECIMAL(18,4)';
        }

      case 'boolean':
        return 'BIT';

      case 'object':
        if (value instanceof Date) {
          return 'DATETIME2';
        }
        return 'NVARCHAR(MAX)';

      default:
        return 'NVARCHAR(255)';
    }
  }

  /**
   * Check if string represents a date
   * @param {string} value - String to check
   * @returns {boolean} True if it's a date string
   */
  static isDateString(value) {
    if (typeof value !== 'string') return false;
    
    // Common date formats
    const datePatterns = [
      /^\d{4}-\d{2}-\d{2}$/, // YYYY-MM-DD
      /^\d{2}\/\d{2}\/\d{4}$/, // MM/DD/YYYY
      /^\d{2}-\d{2}-\d{4}$/, // DD-MM-YYYY
      /^\d{1,2}\/\d{1,2}\/\d{2,4}$/, // M/D/YY or M/D/YYYY
      /^\d{1,2}-\d{1,2}-\d{2,4}$/, // M-D-YY or M-D-YYYY
    ];

    return datePatterns.some(pattern => pattern.test(value));
  }

  /**
   * Check if string represents a GUID
   * @param {string} value - String to check
   * @returns {boolean} True if it's a GUID
   */
  static isGuid(value) {
    if (typeof value !== 'string') return false;
    
    const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return guidPattern.test(value);
  }

  /**
   * Check if string represents a boolean
   * @param {string} value - String to check
   * @returns {boolean} True if it's a boolean string
   */
  static isBooleanString(value) {
    if (typeof value !== 'string') return false;
    
    const booleanValues = ['true', 'false', 'yes', 'no', '1', '0', 't', 'f', 'y', 'n'];
    return booleanValues.includes(value.toLowerCase());
  }

  /**
   * Check if number is an Excel serial date
   * @param {number} value - Number to check
   * @returns {boolean} True if it's an Excel serial date
   */
  static isExcelDate(value) {
    if (typeof value !== 'number') return false;
    
    // Excel dates start from January 1, 1900 (serial number 1)
    // Most reasonable dates fall between 1900 and 2100
    return value > 1 && value < 100000 && value % 1 !== 0;
  }

  /**
   * Generate SQL Server CREATE TABLE statement
   * @returns {string} CREATE TABLE SQL statement
   */
  generateCreateTableSQL() {
    if (!this.columns || this.columns.length === 0) {
      throw new Error('No columns defined for table creation');
    }

    const columnDefinitions = this.columns.map(col => {
      const nullable = col.nullable !== false ? 'NULL' : 'NOT NULL';
      const defaultValue = col.defaultValue ? `DEFAULT ${col.defaultValue}` : '';
      const identity = col.isIdentity ? 'IDENTITY(1,1)' : '';
      
      let definition = `[${col.name}] ${col.dataType}`;
      
      if (identity) {
        definition += ` ${identity}`;
      }
      
      if (defaultValue) {
        definition += ` ${defaultValue}`;
      }
      
      definition += ` ${nullable}`;
      
      return definition;
    });

    // Add primary key if we have an ID column
    const idColumn = this.columns.find(col => 
      col.name.toLowerCase().includes('id') && 
      (col.dataType.includes('INT') || col.dataType.includes('BIGINT'))
    );

    let sql = `CREATE TABLE [${this.name}] (\n`;
    sql += `  ${columnDefinitions.join(',\n  ')}`;
    
    if (idColumn) {
      sql += `,\n  CONSTRAINT [PK_${this.name}] PRIMARY KEY CLUSTERED ([${idColumn.name}])`;
    }
    
    sql += '\n);';

    // Add indexes for better performance
    const indexColumns = this.columns.filter(col => 
      col.dataType.includes('NVARCHAR') || 
      col.dataType.includes('VARCHAR') ||
      col.dataType.includes('DATETIME')
    ).slice(0, 3); // Limit to 3 indexes

    indexColumns.forEach((col, index) => {
      sql += `\n\nCREATE NONCLUSTERED INDEX [IX_${this.name}_${col.name}] ON [${this.name}] ([${col.name}]);`;
    });

    return sql;
  }

  /**
   * Generate INSERT statement for data
   * @param {Array} data - Array of data objects
   * @returns {string} INSERT SQL statement
   */
  generateInsertSQL(data) {
    if (!data || data.length === 0) {
      throw new Error('No data provided for INSERT statement');
    }

    const columns = this.columns.map(col => `[${col.name}]`);
    const values = data.map(row => {
      const rowValues = this.columns.map(col => {
        const value = row[col.name];
        return this.formatValueForSQL(value, col.dataType);
      });
      return `(${rowValues.join(', ')})`;
    });

    return `INSERT INTO [${this.name}] (${columns.join(', ')})\nVALUES\n${values.join(',\n')};`;
  }

  /**
   * Format value for SQL INSERT statement
   * @param {any} value - Value to format
   * @param {string} dataType - SQL data type
   * @returns {string} Formatted value for SQL
   */
  formatValueForSQL(value, dataType) {
    if (value === null || value === undefined) {
      return 'NULL';
    }

    switch (dataType) {
      case 'NVARCHAR(MAX)':
      case 'NVARCHAR(255)':
      case 'NVARCHAR(50)':
      case 'VARCHAR(255)':
      case 'VARCHAR(50)':
        return `N'${String(value).replace(/'/g, "''")}'`;
      
      case 'DATETIME2':
        if (value instanceof Date) {
          return `'${value.toISOString()}'`;
        } else if (typeof value === 'number' && this.constructor.isExcelDate(value)) {
          // Convert Excel serial date to SQL Server date
          const date = new Date((value - 25569) * 86400 * 1000);
          return `'${date.toISOString()}'`;
        } else if (typeof value === 'string') {
          return `'${value}'`;
        }
        return 'NULL';
      
      case 'BIT':
        if (typeof value === 'boolean') {
          return value ? '1' : '0';
        } else if (typeof value === 'string') {
          const boolValue = this.constructor.isBooleanString(value);
          return boolValue ? '1' : '0';
        } else if (typeof value === 'number') {
          return value ? '1' : '0';
        }
        return '0';
      
      case 'INT':
      case 'BIGINT':
      case 'DECIMAL(18,4)':
      case 'DECIMAL(18,0)':
        if (typeof value === 'number') {
          return value.toString();
        } else if (typeof value === 'string' && !isNaN(Number(value))) {
          return Number(value).toString();
        }
        return '0';
      
      case 'UNIQUEIDENTIFIER':
        if (typeof value === 'string' && this.constructor.isGuid(value)) {
          return `'${value}'`;
        }
        return 'NULL';
      
      default:
        return `N'${String(value).replace(/'/g, "''")}'`;
    }
  }

  /**
   * Update schema based on new data
   * @param {Array} newData - New data to analyze
   */
  updateSchemaFromData(newData) {
    if (!newData || newData.length === 0) return;

    newData.forEach(row => {
      Object.keys(row).forEach(columnName => {
        const existingColumn = this.columns.find(col => col.name === columnName);
        const value = row[columnName];
        const inferredType = this.constructor.inferDataType(value, columnName);

        if (!existingColumn) {
          // Add new column
          this.columns.push({
            name: columnName,
            dataType: inferredType,
            nullable: true,
            isIdentity: false
          });
        } else {
          // Check if we need to upgrade data type
          const currentType = existingColumn.dataType;
          if (this.shouldUpgradeDataType(currentType, inferredType)) {
            existingColumn.dataType = inferredType;
            existingColumn.lastModified = new Date();
          }
        }
      });
    });

    this.lastModified = new Date();
  }

  /**
   * Check if data type should be upgraded
   * @param {string} currentType - Current SQL data type
   * @param {string} newType - New inferred data type
   * @returns {boolean} True if upgrade is needed
   */
  shouldUpgradeDataType(currentType, newType) {
    // Type hierarchy for upgrades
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
   * Generate ALTER TABLE statements for schema changes
   * @param {TableSchema} oldSchema - Previous schema
   * @returns {Array<string>} Array of ALTER TABLE statements
   */
  generateAlterTableSQL(oldSchema) {
    const alterStatements = [];

    // Add new columns
    this.columns.forEach(newCol => {
      const oldCol = oldSchema.columns.find(col => col.name === newCol.name);
      if (!oldCol) {
        alterStatements.push(`ALTER TABLE [${this.name}] ADD [${newCol.name}] ${newCol.dataType} NULL;`);
      }
    });

    // Modify existing columns (be careful with data type changes)
    this.columns.forEach(newCol => {
      const oldCol = oldSchema.columns.find(col => col.name === newCol.name);
      if (oldCol && oldCol.dataType !== newCol.dataType) {
        // Only allow safe upgrades
        if (this.shouldUpgradeDataType(oldCol.dataType, newCol.dataType)) {
          alterStatements.push(`ALTER TABLE [${this.name}] ALTER COLUMN [${newCol.name}] ${newCol.dataType};`);
        }
      }
    });

    return alterStatements;
  }

  /**
   * Convert to JSON for storage/transmission
   * @returns {Object} JSON representation
   */
  toJSON() {
    return {
      name: this.name,
      columns: this.columns,
      createdAt: this.createdAt,
      lastModified: this.lastModified
    };
  }

  /**
   * Create from JSON
   * @param {Object} json - JSON data
   * @returns {TableSchema} New TableSchema instance
   */
  static fromJSON(json) {
    const schema = new TableSchema(json.name, json.columns);
    schema.createdAt = new Date(json.createdAt);
    schema.lastModified = new Date(json.lastModified);
    return schema;
  }
}

module.exports = TableSchema;
