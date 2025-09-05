import { Component, OnInit, OnDestroy } from '@angular/core';
import { FileUploadService, FileUploadResult, FileProcessingOptions, UploadProgress } from '../../../core/file-upload.service';
import { DatabaseService, DatabaseConnection, QueryResult } from '../../../core/database.service';
import { ApiService, ApiEndpoint } from '../../../core/api.service';
import { DataBindingService } from '../../services/data-binding.service';
import { ErrorHandlerService, ErrorMessage } from '../../../core/error-handler.service';
import { ConfigService } from '../../../core/config.service';
import { Subscription } from 'rxjs';
import { HttpClient } from '@angular/common/http'; // Added HttpClient import

/**
 * Data Management Component
 * 
 * This component provides comprehensive data management capabilities for the dashboard builder,
 * including file uploads, database connections, API endpoint management, and data binding.
 * It serves as a central hub for managing all data sources that can be used in dashboard widgets.
 * 
 * Features:
 * - File upload and processing (CSV, JSON, Excel)
 * - Database connection management (PostgreSQL, MySQL, MongoDB, SQL Server)
 * - API endpoint configuration and testing
 * - Data binding between sources and widgets
 * - Real-time data source monitoring
 */
@Component({
  selector: 'app-data-management',
  templateUrl: './data-management.component.html',
  styleUrls: ['./data-management.component.css']
})
export class DataManagementComponent implements OnInit, OnDestroy {
  // ===== FILE UPLOAD PROPERTIES =====
  
  /** Currently selected file for upload */
  selectedFile: File | null = null;
  
  /** Configuration options for file processing (delimiter, encoding, etc.) */
  fileProcessingOptions: FileProcessingOptions;
  
  /** History of all file upload results */
  uploadResults: FileUploadResult[] = [];
  
  /** Flag indicating if a file upload is currently in progress */
  isUploading = false;

  /** Current upload progress information */
  uploadProgress: UploadProgress | null = null;

  /** Flag to show/hide the progress indicator */
  showProgress = false;

  /** Flag to show/hide the data preview modal */
  showDataPreview = false;

  /** Currently selected upload result for preview */
  selectedUploadResult: FileUploadResult | null = null;

  /** Number of rows to show in preview (paginated) */
  previewPageSize = 10;

  /** Current preview page */
  previewCurrentPage = 1;

  /** Math object reference for template use */
  Math = Math;

  // ===== DATABASE MANAGEMENT PROPERTIES =====
  
  /** List of all configured database connections */
  databaseConnections: DatabaseConnection[] = [];
  
  /** Currently selected database connection for query execution */
  selectedConnection: DatabaseConnection | null = null;
  
  /** SQL query text to be executed */
  queryText = '';

  /** Message to show when query is sanitized */
  sanitizationMessage = '';

  /** Message to show when edit query is sanitized */
  editSanitizationMessage = '';

  // Keywords that are not allowed in SELECT queries
  private forbiddenKeywords = [
    'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE',
    'GRANT', 'REVOKE', 'EXEC', 'EXECUTE', 'MERGE', 'CALL', 'BEGIN',
    'COMMIT', 'ROLLBACK', 'SAVEPOINT', 'LOCK', 'UNLOCK'
  ];
  
  /** Results from executed database queries */
  queryResults: QueryResult[] = [];
  
  /** Flag indicating if a query is currently being executed */
  isExecutingQuery = false;
  
  /** Flag to show/hide the new connection form */
  showConnectionForm = false;
  
  /** Flag indicating if we're editing an existing connection */
  isEditingConnection = false;
  
  /** ID of the connection being edited */
  editingConnectionId: string | null = null;
  
  /** Form data for creating a new database connection */
  newConnection: Partial<DatabaseConnection> = {};

  // ===== EXECUTED QUERIES MANAGEMENT =====
  
  /** List of stored executed queries for the selected connection */
  storedQueries: any[] = [];
  
  /** Currently selected stored query for editing */
  selectedStoredQuery: any = null;
  
  /** Flag to show/hide the stored queries list */
  showStoredQueries = false;
  
  /** Flag to show/hide the edit query form */
  showEditQueryForm = false;
  
  /** Flag indicating if we're editing a stored query */
  isEditingQuery = false;
  
  /** Form data for editing a stored query */
  editQueryForm: any = {
    name: '',
    description: '',
    query: '',
    tags: []
  };

  // ===== API MANAGEMENT PROPERTIES =====
  
  /** List of all configured API endpoints */
  apiEndpoints: ApiEndpoint[] = [];
  
  /** Currently selected API endpoint */
  selectedEndpoint: ApiEndpoint | null = null;
  
  /** Flag to show/hide the new endpoint form */
  showEndpointForm = false;
  
  /** Flag indicating if we're editing an existing endpoint */
  isEditing = false;
  
  /** Form data for creating/editing an API endpoint */
  newEndpoint: Partial<ApiEndpoint> = {
    method: 'GET',
    bodyType: 'json',
    headers: {},
    params: {},
    timeout: 30000,
    retryCount: 3,
    cacheEnabled: false,
    cacheDuration: 300,
    rateLimit: 60,
    authentication: { 
      type: 'none',
      apiKey: '',
      apiKeyHeader: 'X-API-Key',
      bearerToken: '',
      username: '',
      password: '',
      oauth2Config: {
        clientId: '',
        clientSecret: '',
        authorizationUrl: '',
        tokenUrl: '',
        redirectUri: '',
        scope: ''
      }
    },
    dataTransformation: { type: 'none' }
  };
  
  /** Form data parameters for form-encoded request bodies */
  formDataParams: { key: string; value: string }[] = [];

  // ===== DATA BINDING PROPERTIES =====
  
  /** Available data sources that can be bound to widgets */
  availableDataSources: any[] = [];
  
  /** Currently selected data source for binding */
  selectedDataSource: any = null;

  // ===== UI STATE PROPERTIES =====
  
  /** Currently active tab in the component */
  activeTab: 'files' | 'database' | 'api' | 'binding' | 'realtime' = 'files';
  
  /** Flag to show/hide advanced configuration options */
  showAdvancedOptions = false;

  /** Subscription manager for RxJS observables */
  private subscription = new Subscription();

