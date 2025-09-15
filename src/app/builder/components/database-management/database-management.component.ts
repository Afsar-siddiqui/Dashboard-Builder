import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpService, ApiResponse } from '../../../core/http.service';
import { AuthService } from '../../../core/auth.service';

interface DatabaseConnection {
  id?: number;
  name: string;
  description?: string;
  type: string;
  host: string;
  port?: number;
  database: string;
  username: string;
  password?: string;
  sslEnabled?: boolean;
  connectionString?: string;
  isActive?: boolean;
  lastTested?: string;
  lastSuccess?: string;
  lastError?: string;
  testCount?: number;
  successCount?: number;
  errorCount?: number;
  organizationId?: number;
  createdBy?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface ExecutedQuery {
  id?: number;
  name: string;
  description?: string;
  query: string;
  connectionId: number;
  connectionName?: string;
  databaseType?: string;
  databaseName?: string;
  resultColumns?: string[];
  resultRowCount?: number;
  executionTime?: number;
  lastExecuted?: string;
  executionCount?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  tags?: string[];
  favorite?: boolean;
}

interface QueryExecutionResult {
  success: boolean;
  data?: any[];
  columns?: string[];
  rowCount?: number;
  executionTime?: number;
  error?: string;
}

@Component({
  selector: 'app-database-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './database-management.component.html',
  styleUrls: ['./database-management.component.css']
})
export class DatabaseManagementComponent implements OnInit {
  databaseConnections: DatabaseConnection[] = [];
  showConnectionForm = false;
  isEditing = false;
  editingConnectionId?: number;
  loading = false;
  error: string | null = null;
  testingConnection = false;

  // Query management popup properties
  showQueryPopup = false;
  selectedConnection: DatabaseConnection | null = null;
  executedQueries: ExecutedQuery[] = [];
  showQueryForm = false;
  isEditingQuery = false;
  editingQueryId?: number;
  queryLoading = false;
  queryError: string | null = null;
  queryValidationError: string | null = null;
  executingQuery = false;
  queryResult: QueryExecutionResult | null = null;

  // Form data for queries
  newQuery: Partial<ExecutedQuery> = {
    name: '',
    description: '',
    query: '',
    tags: []
  };

  // Form data
  newConnection: Partial<DatabaseConnection> = {
    type: 'mssql',
    sslEnabled: false,
    isActive: true
  };

  // Database types
  databaseTypes = [
    { value: 'mssql', label: 'SQL Server', icon: 'fas fa-database' },
    { value: 'mysql', label: 'MySQL', icon: 'fab fa-mysql' },
    { value: 'postgresql', label: 'PostgreSQL', icon: 'fas fa-database' },
    { value: 'oracle', label: 'Oracle', icon: 'fas fa-database' },
    { value: 'mongodb', label: 'MongoDB', icon: 'fas fa-leaf' },
    { value: 'redis', label: 'Redis', icon: 'fas fa-memory' }
  ];

  constructor(
    private httpService: HttpService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.loadDatabaseConnections();
  }

  async loadDatabaseConnections() {
    try {
      this.loading = true;
      this.error = null;
      const response = await this.httpService.get<DatabaseConnection[]>('/database-connections').toPromise();
      this.databaseConnections = response?.data || [];
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to load database connections';
      console.error('Error loading database connections:', error);
    } finally {
      this.loading = false;
    }
  }

  showNewConnectionForm() {
    this.showConnectionForm = true;
    this.isEditing = false;
    this.editingConnectionId = undefined;
    this.resetForm();
  }

  editConnection(connection: DatabaseConnection) {
    this.showConnectionForm = true;
    this.isEditing = true;
    this.editingConnectionId = connection.id;
    this.newConnection = { ...connection };
  }

  cancelConnectionForm() {
    this.showConnectionForm = false;
    this.isEditing = false;
    this.editingConnectionId = undefined;
    this.resetForm();
  }

  resetForm() {
    this.newConnection = {
      type: 'mssql',
      sslEnabled: false,
      isActive: true
    };
  }

