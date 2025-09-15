import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, catchError, timeout, tap } from 'rxjs/operators';
import { ConfigService } from './config.service';

export interface DatabaseConnection {
  id?: string;
  name: string;
  type: 'postgres' | 'mysql' | 'mongodb' | 'mssql';
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
  connectionTimeout: number;
  maxConnections: number;
  active: boolean;
  lastConnected?: Date;
  lastQuery?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  description?: string;
  tags?: string[];
  encrypted?: boolean;
}

export interface QueryResult {
  success: boolean;
  data?: any[];
  columns?: string[];
  error?: string;
  executionTime?: number;
  timestamp: Date;
  rowCount?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
  timestamp: string;
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  connectionTime?: number;
  details?: any;
}

export interface StoredQuery {
  id: string;
  name: string;
  description?: string;
  query: string;
  connectionId: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  isActive: boolean;
  tags?: string[];
  category?: string;
  lastExecuted?: Date;
  executionCount?: number;
  averageExecutionTime?: number;
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private apiBaseUrl = '';
  private connectionsSubject = new BehaviorSubject<DatabaseConnection[]>([]);
  private queryHistorySubject = new BehaviorSubject<QueryResult[]>([]);

  // Observable streams
  public readonly connections$ = this.connectionsSubject.asObservable();
  public readonly queryHistory$ = this.queryHistorySubject.asObservable();

  constructor(private http: HttpClient, private configService: ConfigService) {
    this.apiBaseUrl = this.configService.apiUrl;
    this.loadConnections();
    this.loadQueryHistory();
  }