  /**
   * Getter for authentication configuration with fallback
   * 
   * Ensures the authentication object exists and has default values
   * @returns The authentication configuration object
   */
  get authentication(): any {
    if (!this.newEndpoint.authentication) {
      this.newEndpoint.authentication = { 
        type: 'none',
        apiKey: '',
        apiKeyHeader: 'X-API-Key',
        bearerToken: '',
        username: '',
        password: '',
        oauth2Config: {
          clientId: '',
          clientSecret: '',
          authorizationUrl: '',
          tokenUrl: '',
          redirectUri: '',
          scope: ''
        }
      };
    }
    return this.newEndpoint.authentication;
  }

  /**
   * Constructor for DataManagementComponent
   * 
   * Initializes required services and sets default file processing options
   * @param fileUploadService - Service for handling file uploads and processing
   * @param databaseService - Service for database connection management
   * @param apiService - Service for API endpoint management
   * @param dataBindingService - Service for data binding operations
   * @param errorHandler - Service for handling API errors
   */
  constructor(
    private fileUploadService: FileUploadService,
    private databaseService: DatabaseService,
    private apiService: ApiService,
    private dataBindingService: DataBindingService,
    private errorHandler: ErrorHandlerService,
    private configService: ConfigService,
    private http: HttpClient // Added HttpClient injection
  ) {
    this.fileProcessingOptions = this.fileUploadService.getDefaultOptions();
  }

  /**
   * Lifecycle hook that is called after data-bound properties are initialized
   * 
   * Loads initial data and subscribes to service observables
   */
  ngOnInit(): void {
    this.loadData();
    this.subscribeToServices();
  }

  /**
   * Lifecycle hook that is called when the component is destroyed
   * 
   * Unsubscribes from all RxJS subscriptions to prevent memory leaks
   */
  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  /**
   * Test backend connection status
   */
  testBackendConnection(): void {
    const url = this.configService.apiUrl.replace('/api', '');
    this.http.get(url+'/health').subscribe({
      next: (response) => {
        console.log('Backend connection successful:', response);
      },
      error: (error) => {
        console.error('Backend connection failed:', error);
        alert('Backend connection failed. Please check if the server is running.');
      }
    });
  }

  /**
   * Loads initial data from all services
   * 
   * Retrieves database connections, API endpoints, upload history,
   * and updates the available data sources list
   */
  private loadData(): void {
    // Test backend connection first
    this.testBackendConnection();
    
    // Load data from services using Observables
    this.databaseService.getConnections().subscribe(connections => {
      this.databaseConnections = connections;
      this.updateAvailableDataSources();
    });
    
    this.apiEndpoints = this.apiService.getEndpoints();
    this.uploadResults = this.fileUploadService.getUploadHistory();
    this.updateAvailableDataSources();
  }

  /**
   * Subscribes to service observables for real-time updates
   * 
   * Listens for changes in upload history, database connections,
   * and API endpoints to keep the UI synchronized
   */
  private subscribeToServices(): void {
    this.subscription.add(
      this.fileUploadService.uploadHistory$.subscribe(results => {
        this.uploadResults = results;
        this.updateAvailableDataSources();
      })
    );

    this.subscription.add(
      this.fileUploadService.uploadProgress$.subscribe(progress => {
        this.uploadProgress = progress;
        this.showProgress = progress !== null;
        
        // Hide progress after completion or error
        if (progress && (progress.status === 'completed' || progress.status === 'error')) {
          setTimeout(() => {
            this.showProgress = false;
            this.uploadProgress = null;
          }, 3000); // Hide after 3 seconds
        }
      })
    );

    this.subscription.add(
      this.databaseService.connections$.subscribe(connections => {
        this.databaseConnections = connections;
        this.updateAvailableDataSources();
      })
    );

    this.subscription.add(
      this.apiService.endpoints$.subscribe(endpoints => {
        this.apiEndpoints = endpoints;
        this.updateAvailableDataSources();
      })
    );
  }

  /**
   * Updates the list of available data sources for binding
   * 
   * Combines file uploads, database connections, and API endpoints
   * into a unified list that can be bound to dashboard widgets
   */
  private updateAvailableDataSources(): void {
    this.availableDataSources = [
      ...this.uploadResults.map(result => ({
        id: `file_${result.fileName}`,
        name: result.fileName,
        type: 'file',
        data: result.data,
        columns: result.columns
      })),
      ...this.databaseConnections
        .filter(conn => conn.id) // Only include connections with valid IDs
        .map(conn => ({
          id: `db_${conn.id}`,
          name: `${conn.name} (${conn.type})`,
          type: 'database',
          connection: conn
        })),
      ...this.apiEndpoints.map(endpoint => ({
        id: `api_${endpoint.id}`,
        name: endpoint.name,
        type: 'api',
        endpoint: endpoint
      }))
    ];
  }

  // ===== FILE UPLOAD METHODS =====

