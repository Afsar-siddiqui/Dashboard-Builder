import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, catchError, timeout } from 'rxjs/operators';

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
  rowCount?: number;
  executionTime?: number;
  error?: string;
  query: string;
  timestamp: Date;
}

export interface QueryHistory {
  id: string;
  query: string;
  result: QueryResult;
  connectionId: string;
  timestamp: Date;
}

export interface DatabaseSchema {
  tables: TableInfo[];
  views: ViewInfo[];
  procedures: ProcedureInfo[];
}

export interface TableInfo {
  name: string;
  columns: ColumnInfo[];
  rowCount: number;
  size: string;
}

export interface ViewInfo {
  name: string;
  definition: string;
}

export interface ProcedureInfo {
  name: string;
  parameters: ParameterInfo[];
  definition: string;
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue?: any;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
}

export interface ParameterInfo {
  name: string;
  type: string;
  direction: 'in' | 'out' | 'inout';
  defaultValue?: any;
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private connectionsSubject = new BehaviorSubject<DatabaseConnection[]>([]);
  private queryHistorySubject = new BehaviorSubject<QueryHistory[]>([]);
  private activeConnectionsSubject = new BehaviorSubject<Map<string, boolean>>(new Map());

  public connections$ = this.connectionsSubject.asObservable();
  public queryHistory$ = this.queryHistorySubject.asObservable();
  public activeConnections$ = this.activeConnectionsSubject.asObservable();

  private readonly storageKey = 'dashboard_database_connections_v1';
  private readonly historyKey = 'dashboard_query_history_v1';
  private readonly apiBaseUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {
    this.loadConnections();
    this.loadQueryHistory();
  }

  /**
   * Test database connection
   */
  testConnection(connection: Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'>): Observable<any> {
    const payload = {
      kind: connection.type,
      host: connection.host,
      port: connection.port,
      user: connection.username,
      password: connection.password,
      database: connection.database,
      ssl: connection.ssl
    };
    //http://localhost:3000/api/datasource/test-db
    return this.http.post<{ ok: boolean; message: string }>(this.apiBaseUrl+'/datasource/test', payload, { 
      observe: 'response' 
    }).pipe(
      timeout(10000),
      map(response => response),
      catchError(error => {
        // Return error with status code information
        return throwError(() => error);
      })
    );
  }

  /**
   * Execute SQL query
   */
  executeQuery(connectionId: string, query: string): Observable<QueryResult> {
    const connection = this.getConnection(connectionId);
    if (!connection) {
      return throwError(() => new Error('Connection not found'));
    }

    const startTime = Date.now();
    const payload = {
      connectionId,
      query,
      connection: {
        kind: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.username,
        password: connection.password,
        database: connection.database,
        ssl: connection.ssl
      }
    };

    return this.http.post<QueryResult>('http://localhost:3000/api/database/execute-query', payload).pipe(
      timeout(30000),
      map(result => ({
        ...result,
        executionTime: Date.now() - startTime,
        timestamp: new Date()
      })),
      catchError(error => {
        const errorResult: QueryResult = {
          success: false,
          error: error.message || 'Query execution failed',
          query,
          timestamp: new Date(),
          executionTime: Date.now() - startTime
        };
        return of(errorResult);
      })
    );
  }

  /**
   * Get database schema
   */
  getSchema(connectionId: string): Observable<DatabaseSchema> {
    const connection = this.getConnection(connectionId);
    if (!connection) {
      return throwError(() => new Error('Connection not found'));
    }

    const payload = {
      connectionId,
      connection: {
        kind: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.username,
        password: connection.password,
        database: connection.database,
        ssl: connection.ssl
      }
    };

    return this.http.get<DatabaseSchema>(`http://localhost:3000/api/database/schema/${connectionId}`).pipe(
      timeout(15000),
      catchError(() => of(this.getMockSchema()))
    );
  }