  async createDatabaseConnection() {
    try {
      this.loading = true;
      this.error = null;

      const connectionData = this.prepareConnectionData();
      
      let response: ApiResponse | undefined;
      if (this.isEditing && this.editingConnectionId) {
        response = await this.httpService.put(`/database-connections/${this.editingConnectionId}`, connectionData).toPromise();
      } else {
        response = await this.httpService.post('/database-connections', connectionData).toPromise();
      }

      if (response?.success) {
        await this.loadDatabaseConnections();
        this.cancelConnectionForm();
      } else {
        this.error = response?.message || 'Failed to save database connection';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to save database connection';
      console.error('Error saving database connection:', error);
    } finally {
      this.loading = false;
    }
  }

  prepareConnectionData(): any {
    const data: any = {
      name: this.newConnection.name,
      description: this.newConnection.description || '',
      type: this.newConnection.type,
      host: this.newConnection.host,
      database: this.newConnection.database,
      username: this.newConnection.username,
      sslEnabled: this.newConnection.sslEnabled || false,
      isActive: this.newConnection.isActive !== false
    };

    if (this.newConnection.port) {
      data.port = this.newConnection.port;
    }

    if (this.newConnection.password) {
      data.password = this.newConnection.password;
    }

    if (this.newConnection.connectionString) {
      data.connectionString = this.newConnection.connectionString;
    }

    return data;
  }

  async deleteDatabaseConnection(connectionId: number) {
    if (!confirm('Are you sure you want to delete this database connection?')) {
      return;
    }

    try {
      this.loading = true;
      this.error = null;
      const response: ApiResponse | undefined = await this.httpService.delete(`/database-connections/${connectionId}`).toPromise();
      
      if (response?.success) {
        await this.loadDatabaseConnections();
      } else {
        this.error = response?.message || 'Failed to delete database connection';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to delete database connection';
      console.error('Error deleting database connection:', error);
    } finally {
      this.loading = false;
    }
  }

  async testDatabaseConnection(connection: DatabaseConnection) {
    if (!connection.id) return;

    try {
      this.testingConnection = true;
      this.error = null;
      // Use the new GET endpoint to test connection by ID
      const response: ApiResponse | undefined = await this.httpService.get(`/database-connections/test/${connection.id}`).toPromise();
      
      if (response?.success) {
        // Refresh the connection to get updated test results
        //await this.loadDatabaseConnections();
        alert('Connection test completed successfully!');
      } else {
        this.error = response?.message || 'Connection test failed';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Connection test failed';
      console.error('Error testing database connection:', error);
    } finally {
      this.testingConnection = false;
    }
  }

  // Helper methods
  getDatabaseTypeIcon(type: string): string {
    const typeInfo = this.databaseTypes.find(t => t.value === type);
    return typeInfo?.icon || 'fas fa-database';
  }

  getDatabaseTypeLabel(type: string): string {
    const typeInfo = this.databaseTypes.find(t => t.value === type);
    return typeInfo?.label || type;
  }

  getConnectionStatusClass(connection: DatabaseConnection): string {
    if (connection.lastError) {
      return 'text-danger';
    } else if (connection.lastSuccess) {
      return 'text-success';
    } else {
      return 'text-muted';
    }
  }

  getConnectionStatusText(connection: DatabaseConnection): string {
    if (connection.lastError) {
      return 'Connection Failed';
    } else if (connection.lastSuccess) {
      return 'Connected';
    } else {
      return 'Not Tested';
    }
  }

  getDefaultPort(type: string): number {
    const ports: { [key: string]: number } = {
      'mssql': 1433,
      'mysql': 3306,
      'postgresql': 5432,
      'oracle': 1521,
      'mongodb': 27017,
      'redis': 6379
    };
    return ports[type] || 0;
  }

  onDatabaseTypeChange() {
    if (this.newConnection.type) {
      this.newConnection.port = this.getDefaultPort(this.newConnection.type);
    }
  }

  getConnectionStringPreview(): string {
    if (!this.newConnection.type || !this.newConnection.host || !this.newConnection.database) {
      return '';
    }

    const type = this.newConnection.type;
    const host = this.newConnection.host;
    const port = this.newConnection.port || this.getDefaultPort(type);
    const database = this.newConnection.database;
    const username = this.newConnection.username || 'username';

    switch (type) {
      case 'mssql':
        return `Server=${host},${port};Database=${database};User Id=${username};`;
      case 'mysql':
        return `mysql://${username}@${host}:${port}/${database}`;
      case 'postgresql':
        return `postgresql://${username}@${host}:${port}/${database}`;
      case 'oracle':
        return `oracle://${username}@${host}:${port}/${database}`;
      case 'mongodb':
        return `mongodb://${username}@${host}:${port}/${database}`;
      case 'redis':
        return `redis://${username}@${host}:${port}`;
      default:
        return '';
    }
  }

  viewConnectionDetails(connection: DatabaseConnection) {
    this.selectedConnection = connection;
    this.showQueryPopup = true;
    this.loadExecutedQueries();
  }

  closeQueryPopup() {
    this.showQueryPopup = false;
    this.selectedConnection = null;
    this.executedQueries = [];
    this.showQueryForm = false;
    this.isEditingQuery = false;
    this.editingQueryId = undefined;
    this.queryResult = null;
    this.queryError = null;
    this.resetQueryForm();
  }

  async loadExecutedQueries() {
    if (!this.selectedConnection?.id) return;

    try {
      this.queryLoading = true;
      this.queryError = null;
      const response: ApiResponse | undefined = await this.httpService.get(`/datasource/executed-queries?connectionId=${this.selectedConnection.id}`).toPromise();
      
      if (response?.success) {
        this.executedQueries = response.data || [];
      } else {
        this.queryError = response?.message || 'Failed to load executed queries';
      }
    } catch (error: any) {
      this.queryError = error.error?.message || 'Error loading executed queries';
      console.error('Error loading executed queries:', error);
    } finally {
      this.queryLoading = false;
    }
  }

  showNewQueryForm() {
    this.showQueryForm = true;
    this.isEditingQuery = false;
    this.editingQueryId = undefined;
    this.resetQueryForm();
  }

  showEditQueryForm(query: ExecutedQuery) {
    this.showQueryForm = true;
    this.isEditingQuery = true;
    this.editingQueryId = query.id;
    this.newQuery = { ...query };
  }

  cancelQueryForm() {
    this.showQueryForm = false;
    this.isEditingQuery = false;
    this.editingQueryId = undefined;
    this.resetQueryForm();
  }

  resetQueryForm() {
    this.newQuery = {
      name: '',
      description: '',
      query: '',
      tags: []
    };
  }

  async saveQuery() {
    if (!this.selectedConnection?.id || !this.newQuery.name || !this.newQuery.query) {
      this.queryError = 'Query name and SQL query are required';
      return;
    }

    // Basic validation - only check if query starts with SELECT
    const queryUpper = this.newQuery.query.trim().toUpperCase();
    if (!queryUpper.startsWith('SELECT')) {
      this.queryError = 'Only SELECT queries are allowed. Please start your query with SELECT.';
      return;
    }

    // Clear any existing validation errors
    this.queryValidationError = null;
    this.queryError = null;

    try {
      this.queryLoading = true;
      this.queryError = null;

      const queryData = {
        ...this.newQuery,
        connectionId: this.selectedConnection.id
      };

      console.log('Saving query with data:', queryData);

      let response: ApiResponse | undefined;
      if (this.isEditingQuery && this.editingQueryId) {
        console.log('Updating query with ID:', this.editingQueryId);
        response = await this.httpService.put(`/datasource/executed-queries/${this.editingQueryId}`, queryData).toPromise();
      } else {
        console.log('Creating new query');
        response = await this.httpService.post('/datasource/executed-queries', queryData).toPromise();
      }

      console.log('API Response:', response);

      if (response?.success) {
        console.log('Query saved successfully');
        await this.loadExecutedQueries();
        this.cancelQueryForm();
      } else {
        this.queryError = response?.message || 'Failed to save query';
        console.error('Save failed:', response);
      }
    } catch (error: any) {
      this.queryError = error.error?.message || 'Error saving query';
      console.error('Error saving query:', error);
    } finally {
      this.queryLoading = false;
    }
  }

  async deleteQuery(query: ExecutedQuery) {
    if (!query.id || !confirm('Are you sure you want to delete this query?')) {
      return;
    }

    try {
      this.queryLoading = true;
      this.queryError = null;
      const response: ApiResponse | undefined = await this.httpService.delete(`/datasource/executed-queries/${query.id}`).toPromise();
      
      if (response?.success) {
        await this.loadExecutedQueries();
      } else {
        this.queryError = response?.message || 'Failed to delete query';
      }
    } catch (error: any) {
      this.queryError = error.error?.message || 'Error deleting query';
      console.error('Error deleting query:', error);
    } finally {
      this.queryLoading = false;
    }
  }

  async executeQuery(query: ExecutedQuery) {
    if (!query.connectionId) {
      return;
    }

    // Validate query before execution
    this.validateQuery({ target: { value: query.query } });
    if (this.queryValidationError) {
      this.queryError = 'This query contains forbidden operations and cannot be executed';
      return;
    }

    try {
      this.executingQuery = true;
      this.queryError = null;
      this.queryResult = null;

      const response: any | undefined = await this.httpService.post('/datasource/execute-query', {
        connectionId: query.connectionId,
        query: query.query
      }).toPromise();

      if (response?.success) {
        this.queryResult = {
          success: true,
          data: response.data || [],
          columns: response?.columns || [],
          rowCount: response?.rowCount || 0,
          executionTime: response?.executionTime || 0
        };
        
        // Refresh the query list to update execution count and last executed
        //await this.loadExecutedQueries();
      } else {
        this.queryResult = {
          success: false,
          error: response?.message || 'Query execution failed'
        };
      }
    } catch (error: any) {
      this.queryResult = {
        success: false,
        error: error.error?.message || 'Error executing query'
      };
      console.error('Error executing query:', error);
    } finally {
      this.executingQuery = false;
    }
  }

  async toggleQueryFavorite(query: ExecutedQuery) {
    if (!query.id) return;

    try {
      const response: ApiResponse | undefined = await this.httpService.post(`/datasource/executed-queries/${query.id}/favorite`, {
        favorite: !query.favorite
      }).toPromise();

      if (response?.success) {
        query.favorite = !query.favorite;
      }
    } catch (error: any) {
      console.error('Error toggling favorite:', error);
    }
  }

  getQueryTags(tags: string[] | string | undefined): string[] {
    if (!tags) return [];
    if (Array.isArray(tags)) return tags;
    return tags.split(',').map(t => t.trim()).filter(t => t.length > 0);
  }

  // Helper method to convert tags string to array for form input
  getTagsAsString(tags: string[] | string | undefined): string {
    if (!tags) return '';
    if (Array.isArray(tags)) return tags.join(', ');
    return tags;
  }

  // Helper method to convert tags string input to array
  setTagsFromString(tagsString: string): string[] {
    if (!tagsString) return [];
    return tagsString.split(',').map(t => t.trim()).filter(t => t.length > 0);
  }

  // Validate and filter query to ensure only SELECT statements are allowed
  validateQuery(event: any) {
    let query = event.target.value;
    const originalQuery = query;
    this.queryValidationError = null;

    if (!query) {
      return; // Allow empty queries during typing
    }

    // Forbidden keywords that should be removed
    const forbiddenKeywords = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE',
      'EXEC', 'EXECUTE', 'SP_', 'XP_', '--', '/*', '*/', 'UNION',
      'GRANT', 'REVOKE', 'DENY', 'BACKUP', 'RESTORE', 'BULK', 'OPENROWSET',
      'OPENDATASOURCE', 'OPENQUERY', 'OPENXML', 'ADHOC', 'DISTRIBUTED'
    ];

    // Remove forbidden keywords (case insensitive)
    let filteredQuery = query;
    for (const keyword of forbiddenKeywords) {
      if (keyword === '--' || keyword === '/*' || keyword === '*/') {
        // Handle special comment patterns without word boundaries
        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escapedKeyword, 'gi');
        filteredQuery = filteredQuery.replace(regex, '');
      } else {
        // Handle regular keywords with word boundaries
        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escapedKeyword}\\b`, 'gi');
        filteredQuery = filteredQuery.replace(regex, '');
      }
    }

    // Remove suspicious patterns
    const suspiciousPatterns = [
      /;\s*(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)/gi,
      /;\s*(EXEC|EXECUTE)/gi,
      /--.*$/gm,  // Remove line comments
      /\/\*.*?\*\//gs,  // Remove block comments
      /UNION\s+SELECT/gi
    ];

    for (const pattern of suspiciousPatterns) {
      filteredQuery = filteredQuery.replace(pattern, '');
    }

    // Clean up extra spaces and newlines
    filteredQuery = filteredQuery.replace(/\s+/g, ' ').trim();

    // If the query was modified, update the textarea
    if (filteredQuery !== originalQuery) {
      event.target.value = filteredQuery;
      this.newQuery.query = filteredQuery;
      
      // Show a brief warning that forbidden words were removed
      this.queryValidationError = 'Forbidden keywords have been automatically removed. Only SELECT queries are allowed.';
      
      // Clear the warning after 3 seconds
      setTimeout(() => {
        this.queryValidationError = null;
      }, 3000);
    }

    // Final validation - only set error if query is not empty and doesn't start with SELECT
    const queryUpper = filteredQuery.trim().toUpperCase();
    
    if (queryUpper && !queryUpper.startsWith('SELECT')) {
      this.queryValidationError = 'Only SELECT queries are allowed. Please start your query with SELECT.';
    } else if (queryUpper && queryUpper.startsWith('SELECT')) {
      // Clear any existing validation error for valid SELECT queries
      this.queryValidationError = null;
    }
  }

  // Check if a query is valid (for disabling execute button)
  isQueryValid(query: string): boolean {
    if (!query) return false;
    
    const queryUpper = query.trim().toUpperCase();
    
    // Must start with SELECT
    if (!queryUpper.startsWith('SELECT')) {
      return false;
    }

    // Check for forbidden keywords
    const forbiddenKeywords = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE',
      'EXEC', 'EXECUTE', 'SP_', 'XP_', '--', '/*', '*/', 'UNION',
      'GRANT', 'REVOKE', 'DENY', 'BACKUP', 'RESTORE', 'BULK', 'OPENROWSET',
      'OPENDATASOURCE', 'OPENQUERY', 'OPENXML', 'ADHOC', 'DISTRIBUTED'
    ];

    for (const keyword of forbiddenKeywords) {
      if (queryUpper.includes(keyword)) {
        return false;
      }
    }

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /;\s*(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)/i,
      /;\s*(EXEC|EXECUTE)/i,
      /--/,
      /\/\*.*\*\//,
      /UNION\s+SELECT/i
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(queryUpper)) {
        return false;
      }
    }

    return true;
  }

  // Prevent typing forbidden words in real-time
  preventForbiddenInput(event: KeyboardEvent) {
    const target = event.target as HTMLTextAreaElement;
    const currentValue = target.value;
    const cursorPosition = target.selectionStart;
    
    // Get the character being typed
    const key = event.key;
    
    // Forbidden single characters
    const forbiddenChars = [';', '-', '/', '*'];
    
    // Check if the character being typed is forbidden
    if (forbiddenChars.includes(key)) {
      // Check if it's part of a forbidden pattern
      const textBeforeCursor = currentValue.substring(0, cursorPosition);
      const textAfterCursor = currentValue.substring(cursorPosition);
      const newText = textBeforeCursor + key + textAfterCursor;
      
      // Check for forbidden patterns that would be created
      const forbiddenPatterns = [
        /--/i,  // Line comment
        /\/\*/i,  // Block comment start
        /;\s*(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)/i
      ];
      
      for (const pattern of forbiddenPatterns) {
        if (pattern.test(newText)) {
          event.preventDefault();
          this.showTemporaryWarning('This character would create a forbidden pattern');
          return;
        }
      }
    }
    
    // Check for forbidden words being typed
    const forbiddenWords = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE',
      'EXEC', 'EXECUTE', 'UNION', 'GRANT', 'REVOKE', 'DENY'
    ];
    
    // Get the word being typed (from cursor position backwards)
    const textBeforeCursor = currentValue.substring(0, cursorPosition);
    const words = textBeforeCursor.split(/\s+/);
    const currentWord = words[words.length - 1] + key;
    
    for (const forbiddenWord of forbiddenWords) {
      if (currentWord.toUpperCase().includes(forbiddenWord)) {
        event.preventDefault();
        this.showTemporaryWarning(`The word '${forbiddenWord}' is not allowed`);
        return;
      }
    }
  }

  // Handle paste events to filter content
  handlePaste(event: ClipboardEvent) {
    event.preventDefault();
    
    const pastedText = event.clipboardData?.getData('text') || '';
    const target = event.target as HTMLTextAreaElement;
    const cursorPosition = target.selectionStart;
    
    // Filter the pasted content
    const filteredText = this.filterQueryText(pastedText);
    
    // Insert the filtered text
    const currentValue = target.value;
    const newValue = currentValue.substring(0, cursorPosition) + 
                    filteredText + 
                    currentValue.substring(target.selectionEnd);
    
    target.value = newValue;
    this.newQuery.query = newValue;
    
    // Trigger validation
    this.validateQuery({ target: target });
    
    if (filteredText !== pastedText) {
      this.showTemporaryWarning('Forbidden content was removed from pasted text');
    }
  }

  // Filter query text to remove forbidden content
  filterQueryText(text: string): string {
    let filteredText = text;
    
    // Remove forbidden keywords
    const forbiddenKeywords = [
      'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE',
      'EXEC', 'EXECUTE', 'SP_', 'XP_', '--', '/*', '*/', 'UNION',
      'GRANT', 'REVOKE', 'DENY', 'BACKUP', 'RESTORE', 'BULK', 'OPENROWSET',
      'OPENDATASOURCE', 'OPENQUERY', 'OPENXML', 'ADHOC', 'DISTRIBUTED'
    ];

    for (const keyword of forbiddenKeywords) {
      if (keyword === '--' || keyword === '/*' || keyword === '*/') {
        // Handle special comment patterns without word boundaries
        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escapedKeyword, 'gi');
        filteredText = filteredText.replace(regex, '');
      } else {
        // Handle regular keywords with word boundaries
        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escapedKeyword}\\b`, 'gi');
        filteredText = filteredText.replace(regex, '');
      }
    }

    // Remove suspicious patterns
    const suspiciousPatterns = [
      /;\s*(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)/gi,
      /;\s*(EXEC|EXECUTE)/gi,
      /--.*$/gm,  // Remove line comments
      /\/\*.*?\*\//gs,  // Remove block comments
      /UNION\s+SELECT/gi
    ];

    for (const pattern of suspiciousPatterns) {
      filteredText = filteredText.replace(pattern, '');
    }

    // Clean up extra spaces
    filteredText = filteredText.replace(/\s+/g, ' ').trim();
    
    return filteredText;
  }

  // Show temporary warning message
  showTemporaryWarning(message: string) {
    this.queryValidationError = message;
    setTimeout(() => {
      this.queryValidationError = null;
    }, 2000);
  }

  // Check if form is valid for submission
  isFormValidForSubmission(): boolean {
    return !!(this.newQuery.name && 
              this.newQuery.query && 
              this.newQuery.query.trim().toUpperCase().startsWith('SELECT') &&
              !this.queryLoading);
  }
}