  /**
   * Handles file selection from the file input
   * 
   * @param event - File input change event containing the selected file
   */
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
    }
  }

  /**
   * Uploads and processes a selected file
   * 
   * Uses the file upload service to process the file according to
   * the configured processing options and updates the upload history
   */
  uploadFile(): void {
    if (!this.selectedFile) return;

    this.isUploading = true;
    this.showProgress = true;
    
    // Clear any previous progress
    this.fileUploadService.clearProgress();
    
    this.fileUploadService.processFile(this.selectedFile, this.fileProcessingOptions).subscribe({
      next: (result) => {
        this.isUploading = false;
        
        if (result.success) {
          // File processed successfully
          console.log('File uploaded successfully:', result);
          
          // Reset file selection
          this.selectedFile = null;
          
          // Clear file input
          const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
          if (fileInput) {
            fileInput.value = '';
          }
        } else {
          // File processing failed
          console.error('File upload failed:', result.error);
          alert(`Upload failed: ${result.error}`);
        }
      },
      error: (error) => {
        this.isUploading = false;
        console.error('Upload error:', error);
        // Handle HTTP errors with status codes
        if (error.status) {
          const errorMessage = this.errorHandler.handleApiError(error);
          alert(this.errorHandler.formatErrorForDisplay(errorMessage));
        } else {
          alert('Upload failed. Please try again.');
        }
      }
    });
  }

  /**
   * Exports uploaded data to CSV format
   * 
   * @param result - The file upload result containing data and columns to export
   */
  exportToCSV(result: FileUploadResult): void {
    if (result.data && result.columns) {
      this.fileUploadService.exportToCSV(result.data, result.columns, result.fileName.replace(/\.[^/.]+$/, '.csv'));
    }
  }

  /**
   * Deletes a file upload result from the history
   * 
   * @param result - The file upload result to delete
   */
  deleteUploadResult(result: FileUploadResult): void {
    // Implementation would depend on service method
    console.log('Delete upload result:', result);
  }

  /**
   * Deletes a database connection
   * 
   * @param id - The ID of the database connection to delete
   */
  deleteDatabaseConnection(id: string): void {
    if (confirm('Are you sure you want to delete this connection?')) {
      this.databaseService.deleteConnection(id).subscribe({
        next: (success) => {
          if (success) {
            console.log('Connection deleted successfully');
          } else {
            alert('Failed to delete connection');
          }
        },
        error: (error) => {
          console.error('Failed to delete connection:', error);
          alert(`Failed to delete connection: ${error.message || 'Unknown error'}`);
        }
      });
    }
  }

  /**
   * Deletes an API endpoint
   * 
   * @param id - The ID of the API endpoint to delete
   */
  deleteApiEndpoint(id: string): void {
    this.apiService.deleteEndpoint(id);
  }

  // ===== DATABASE METHODS =====

  /**
   * Creates or updates a database connection
   * 
   * Validates required fields and either creates a new database connection
   * or updates an existing one using the database service, then resets the form
   */
  createDatabaseConnection(): void {
    if (!this.newConnection.name || !this.newConnection.type) return;

    const connection: Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'> = {
      name: this.newConnection.name!,
      type: this.newConnection.type!,
      host: this.newConnection.host || 'localhost',
      port: this.newConnection.port || 5432,
      database: this.newConnection.database || '',
      username: this.newConnection.username || '',
      password: this.newConnection.password || '',
      ssl: this.newConnection.ssl || false,
      connectionTimeout: this.newConnection.connectionTimeout || 10000,
      maxConnections: this.newConnection.maxConnections || 10
    };

    if (this.editingConnectionId) {
      // Update existing connection
      // If password is empty, don't update it (keep current password)
      const updateData: Partial<Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'>> = { ...connection };
      if (!this.newConnection.password) {
        updateData.password = undefined;
      }
      
      this.databaseService.updateConnection(this.editingConnectionId, updateData).subscribe({
        next: (updatedConnection) => {
          console.log('Connection updated successfully:', updatedConnection);
          this.cancelDatabaseConnectionForm();
        },
        error: (error) => {
          console.error('Failed to update connection:', error);
          alert(`Failed to update connection: ${error.message || 'Unknown error'}`);
        }
      });
    } else {
      // Create new connection
      this.databaseService.createConnection(connection).subscribe({
        next: (newConnection) => {
          console.log('Connection created successfully:', newConnection);
          this.cancelDatabaseConnectionForm();
        },
        error: (error) => {
          console.error('Failed to create connection:', error);
          alert(`Failed to create connection: ${error.message || 'Unknown error'}`);
        }
      });
    }
  }

  /**
   * Test database connection
   * 
   * Tests the connection by sending the connection ID to the backend
   * The backend retrieves the decrypted password and tests the connection
   */
  testConnection(connection: any): void {
    if (!connection.id) {
      alert('Cannot test connection: Connection ID is missing');
      return;
    }

    // Simply send the connection ID to the backend
    // The backend will retrieve the decrypted password from the database
    this.databaseService.testConnection(connection).subscribe({
      next: (response: any) => {
        console.log("response ", response);
        // The DatabaseService already handles HTTP responses and returns parsed data
        if (response && response?.success) {
          alert('Connection successful!');
          this.databaseService.activateConnection(connection.id).subscribe({
            next: (success) => {
              if (success) {
                console.log('Connection activated successfully');
              } else {
                console.log('Failed to activate connection');
              }
            },
            error: (error) => {
              console.error('Failed to activate connection:', error);
            }
          });
        } else {
          alert('Connection failed: ' + (response?.message || 'Unknown error'));
        }
      },
      error: (error: any) => {
        // Handle HTTP errors
        if (error.status) {
          const errorMessage = this.errorHandler.handleApiError(error);
          alert(this.errorHandler.formatErrorForDisplay(errorMessage));
        } else {
          alert(`Connection test failed: ${error.message || 'Network error'}`);
        }
      }
    });
  }

  /**
   * Sanitize query text by removing forbidden keywords
   * @param text - The query text to sanitize
   * @returns Sanitized query text
   */
  sanitizeQueryText(text: string): string {
    if (!text || typeof text !== 'string') return '';
    
    let sanitizedText = text;
    
    // Remove forbidden keywords (case-insensitive)
    this.forbiddenKeywords.forEach(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      sanitizedText = sanitizedText.replace(regex, '');
    });
    
    // Clean up extra whitespace
    sanitizedText = sanitizedText.replace(/\s+/g, ' ').trim();
    
    return sanitizedText;
  }

  /**
   * Handle query text input changes with real-time sanitization
   * @param event - The input event
   */
  onQueryTextChange(event: any): void {
    const originalText = event.target.value;
    const sanitizedText = this.sanitizeQueryText(originalText);
    
    // Only update if the text was actually changed
    if (originalText !== sanitizedText) {
      this.queryText = sanitizedText;
      // Update the textarea value
      event.target.value = sanitizedText;
      
      // Show a brief notification that forbidden keywords were removed
      this.showQuerySanitizationNotice();
    } else {
      this.queryText = originalText;
    }
  }

  /**
   * Show a brief notice when query text is sanitized
   */
  private showQuerySanitizationNotice(): void {
    this.sanitizationMessage = '⚠️ Forbidden keywords removed for security';
    
    // Clear the message after 3 seconds
    setTimeout(() => {
      this.sanitizationMessage = '';
    }, 3000);
    
    console.log('Query sanitized: Forbidden keywords removed');
  }

  /**
   * Handle edit query text input changes with real-time sanitization
   * @param event - The input event
   */
  onEditQueryTextChange(event: any): void {
    const originalText = event.target.value;
    const sanitizedText = this.sanitizeQueryText(originalText);
    
    // Only update if the text was actually changed
    if (originalText !== sanitizedText) {
      this.editQueryForm.query = sanitizedText;
      // Update the textarea value
      event.target.value = sanitizedText;
      
      // Show a brief notification that forbidden keywords were removed
      this.showEditQuerySanitizationNotice();
    } else {
      this.editQueryForm.query = originalText;
    }
  }

  /**
   * Show a brief notice when edit query text is sanitized
   */
  private showEditQuerySanitizationNotice(): void {
    this.editSanitizationMessage = '⚠️ Forbidden keywords removed for security';
    
    // Clear the message after 3 seconds
    setTimeout(() => {
      this.editSanitizationMessage = '';
    }, 3000);
    
    console.log('Edit query sanitized: Forbidden keywords removed');
  }

  /**
   * Executes a SQL query against the selected database connection
   * 
   * Executes the query text and adds the result to the query history
   */
  executeQuery(): void {
    if (!this.selectedConnection || !this.selectedConnection.id || !this.queryText.trim()) return;

    // Final sanitization before execution
    this.queryText = this.sanitizeQueryText(this.queryText);

    this.isExecutingQuery = true;
    this.databaseService.executeQuery(this.selectedConnection.id, this.queryText).subscribe({
      next: (result) => {
        this.isExecutingQuery = false;
        this.queryResults.unshift(result);
        console.log("result ", result);
        this.databaseService.addToQueryHistory(this.selectedConnection!.id!, this.queryText, result);
      },
      error: (error) => {
        this.isExecutingQuery = false;
        // Handle HTTP errors with status codes
        if (error.status) {
          const errorMessage = this.errorHandler.handleApiError(error);
          alert(this.errorHandler.formatErrorForDisplay(errorMessage));
        } else {
          alert(`Query execution failed: ${error.message || 'Network error'}`);
        }
      }
    });
  }

  /**
   * Retrieves the database schema for a connection
   * 
   * @param connection - The database connection to get schema for
   */
  getDatabaseSchema(connection: DatabaseConnection): void {
    if (!connection.id) {
      alert('Cannot get schema: Connection ID is missing');
      return;
    }

    this.databaseService.getSchema(connection.id).subscribe({
      next: (schema) => {
        console.log('Database schema:', schema);
        // Display schema in UI
      },
      error: (error) => {
        // Handle HTTP errors with status codes
        if (error.status) {
          const errorMessage = this.errorHandler.handleApiError(error);
          alert(this.errorHandler.formatErrorForDisplay(errorMessage));
        } else {
          alert(`Failed to get schema: ${error.message || 'Network error'}`);
        }
      }
    });
  }

  /**
   * Shows the new connection form for creating a new connection
   */
  showNewConnectionForm(): void {
    this.isEditingConnection = false;
    this.editingConnectionId = null;
    this.showConnectionForm = true;
    this.resetNewConnection();
  }

  /**
   * Resets the new connection form to default values
   */
  private resetNewConnection(): void {
    this.newConnection = {};
  }

  /**
   * Edits an existing database connection
   * 
   * @param connection - The database connection to edit
   */
  editDatabaseConnection(connection: DatabaseConnection): void {
    if (!connection.id) {
      alert('Cannot edit connection: Connection ID is missing');
      return;
    }

    this.isEditingConnection = true;
    this.editingConnectionId = connection.id;
    this.newConnection = {
      ...connection,
      password: '' // Clear password for editing
    };
    this.showConnectionForm = true;
  }

  /**
   * Cancels the database connection form and resets to default state
   */
  cancelDatabaseConnectionForm(): void {
    this.showConnectionForm = false;
    this.isEditingConnection = false;
    this.editingConnectionId = null;
    this.resetNewConnection();
  }

  /**
   * Saves the edited database connection
   */
  saveDatabaseConnection(): void {
    if (!this.newConnection.name || !this.newConnection.type) return;

    const connection: Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'> = {
      name: this.newConnection.name!,
      type: this.newConnection.type!,
      host: this.newConnection.host || 'localhost',
      port: this.newConnection.port || 5432,
      database: this.newConnection.database || '',
      username: this.newConnection.username || '',
      password: this.newConnection.password || '',
      ssl: this.newConnection.ssl || false,
      connectionTimeout: this.newConnection.connectionTimeout || 10000,
      maxConnections: this.newConnection.maxConnections || 10
    };

    if (this.editingConnectionId) {
      this.databaseService.updateConnection(this.editingConnectionId, connection).subscribe({
        next: (updatedConnection) => {
          console.log('Connection updated successfully:', updatedConnection);
          this.cancelDatabaseConnectionForm();
        },
        error: (error) => {
          console.error('Failed to update connection:', error);
          alert(`Failed to update connection: ${error.message || 'Unknown error'}`);
        }
      });
    } else {
      this.databaseService.createConnection(connection).subscribe({
        next: (newConnection) => {
          console.log('Connection created successfully:', newConnection);
          this.cancelDatabaseConnectionForm();
        },
        error: (error) => {
          console.error('Failed to create connection:', error);
          alert(`Failed to create connection: ${error.message || 'Unknown error'}`);
        }
      });
    }
  }

  // ===== EXECUTED QUERIES MANAGEMENT =====

  /**
   * Loads stored queries for the currently selected database connection
   * 
   * @param connection - The database connection to load queries for
   */
  loadStoredQueries(connection: DatabaseConnection): void {
    if (!connection.id) {
      alert('Cannot load queries: Connection ID is missing');
      return;
    }
    this.databaseService.getExecutedQueries(connection.id).subscribe({
      next: (queries: any[]) => {
        this.storedQueries = queries;
        this.showStoredQueries = true;
      },
      error: (error: any) => {
        console.error('Failed to load stored queries:', error);
        this.storedQueries = [];
      }
    });
  }

  /* when click on execute stored query, execute the query and show the result */
  storedQueryResult: any = {};
  executeStoredQuery(query: any): void {
    this.databaseService.executeQuery(query.connectionId, query.query).subscribe({
      next: (result) => {
        console.log('result', result);
        this.storedQueryResult = result;
      }
    });
  }

  /**
   * Shows the form to edit a stored query
   * 
   * @param query - The stored query to edit
   */
  editStoredQuery(query: any): void {
    this.selectedStoredQuery = query;
    this.editQueryForm = { ...query };
    this.isEditingQuery = true;
    this.showEditQueryForm = true;
  }

  /**
   * Saves the edited stored query
   */
  saveStoredQuery(): void {
    if (!this.selectedStoredQuery) return;

    // Sanitize the query before saving
    const sanitizedQuery = this.sanitizeQueryText(this.editQueryForm.query);

    const updatedQuery: any = {
      ...this.selectedStoredQuery,
      ...this.editQueryForm,
      query: sanitizedQuery
    };

    this.databaseService.updateExecutedQuery(this.selectedStoredQuery.id, updatedQuery).subscribe({
      next: (success: any) => {
        if (success) {
          console.log('Stored query updated successfully');
          this.showEditQueryForm = false;
          this.isEditingQuery = false;
          this.selectedStoredQuery = null;
          this.loadStoredQueries(this.selectedConnection!); // Reload queries after update
        } else {
          alert('Failed to update stored query');
        }
      },
      error: (error: any) => {
        console.error('Failed to update stored query:', error);
        alert(`Failed to update stored query: ${error.message || 'Unknown error'}`);
      }
    });
  }

  /**
   * Deletes a stored query
   * 
   * @param id - The ID of the stored query to delete
   */
  deleteStoredQuery(id: string): void {
    if (confirm('Are you sure you want to delete this stored query?')) {
      this.databaseService.deleteExecutedQuery(id).subscribe({
        next: (success: boolean) => {
          if (success) {
            console.log('Stored query deleted successfully');
            this.showEditQueryForm = false;
            this.isEditingQuery = false;
            this.selectedStoredQuery = null;
            this.loadStoredQueries(this.selectedConnection!); // Reload queries after deletion
          } else {
            alert('Failed to delete stored query');
          }
        },
        error: (error: any) => {
          console.error('Failed to delete stored query:', error);
          alert(`Failed to delete stored query: ${error.message || 'Unknown error'}`);
        }
      });
    }
  }

  /**
   * Cancels the stored query form and resets to default state
   */
  cancelEditQueryForm(): void {
    this.showEditQueryForm = false;
    this.isEditingQuery = false;
    this.selectedStoredQuery = null;
  }

  /**
   * Handles changes to the tags input field
   * 
   * @param event - The input event
   */
  onTagsInputChange(event: any): void {
    const value = event.target?.value || '';
    this.editQueryForm.tags = value.split(',').map((tag: string) => tag.trim()).filter((tag: string) => tag);
  }

  // ===== API METHODS =====

  /**
   * Creates or updates an API endpoint
   * 
   * Validates required fields, prepares the request body based on type,
   * and either creates a new endpoint or updates an existing one
   */
  createApiEndpoint(): void {
    console.log(this.isEditing ? 'Updating API endpoint:' : 'Creating API endpoint:', this.newEndpoint);
    
    if (!this.newEndpoint.name || !this.newEndpoint.url || !this.newEndpoint.method) {
      console.error('Missing required fields:', {
        name: this.newEndpoint.name,
        url: this.newEndpoint.url,
        method: this.newEndpoint.method
      });
      alert('Please fill in all required fields (Name, URL, and Method)');
      return;
    }

    // Prepare request body based on type
    let requestBody: any = {};
    if (this.methodSupportsBody(this.newEndpoint.method!)) {
      if (this.newEndpoint.bodyType === 'form') {
        // Convert form data params to object
        requestBody = this.formDataParams.reduce((acc, param) => {
          if (param.key && param.value) {
            acc[param.key] = param.value;
          }
          return acc;
        }, {} as any);
      } else if (this.newEndpoint.bodyType === 'json') {
        // Parse JSON body
        try {
          requestBody = this.newEndpoint.body ? JSON.parse(this.newEndpoint.body) : {};
        } catch {
          alert('Invalid JSON format in request body');
          return;
        }
      } else if (this.newEndpoint.bodyType === 'raw') {
        // Use raw text as string
        requestBody = this.newEndpoint.body || '';
      }
    }

    const endpoint: Omit<ApiEndpoint, 'id'> = {
      name: this.newEndpoint.name!,
      url: this.newEndpoint.url!,
      method: this.newEndpoint.method!,
      headers: this.newEndpoint.headers || {},
      params: this.newEndpoint.params || {},
      body: requestBody,
      bodyType: this.newEndpoint.bodyType,
      timeout: this.newEndpoint.timeout || 30000,
      retryCount: this.newEndpoint.retryCount || 3,
      cacheEnabled: this.newEndpoint.cacheEnabled || false,
      cacheDuration: this.newEndpoint.cacheDuration || 300,
      rateLimit: this.newEndpoint.rateLimit || 60,
      authentication: this.newEndpoint.authentication || { type: 'none' },
      dataTransformation: this.newEndpoint.dataTransformation || { type: 'none' }
    };

    console.log('Sending endpoint to service:', endpoint);
    
    if (this.isEditing && this.newEndpoint.id) {
      // Update existing endpoint
      this.apiService.updateEndpoint(this.newEndpoint.id, endpoint);
      console.log('Endpoint updated successfully');
    } else {
      // Create new endpoint
      this.apiService.createEndpoint(endpoint);
      console.log('Endpoint created successfully');
    }
    
    this.resetNewEndpoint();
    this.showEndpointForm = false;
  }

  /**
   * Tests an API endpoint to verify it's working correctly
   * 
   * @param endpoint - The API endpoint to test
   */
  testApiEndpoint(endpoint: ApiEndpoint): void {
    this.apiService.executeRequest(endpoint.id).subscribe({
      next: (response) => {
        if (response.success) {
          alert(`API test successful! Response time: ${response.executionTime}ms`);
        } else {
          alert(`API test failed: ${response.error}`);
        }
      },
      error: (error) => {
        alert(`API test failed: ${error.message}`);
      }
    });
  }

  /**
   * Generates an OAuth 2.0 authorization URL for authentication
   * 
   * @param endpoint - The API endpoint with OAuth 2.0 configuration
   */
  generateOAuthUrl(endpoint: ApiEndpoint): void {
    if (endpoint.authentication?.type !== 'oauth2' || !endpoint.authentication.oauth2Config) {
      alert('This endpoint does not have OAuth 2.0 configuration');
      return;
    }

    const config = endpoint.authentication.oauth2Config;
    const authUrl = new URL(config.authorizationUrl);
    authUrl.searchParams.set('client_id', config.clientId);
    authUrl.searchParams.set('redirect_uri', config.redirectUri);
    authUrl.searchParams.set('scope', config.scope);
    authUrl.searchParams.set('response_type', 'code');

    // Open OAuth URL in new window
    window.open(authUrl.toString(), '_blank', 'width=600,height=700');
  }

  /**
   * Refreshes an OAuth 2.0 access token
   * 
   * @param endpoint - The API endpoint using OAuth 2.0 authentication
   */
  refreshOAuthToken(endpoint: ApiEndpoint): void {
    if (endpoint.authentication?.type !== 'oauth2') {
      alert('This endpoint does not use OAuth 2.0');
      return;
    }

    // This would typically involve calling the token refresh endpoint
    alert('OAuth token refresh functionality would be implemented here');
  }

  /**
   * Shows the new endpoint form for creating endpoints
   */
  showNewEndpointForm(): void {
    this.isEditing = false;
    this.showEndpointForm = true;
    this.resetNewEndpoint();
  }

  /**
   * Edits an existing API endpoint
   * 
   * @param endpoint - The API endpoint to edit
   */
  editEndpoint(endpoint: ApiEndpoint): void {
    this.isEditing = true;
    this.showEndpointForm = true;
    
    // Copy endpoint data to form
    this.newEndpoint = {
      ...endpoint,
      body: this.formatBodyForEdit(endpoint)
    };
    
    // Handle form data params if body type is form
    if (endpoint.bodyType === 'form' && typeof endpoint.body === 'object') {
      this.formDataParams = Object.entries(endpoint.body).map(([key, value]) => ({
        key,
        value: String(value)
      }));
    } else {
      this.formDataParams = [];
    }
  }

  /**
   * Resets the new endpoint form to default values
   */
  private resetNewEndpoint(): void {
    this.newEndpoint = {
      method: 'GET',
      bodyType: 'json',
      headers: {},
      params: {},
      timeout: 30000,
      retryCount: 3,
      cacheEnabled: false,
      cacheDuration: 300,
      rateLimit: 60,
      authentication: { 
        type: 'none',
        apiKey: '',
        apiKeyHeader: 'X-API-Key',
        bearerToken: '',
        username: '',
        password: '',
        oauth2Config: {
          clientId: '',
          clientSecret: '',
          authorizationUrl: '',
          tokenUrl: '',
          redirectUri: '',
          scope: ''
        }
      },
      dataTransformation: { type: 'none' }
    };
    this.formDataParams = [];
  }

  /**
   * Cancels the endpoint form and resets to default state
   */
  cancelEndpointForm(): void {
    this.showEndpointForm = false;
    this.isEditing = false;
    this.resetNewEndpoint();
  }

  /**
   * Checks if an HTTP method supports a request body
   * 
   * @param method - The HTTP method to check
   * @returns True if the method supports a request body
   */
  methodSupportsBody(method: string): boolean {
    return ['POST', 'PUT', 'PATCH'].includes(method?.toUpperCase());
  }

  /**
   * Validates if a string is valid JSON format
   * 
   * @param jsonString - The string to validate as JSON
   * @returns True if the string is valid JSON
   */
  isValidJson(jsonString: string): boolean {
    if (!jsonString || jsonString.trim() === '') return true;
    try {
      JSON.parse(jsonString);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Gets the current form data parameters
   * 
   * @returns Array of form data key-value pairs
   */
  getFormDataParams(): { key: string; value: string }[] {
    return this.formDataParams;
  }

  /**
   * Adds a new form data parameter field
   */
  addFormDataParam(): void {
    this.formDataParams.push({ key: '', value: '' });
  }

  /**
   * Removes a form data parameter at the specified index
   * 
   * @param index - The index of the parameter to remove
   */
  removeFormDataParam(index: number): void {
    this.formDataParams.splice(index, 1);
  }

  /**
   * Formats the request body for editing based on body type
   * 
   * @param endpoint - The API endpoint containing the body to format
   * @returns Formatted body as string or object
   */
  private formatBodyForEdit(endpoint: ApiEndpoint): string | object {
    if (!endpoint.body) return '';
    
    if (endpoint.bodyType === 'json') {
      return typeof endpoint.body === 'string' ? endpoint.body : JSON.stringify(endpoint.body, null, 2);
    } else if (endpoint.bodyType === 'raw') {
      return typeof endpoint.body === 'string' ? endpoint.body : String(endpoint.body);
    } else {
      return endpoint.body; // Return as-is for form data
    }
  }

  // ===== DATA BINDING METHODS =====

  /**
   * Selects a data source for binding to widgets
   * 
   * @param dataSource - The data source to select
   */
  selectDataSource(dataSource: any): void {
    this.selectedDataSource = dataSource;
  }

  /**
   * Creates a data binding between a data source and a widget
   * 
   * @param targetWidgetId - The ID of the widget to bind data to
   */
  createDataBinding(targetWidgetId: string): void {
    if (!this.selectedDataSource) return;

    // Implementation would depend on the specific binding requirements
    console.log('Creating data binding:', {
      source: this.selectedDataSource,
      target: targetWidgetId
    });
  }

  // ===== UTILITY METHODS =====

  /**
   * Gets the appropriate FontAwesome icon for a file type
   * 
   * @param fileName - The name of the file to get icon for
   * @returns FontAwesome icon class name
   */
  getFileTypeIcon(fileName: string): string {
    if (fileName.endsWith('.csv')) return 'fas fa-file-csv';
    if (fileName.endsWith('.json')) return 'fas fa-file-code';
    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) return 'fas fa-file-excel';
    return 'fas fa-file';
  }

  /**
   * Gets the appropriate FontAwesome icon for a database type
   * 
   * @param type - The database type (postgres, mysql, mongodb, etc.)
   * @returns FontAwesome icon class name
   */
  getDatabaseIcon(type: string): string {
    switch (type) {
      case 'postgres': return 'fas fa-database';
      case 'mysql': return 'fas fa-database';
      case 'mongodb': return 'fas fa-leaf';
      case 'mssql': return 'fas fa-database';
      default: return 'fas fa-database';
    }
  }

  /**
   * Gets the Bootstrap color class for an HTTP method
   * 
   * @param method - The HTTP method (GET, POST, PUT, DELETE, PATCH)
   * @returns Bootstrap color class name
   */
  getApiMethodColor(method: string): string {
    switch (method) {
      case 'GET': return 'success';
      case 'POST': return 'primary';
      case 'PUT': return 'warning';
      case 'DELETE': return 'danger';
      case 'PATCH': return 'info';
      default: return 'secondary';
    }
  }

  /**
   * Gets the Bootstrap badge class for authentication type
   * 
   * @param authType - The authentication type
   * @returns Bootstrap badge class name
   */
  getAuthBadgeClass(authType?: string): string {
    switch (authType) {
      case 'none': return 'bg-light text-dark';
      case 'apiKey': return 'bg-info';
      case 'bearer': return 'bg-primary';
      case 'basic': return 'bg-warning';
      case 'oauth2': return 'bg-success';
      default: return 'bg-secondary';
    }
  }

  /**
   * Gets the display name for an authentication type
   * 
   * @param authType - The authentication type
   * @returns Human-readable display name
   */
  getAuthDisplayName(authType?: string): string {
    switch (authType) {
      case 'none': return 'No Auth';
      case 'apiKey': return 'API Key';
      case 'bearer': return 'Bearer Token';
      case 'basic': return 'Basic Auth';
      case 'oauth2': return 'OAuth 2.0';
      default: return 'Unknown';
    }
  }

  /**
   * Gets detailed information about an authentication configuration
   * 
   * @param auth - The authentication configuration object
   * @returns Human-readable authentication details
   */
  getAuthDetails(auth?: any): string {
    if (!auth || auth.type === 'none') return '';
    
    switch (auth.type) {
      case 'apiKey':
        return auth.apiKeyHeader ? `Header: ${auth.apiKeyHeader}` : 'API Key';
      case 'bearer':
        return 'Bearer Token';
      case 'basic':
        return auth.username ? `User: ${auth.username}` : 'Basic Auth';
      case 'oauth2':
        return auth.oauth2Config?.clientId ? `Client: ${auth.oauth2Config.clientId}` : 'OAuth 2.0';
      default:
        return '';
    }
  }

  /**
   * Formats file size in bytes to human-readable format
   * 
   * @param bytes - File size in bytes
   * @returns Formatted file size string (e.g., "1.5 MB")
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Clears all query results from the query history
   */
  clearQueryResults(): void {
    this.queryResults = [];
  }

  /**
   * Clears all file upload history
   */
  clearUploadHistory(): void {
    this.fileUploadService.clearUploadHistory();
  }

  /**
   * Exports database connections configuration to JSON file
   */
  exportConnections(): void {
    const config = this.databaseService.exportConnections();
    const blob = new Blob([config], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'database-connections.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Imports database connections configuration from JSON file
   * 
   * @param event - File input change event containing the JSON file
   */
  importConnections(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const config = e.target.result;
        const success = this.databaseService.importConnections(config);
        if (success) {
          alert('Connections imported successfully!');
          // Refresh the connections list
          this.databaseService.refreshConnections().subscribe();
        } else {
          alert('Failed to import connections!');
        }
      };
      reader.readAsText(file);
    }
  }

  // ===== PROGRESS TRACKING METHODS =====

  /**
   * Gets the appropriate progress bar color based on status
   * 
   * @param status - Current upload status
   * @returns CSS class for progress bar styling
   */
  getProgressBarColor(status: string): string {
    switch (status) {
      case 'uploading': return 'bg-primary';
      case 'processing': return 'bg-warning';
      case 'completed': return 'bg-success';
      case 'error': return 'bg-danger';
      default: return 'bg-primary';
    }
  }

  /**
   * Gets the appropriate progress icon based on status
   * 
   * @param status - Current upload status
   * @returns FontAwesome icon class
   */
  getProgressIcon(status: string): string {
    switch (status) {
      case 'uploading': return 'fa-upload';
      case 'processing': return 'fa-cogs';
      case 'completed': return 'fa-check-circle';
      case 'error': return 'fa-exclamation-triangle';
      default: return 'fa-upload';
    }
  }

  /**
   * Gets the progress status text for display
   * 
   * @param status - Current upload status
   * @returns Human-readable status text
   */
  getProgressStatusText(status: string): string {
    switch (status) {
      case 'uploading': return 'Uploading file...';
      case 'processing': return 'Processing file...';
      case 'completed': return 'Upload completed!';
      case 'error': return 'Upload failed!';
      default: return 'Processing...';
    }
  }

  /**
   * Calculates upload speed in human-readable format
   * 
   * @param bytesPerSecond - Upload speed in bytes per second
   * @returns Formatted speed string (e.g., "1.5 MB/s")
   */
  getUploadSpeed(bytesPerSecond: number): string {
    if (!bytesPerSecond || bytesPerSecond <= 0) return '0 B/s';
    return this.formatFileSize(bytesPerSecond) + '/s';
  }

  /**
   * Gets estimated time remaining in human-readable format
   * 
   * @param seconds - Estimated time in seconds
   * @returns Formatted time string (e.g., "2m 30s")
   */
  getEstimatedTime(seconds: number): string {
    if (!seconds || seconds <= 0) return 'Calculating...';
    
    if (seconds < 60) return `${Math.floor(seconds)}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  }

  /**
   * Cancels the current upload operation
   */
  cancelUpload(): void {
    this.isUploading = false;
    this.showProgress = false;
    this.uploadProgress = null;
    this.fileUploadService.clearProgress();
  }

  // ===== DATA PREVIEW METHODS =====

  /**
   * Opens the data preview modal for a specific upload result
   * 
   * @param result - The upload result to preview
   */
  openDataPreview(result: FileUploadResult): void {
    if (result.success && result.data && result.data.length > 0) {
      this.selectedUploadResult = result;
      this.previewCurrentPage = 1;
      this.showDataPreview = true;
    }
  }

  /**
   * Closes the data preview modal
   */
  closeDataPreview(): void {
    this.showDataPreview = false;
    this.selectedUploadResult = null;
    this.previewCurrentPage = 1;
  }

  /**
   * Gets the paginated data for preview
   * 
   * @returns Array of data rows for current page
   */
  getPreviewData(): any[] {
    if (!this.selectedUploadResult?.data) return [];
    
    const startIndex = (this.previewCurrentPage - 1) * this.previewPageSize;
    const endIndex = startIndex + this.previewPageSize;
    return this.selectedUploadResult.data.slice(startIndex, endIndex);
  }

  /**
   * Calculate totals for numeric columns
   */
  getColumnTotals(): Record<string, any> {
    if (!this.selectedUploadResult?.data || !this.selectedUploadResult?.columns) return {};
    
    const totals: Record<string, any> = {};
    const data = this.selectedUploadResult.data;
    const columns = this.selectedUploadResult.columns;
    
    columns.forEach(column => {
      const values = data.map(row => row[column]);
      const numericValues = values.filter(val => typeof val === 'number' && !isNaN(val));
      
      if (numericValues.length > 0) {
        totals[column] = {
          sum: numericValues.reduce((sum, val) => sum + val, 0),
          average: numericValues.reduce((sum, val) => sum + val, 0) / numericValues.length,
          min: numericValues.length > 0 ? Math.min(...numericValues) : 0,
          max: numericValues.length > 0 ? Math.max(...numericValues) : 0,
          count: numericValues.length
        };
      } else {
        // For non-numeric columns, count non-null values
        const nonNullValues = values.filter(val => val !== null && val !== undefined && val !== '');
        totals[column] = {
          count: nonNullValues.length,
          unique: new Set(nonNullValues).size
        };
      }
    });
    
    return totals;
  }

  /**
   * Format total value for display
   */
  formatTotalValue(column: string, type: string): string {
    const totals = this.getColumnTotals();
    const columnTotals = totals[column];
    
    if (!columnTotals) return '-';
    
    switch (type) {
      case 'sum':
        return typeof columnTotals.sum === 'number' ? this.formatNumber(columnTotals.sum) : '-';
      case 'average':
        return typeof columnTotals.average === 'number' ? this.formatNumber(columnTotals.average) : '-';
      case 'min':
        return typeof columnTotals.min === 'number' ? this.formatNumber(columnTotals.min) : '-';
      case 'max':
        return typeof columnTotals.max === 'number' ? this.formatNumber(columnTotals.max) : '-';
      case 'count':
        return columnTotals.count?.toString() || '-';
      case 'unique':
        return columnTotals.unique?.toString() || '-';
      default:
        return '-';
    }
  }

  /**
   * Format number with appropriate precision
   */
  private formatNumber(value: number): string {
    if (Number.isInteger(value)) {
      return value.toString();
    }
    return value.toFixed(2);
  }

  /**
   * Gets the total number of pages for preview
   * 
   * @returns Total number of pages
   */
  getTotalPreviewPages(): number {
    if (!this.selectedUploadResult?.data) return 0;
    return Math.ceil(this.selectedUploadResult.data.length / this.previewPageSize);
  }

  /**
   * Changes the preview page
   * 
   * @param page - The page number to navigate to
   */
  changePreviewPage(page: number): void {
    const totalPages = this.getTotalPreviewPages();
    if (page >= 1 && page <= totalPages) {
      this.previewCurrentPage = page;
    }
  }

  /**
   * Gets the page range for pagination display
   * 
   * @returns Array of page numbers to show
   */
  getPageRange(): number[] {
    const totalPages = this.getTotalPreviewPages();
    const currentPage = this.previewCurrentPage;
    const pages: number[] = [];
    
    // Show up to 5 pages around current page
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  /**
   * Formats a cell value for display in the preview table
   * 
   * @param value - The cell value to format
   * @returns Formatted string representation
   */
  formatCellValue(value: any): string {
    if (value === null || value === undefined) return '-';
    if (value === '') return '(empty)';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (value instanceof Date) return value.toLocaleDateString();
    if (typeof value === 'number') return value.toLocaleString();
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  /**
   * Gets the CSS class for a cell value based on its type
   * 
   * @param value - The cell value
   * @returns CSS class for styling
   */
  getCellValueClass(value: any): string {
    if (value === null || value === undefined) return 'text-muted';
    if (value === '') return 'text-muted fst-italic';
    if (typeof value === 'number') return 'text-primary fw-bold';
    if (typeof value === 'boolean') return 'text-success';
    if (value instanceof Date) return 'text-info';
    return '';
  }

  /**
   * Exports the preview data to Excel
   */
  exportPreviewToExcel(): void {
    if (this.selectedUploadResult?.data && this.selectedUploadResult?.columns) {
      const filename = this.selectedUploadResult.fileName.replace(/\.[^/.]+$/, '_preview.xlsx');
      this.fileUploadService.exportToExcel(
        this.selectedUploadResult.data,
        this.selectedUploadResult.columns,
        filename
      );
    }
  }

  /**
   * Exports the preview data to CSV
   */
  exportPreviewToCSV(): void {
    if (this.selectedUploadResult?.data && this.selectedUploadResult?.columns) {
      const filename = this.selectedUploadResult.fileName.replace(/\.[^/.]+$/, '_preview.csv');
      this.fileUploadService.exportToCSV(
        this.selectedUploadResult.data,
        this.selectedUploadResult.columns,
        filename
      );
    }
  }

  /**
   * Selects a database connection and loads its stored queries
   * 
   * @param connection - The database connection to select
   */
  selectDatabaseConnection(connection: DatabaseConnection): void {
    this.selectedConnection = connection;
    this.queryText = ''; // Clear any existing query text
    this.loadStoredQueries(connection);
  }
}