  /**
   * Create new database connection
   */
  createConnection(connection: Omit<DatabaseConnection, 'id' | 'active' | 'lastConnected' | 'lastQuery'>): Observable<DatabaseConnection> {
    return this.http.post<{ success: boolean; data: DatabaseConnection; message: string }>(
      `${this.apiBaseUrl}/database-connections/`, 
      connection
    ).pipe(
      map(response => {
        if (response.success) {
          const newConnection = response.data;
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
   * Update database connection
   */
  updateConnection(id: string, updates: Partial<DatabaseConnection>): Observable<DatabaseConnection> {
    return this.http.put<{ success: boolean; data: DatabaseConnection; message: string }>(
      `${this.apiBaseUrl}/database-connections/${id}`, 
      updates
    ).pipe(
      map(response => {
        if (response.success) {
          const updatedConnection = response.data;
          const connections = this.connectionsSubject.value.map(c => 
            c.id === id ? updatedConnection : c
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
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.apiBaseUrl}/database-connections/${id}`
    ).pipe(
      map(response => {
        if (response.success) {
          const connections = this.connectionsSubject.value.filter(c => c.id !== id);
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
   * Get connection by ID
   */
  getConnection(id: string): DatabaseConnection | undefined {
    return this.connectionsSubject.value.find(c => c.id === id);
  }

  /**
   * Get all connections
   */
  getConnections(): DatabaseConnection[] {
    return this.connectionsSubject.value;
  }

  /**
   * Load connections from backend
   */
  loadConnections(): void {
    this.http.get<{ success: boolean; data: DatabaseConnection[]; message: string }>(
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
   * Activate connection
   */
  activateConnection(id: string): Observable<boolean> {
    return this.http.post<{ success: boolean; data: DatabaseConnection; message: string }>(
      `${this.apiBaseUrl}/database-connections/${id}/activate`, 
      {}
    ).pipe(
      map(response => {
        if (response.success) {
          const connections = this.connectionsSubject.value.map(c => ({
            ...c,
            active: c.id === id
          }));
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
   * Deactivate connection
   */
  deactivateConnection(id: string): Observable<boolean> {
    return this.http.post<{ success: boolean; data: DatabaseConnection; message: string }>(
      `${this.apiBaseUrl}/database-connections/${id}/deactivate`, 
      {}
    ).pipe(
      map(response => {
        if (response.success) {
          const connections = this.connectionsSubject.value.map(c => 
            c.id === id ? { ...c, active: false } : c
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
   * Add query to history
   */
  addToQueryHistory(connectionId: string, query: string, result: QueryResult): void {
    const historyItem: QueryHistory = {
      id: crypto.randomUUID(),
      connectionId,
      query,
      result,
      timestamp: new Date()
    };

    const history = [historyItem, ...this.queryHistorySubject.value].slice(0, 100); // Keep last 100 queries
    this.queryHistorySubject.next(history);
    this.saveQueryHistory();
  }

  /**
   * Get query history
   */
  getQueryHistory(): QueryHistory[] {
    return this.queryHistorySubject.value;
  }

  /**
   * Clear query history
   */
  clearQueryHistory(): void {
    this.queryHistorySubject.next([]);
    this.saveQueryHistory();
  }

  /**
   * Get query history for specific connection
   */
  getQueryHistoryForConnection(connectionId: string): QueryHistory[] {
    return this.queryHistorySubject.value.filter(h => h.connectionId === connectionId);
  }

  /**
   * Export connection configuration
   */
  exportConnections(): string {
    return JSON.stringify(this.connectionsSubject.value, null, 2);
  }

  /**
   * Import connection configuration
   */
  importConnections(config: string): boolean {
    try {
      const connections = JSON.parse(config);
      if (Array.isArray(connections)) {
        this.connectionsSubject.next(connections);
        this.saveConnections();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Get mock schema for development/testing
   */
  private getMockSchema(): DatabaseSchema {
    return {
      tables: [
        {
          name: 'users',
          columns: [
            { name: 'id', type: 'integer', nullable: false, isPrimaryKey: true, isForeignKey: false },
            { name: 'name', type: 'varchar(255)', nullable: false, isPrimaryKey: false, isForeignKey: false },
            { name: 'email', type: 'varchar(255)', nullable: false, isPrimaryKey: false, isForeignKey: false },
            { name: 'created_at', type: 'timestamp', nullable: false, isPrimaryKey: false, isForeignKey: false }
          ],
          rowCount: 1250,
          size: '2.5 MB'
        },
        {
          name: 'orders',
          columns: [
            { name: 'id', type: 'integer', nullable: false, isPrimaryKey: true, isForeignKey: false },
            { name: 'user_id', type: 'integer', nullable: false, isPrimaryKey: false, isForeignKey: true },
            { name: 'amount', type: 'decimal(10,2)', nullable: false, isPrimaryKey: false, isForeignKey: false },
            { name: 'status', type: 'varchar(50)', nullable: false, isPrimaryKey: false, isForeignKey: false }
          ],
          rowCount: 5670,
          size: '8.1 MB'
        }
      ],
      views: [
        {
          name: 'user_summary',
          definition: 'SELECT u.id, u.name, COUNT(o.id) as order_count, SUM(o.amount) as total_amount FROM users u LEFT JOIN orders o ON u.id = o.user_id GROUP BY u.id, u.name'
        }
      ],
      procedures: [
        {
          name: 'get_user_orders',
          parameters: [
            { name: 'user_id', type: 'integer', direction: 'in' }
          ],
          definition: 'SELECT * FROM orders WHERE user_id = user_id'
        }
      ]
    };
  }

  /**
   * Save connections to localStorage (kept for backward compatibility)
   */
  private saveConnections(): void {
    // This method is kept for backward compatibility but no longer used
    // Connections are now stored in the backend database
    console.log('Connections are now stored in backend database');
  }

  /**
   * Load connections from localStorage (kept for backward compatibility)
   */
  private loadConnectionsFromStorage(): void {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        const connections = JSON.parse(saved);
        this.connectionsSubject.next(connections);
      }
    } catch (error) {
      console.error('Failed to load connections from localStorage:', error);
      this.connectionsSubject.next([]);
    }
  }

  /**
   * Save query history to localStorage
   */
  private saveQueryHistory(): void {
    try {
      localStorage.setItem(this.historyKey, JSON.stringify(this.queryHistorySubject.value));
    } catch (error) {
      console.error('Failed to save query history:', error);
    }
  }

  /**
   * Load query history from localStorage
   */
  private loadQueryHistory(): void {
    try {
      const saved = localStorage.getItem(this.historyKey);
      if (saved) {
        const history = JSON.parse(saved);
        this.queryHistorySubject.next(history);
      }
    } catch (error) {
      console.error('Failed to load query history:', error);
      this.queryHistorySubject.next([]);
    }
  }
}