  /**
   * Load connections from backend
   */
  loadConnections(): void {
    this.http.get<ApiResponse<DatabaseConnection[]>>(
      `${this.apiBaseUrl}/database-connections/`
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.connectionsSubject.next(response.data || []);
        } else {
          console.error('Failed to load connections:', response.message);
          this.connectionsSubject.next([]);
        }
      },
      error: (error) => {
        console.error('Error loading connections:', error);
        this.connectionsSubject.next([]);
      }
    });
  }

  /**
   * Load query history from localStorage (for now)
   */
  private loadQueryHistory(): void {
    try {
      const history = localStorage.getItem('queryHistory');
      if (history) {
        this.queryHistorySubject.next(JSON.parse(history));
      }
    } catch (error) {
      console.error('Error loading query history:', error);
    }
  }

  /**
   * Save query history to localStorage
   */
  private saveQueryHistory(): void {
    try {
      localStorage.setItem('queryHistory', JSON.stringify(this.queryHistorySubject.value));
    } catch (error) {
      console.error('Error saving query history:', error);
    }
  }

  /**
   * Get all connections as Observable
   */
  getConnections(): Observable<DatabaseConnection[]> {
    return this.connections$;
  }

  /**
   * Get all connections as array (for backward compatibility)
   */
  getConnectionsArray(): DatabaseConnection[] {
    return this.connectionsSubject.value;
  }

  /**
   * Get connection by ID
   */
  getConnectionById(id: string): Observable<DatabaseConnection | null> {
    return this.http.get<ApiResponse<DatabaseConnection>>(
      `${this.apiBaseUrl}/database-connections/${id}`
    ).pipe(
      map(response => response.success ? response.data : null),
      catchError(error => {
        console.error('Error getting connection by ID:', error);
        return of(null);
      })
    );
  }

  /**
   * Create new database connection
   */
  createConnection(connection: Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'>): Observable<DatabaseConnection> {
    return this.http.post<ApiResponse<DatabaseConnection>>(
      `${this.apiBaseUrl}/database-connections/`, 
      connection
    ).pipe(
      map(response => {
        if (response.success) {
          const newConnection = response.data;
          // Update local state
          const connections = [...this.connectionsSubject.value, newConnection];
          this.connectionsSubject.next(connections);
          return newConnection;
        } else {
          throw new Error(response.message || 'Failed to create connection');
        }
      }),
      catchError(error => {
        console.error('Error creating connection:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Update existing database connection
   */
  updateConnection(id: string, updates: Partial<Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'>>): Observable<DatabaseConnection> {
    return this.http.put<ApiResponse<DatabaseConnection>>(
      `${this.apiBaseUrl}/database-connections/${id}`, 
      updates
    ).pipe(
      map(response => {
        if (response.success) {
          const updatedConnection = response.data;
          // Update local state
          const connections = this.connectionsSubject.value.map(conn => 
            conn.id === id ? updatedConnection : conn
          );
          this.connectionsSubject.next(connections);
          return updatedConnection;
        } else {
          throw new Error(response.message || 'Failed to update connection');
        }
      }),
      catchError(error => {
        console.error('Error updating connection:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Delete database connection
   */
  deleteConnection(id: string): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(
      `${this.apiBaseUrl}/database-connections/${id}`
    ).pipe(
      map(response => {
        if (response.success) {
          // Remove from local state
          const connections = this.connectionsSubject.value.filter(conn => conn.id !== id);
          this.connectionsSubject.next(connections);
          return true;
        } else {
          throw new Error(response.message || 'Failed to delete connection');
        }
      }),
      catchError(error => {
        console.error('Error deleting connection:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Test database connection
   */
  testConnection(connection: Omit<DatabaseConnection, 'active' | 'lastConnected' | 'lastQuery'> | string): Observable<ConnectionTestResult> {
    // If connection is a string (ID), send just the ID
    // If connection is an object, send the full connection details (for backward compatibility)
    let payload: any;
    
    if (typeof connection === 'string') {
      payload = { connectionId: connection };
    } else {
      // For backward compatibility, map the connection object to the expected format
      payload = {
        connectionId: connection?.id,
        kind: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.username,
        password: connection.password,
        database: connection.database,
        ssl: connection.ssl || false
      };
    }

    return this.http.post<ApiResponse<ConnectionTestResult>>(
      `${this.apiBaseUrl}/database-connections/test`,
      payload
    ).pipe(
      map(response => {
        return response;
      }),
      catchError(error => {
        console.error('Error testing connection:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Activate database connection
   */
  activateConnection(id: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(
      `${this.apiBaseUrl}/database-connections/${id}/activate`,
      {}
    ).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const connections = this.connectionsSubject.value.map(conn => 
            conn.id === id ? { ...conn, active: true } : conn
          );
          this.connectionsSubject.next(connections);
          return true;
        } else {
          throw new Error(response.message || 'Failed to activate connection');
        }
      }),
      catchError(error => {
        console.error('Error activating connection:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Deactivate database connection
   */
  deactivateConnection(id: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(
      `${this.apiBaseUrl}/database-connections/${id}/deactivate`,
      {}
    ).pipe(
      map(response => {
        if (response.success) {
          // Update local state
          const connections = this.connectionsSubject.value.map(conn => 
            conn.id === id ? { ...conn, active: false } : conn
          );
          this.connectionsSubject.next(connections);
          return true;
        } else {
          throw new Error(response.message || 'Failed to deactivate connection');
        }
      }),
      catchError(error => {
        console.error('Error deactivating connection:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Execute SQL query
   */
  executeQuery(connectionId: string, query: string): Observable<any> {
    return this.http.post<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/execute-query`,
      { connectionId, query }
    ).pipe(
      map(response => {
        if (response.success) {
          const result = response.data;
          // Add to query history
          this.addToQueryHistory(connectionId, query, result);
          return response;
        } else {
          throw new Error(response.message || 'Query execution failed');
        }
      }),
      catchError(error => {
        console.error('Error executing query:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Execute query by id
   */
  executeQueryById(queryId: string): Observable<any> {
    return this.http.get<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/executed-queries-by-id/${queryId}`,
    ).pipe(
      map(response => {
        if (response.success) {
          // Add to query history
          return response.data;
        } else {
          throw new Error(response.message || 'Query execution failed');
        }
      }),
      catchError(error => {
        console.error('Error executing query:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get executed queries for a specific connection
   */
  getExecutedQueries(connectionId?: string): Observable<any[]> {
    const url = connectionId 
      ? `${this.apiBaseUrl}/datasource/connections/${connectionId}/queries`
      : `${this.apiBaseUrl}/datasource/executed-queries`;
    
    return this.http.get<ApiResponse<any[]>>(url).pipe(
      map(response => response.data || []),
      catchError(error => {
        console.error('Error getting executed queries:', error);
        return of([]);
      })
    );
  }

  /**
   * Get executed query by ID
   */
  getExecutedQueryById(queryId: string): Observable<any> {
    return this.http.get<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/executed-queries/${queryId}`
    ).pipe(
      map(response => response.data),
      catchError(error => {
        console.error('Error getting executed query:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Update executed query metadata
   */
  updateExecutedQuery(queryId: string, updates: any): Observable<any> {
    return this.http.put<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/executed-queries/${queryId}`,
      updates
    ).pipe(
      map(response => response.data),
      catchError(error => {
        console.error('Error updating executed query:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Delete executed query
   */
  deleteExecutedQuery(queryId: string): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(
      `${this.apiBaseUrl}/datasource/executed-queries/${queryId}`
    ).pipe(
      map(response => response.success),
      catchError(error => {
        console.error('Error deleting executed query:', error);
        return of(false);
      })
    );
  }

  /**
   * Toggle favorite status of executed query
   */
  toggleQueryFavorite(queryId: string): Observable<any> {
    return this.http.post<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/executed-queries/${queryId}/favorite`,
      {}
    ).pipe(
      map(response => response.data),
      catchError(error => {
        console.error('Error toggling query favorite:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Add tags to executed query
   */
  addQueryTags(queryId: string, tags: string[]): Observable<any> {
    return this.http.post<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/executed-queries/${queryId}/tags`,
      { tags }
    ).pipe(
      map(response => response.data),
      catchError(error => {
        console.error('Error adding query tags:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Remove tags from executed query
   */
  removeQueryTags(queryId: string, tags: string[]): Observable<any> {
    return this.http.delete<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/executed-queries/${queryId}/tags`,
      { body: { tags } }
    ).pipe(
      map(response => response.data),
      catchError(error => {
        console.error('Error removing query tags:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get database schema
   */
  getSchema(connectionId: string): Observable<any> {
    return this.http.get<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/schema/${connectionId}`
    ).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message || 'Failed to get schema');
        }
      }),
      catchError(error => {
        console.error('Error getting schema:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get available tables from database
   */
  getTables(connectionId: string): Observable<any> {
    return this.http.post<ApiResponse<any>>(
      `${this.apiBaseUrl}/datasource/tables`,
      { connectionId }
    ).pipe(
      map(response => {
        if (response.success) {
          return response.data;
        } else {
          throw new Error(response.message || 'Failed to get tables');
        }
      }),
      catchError(error => {
        console.error('Error getting tables:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Add query to history
   */
  addToQueryHistory(connectionId: string, query: string, result: QueryResult): void {
    const history = this.queryHistorySubject.value;
    const newEntry: QueryResult = {
      ...result,
      timestamp: new Date()
    };
    history.unshift(newEntry);
    
    // Keep only last 50 queries
    if (history.length > 50) {
      history.splice(50);
    }
    
    this.queryHistorySubject.next(history);
    this.saveQueryHistory();
  }

  /**
   * Get query history
   */
  getQueryHistory(): Observable<QueryResult[]> {
    return this.queryHistory$;
  }

  /**
   * Clear query history
   */
  clearQueryHistory(): void {
    this.queryHistorySubject.next([]);
    this.saveQueryHistory();
  }

  /**
   * Export connections to JSON
   */
  exportConnections(): string {
    const connections = this.connectionsSubject.value.map(conn => ({
      ...conn,
      password: '***REDACTED***' // Don't export passwords
    }));
    return JSON.stringify(connections, null, 2);
  }

  /**
   * Import connections from JSON
   */
  importConnections(jsonData: string): boolean {
    try {
      const connections = JSON.parse(jsonData);
      if (Array.isArray(connections)) {
        // Validate and add connections
        connections.forEach(conn => {
          if (conn.name && conn.type) {
            this.createConnection(conn).subscribe({
              next: (created) => console.log('Imported connection:', created.name),
              error: (error) => console.error('Failed to import connection:', error)
            });
          }
        });
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error importing connections:', error);
      return false;
    }
  }

  /**
   * Get connection statistics
   */
  getConnectionStatistics(): Observable<any> {
    return this.http.get<ApiResponse<any>>(
      `${this.apiBaseUrl}/database-connections/statistics`
    ).pipe(
      map(response => response.success ? response.data : null),
      catchError(error => {
        console.error('Error getting statistics:', error);
        return of(null);
      })
    );
  }

  /**
   * Search connections
   */
  searchConnections(searchTerm: string): Observable<DatabaseConnection[]> {
    return this.http.get<ApiResponse<DatabaseConnection[]>>(
      `${this.apiBaseUrl}/database-connections/search?q=${encodeURIComponent(searchTerm)}`
    ).pipe(
      map(response => response.success ? response.data : []),
      catchError(error => {
        console.error('Error searching connections:', error);
        return of([]);
      })
    );
  }

  /**
   * Refresh connections from backend
   */
  refreshConnections(): Observable<DatabaseConnection[]> {
    return this.http.get<ApiResponse<DatabaseConnection[]>>(
      `${this.apiBaseUrl}/database-connections/`
    ).pipe(
      map(response => {
        if (response.success) {
          this.connectionsSubject.next(response.data || []);
          return response.data || [];
        } else {
          throw new Error(response.message || 'Failed to refresh connections');
        }
      }),
      catchError(error => {
        console.error('Error refreshing connections:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get active connections count
   */
  getActiveConnectionsCount(): Observable<number> {
    return this.connections$.pipe(
      map(connections => connections.filter(conn => conn.active).length)
    );
  }

  /**
   * Get connections by type
   */
  getConnectionsByType(type: DatabaseConnection['type']): Observable<DatabaseConnection[]> {
    return this.connections$.pipe(
      map(connections => connections.filter(conn => conn.type === type))
    );
  }

  // Note: Stored queries are managed through the existing getExecutedQueries, 
  // updateExecutedQuery, and deleteExecutedQuery methods
  // These methods are already implemented and working in your data management component
}
