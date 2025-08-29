import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject, interval, timer, Subscription } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { ApiService, ApiEndpoint } from './api.service';
import { takeUntil, switchMap, catchError, retry } from 'rxjs/operators';

export interface RealTimeConnection {
  id: string;
  endpointId: string;
  type: 'websocket' | 'sse' | 'polling';
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  lastUpdate: Date;
  data: any;
  error?: string;
  config: RealTimeConfig;
}

export interface RealTimeConfig {
  pollingInterval?: number; // milliseconds
  retryAttempts?: number;
  retryDelay?: number;
  timeout?: number;
  autoReconnect?: boolean;
  maxReconnectAttempts?: number;
}

export interface DataUpdate {
  connectionId: string;
  timestamp: Date;
  data: any;
  source: string;
}

@Injectable({
  providedIn: 'root'
})
export class RealTimeDataService implements OnDestroy {
  private connections = new Map<string, RealTimeConnection>();
  private connectionsSubject = new BehaviorSubject<RealTimeConnection[]>([]);
  private dataUpdatesSubject = new Subject<DataUpdate>();
  private destroy$ = new Subject<void>();

  // WebSocket connections
  private websockets = new Map<string, WebSocket>();
  
  // EventSource connections (SSE)
  private eventSources = new Map<string, EventSource>();
  
  // Polling subscriptions
  private pollingSubscriptions = new Map<string, Subscription>();

  // Observable streams
  public connections$ = this.connectionsSubject.asObservable();
  public dataUpdates$ = this.dataUpdatesSubject.asObservable();

  constructor(
    private http: HttpClient,
    private apiService: ApiService
  ) {
    this.initializeService();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.disconnectAll();
  }

  /**
   * Initialize the service and restore existing connections
   */
  private initializeService(): void {
    // Restore connections from localStorage if available
    this.restoreConnections();
    
    // Subscribe to API endpoint changes
    this.apiService.endpoints$.subscribe(endpoints => {
      this.handleEndpointChanges(endpoints);
    });
  }

  /**
   * Create a new real-time connection
   */
  createConnection(endpointId: string, type: 'websocket' | 'sse' | 'polling', config: RealTimeConfig = {}): string {
    const connectionId = `rt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const connection: RealTimeConnection = {
      id: connectionId,
      endpointId,
      type,
      status: 'connecting',
      lastUpdate: new Date(),
      data: null,
      config: {
        pollingInterval: 5000,
        retryAttempts: 3,
        retryDelay: 1000,
        timeout: 30000,
        autoReconnect: true,
        maxReconnectAttempts: 5,
        ...config
      }
    };

    this.connections.set(connectionId, connection);
    this.updateConnectionsSubject();

    // Connect based on type
    switch (type) {
      case 'websocket':
        this.connectWebSocket(connection);
        break;
      case 'sse':
        this.connectSSE(connection);
        break;
      case 'polling':
        this.startPolling(connection);
        break;
    }

    return connectionId;
  }

  /**
   * Connect to WebSocket endpoint
   */
  private connectWebSocket(connection: RealTimeConnection): void {
    const endpoint = this.apiService.getEndpoint(connection.endpointId);
    if (!endpoint) {
      this.updateConnectionStatus(connection.id, 'error', 'Endpoint not found');
      return;
    }

    try {
      // Convert HTTP URL to WebSocket URL
      const wsUrl = this.convertToWebSocketUrl(endpoint.url);
      const ws = new WebSocket(wsUrl);

      // Add authentication headers if needed
      if (endpoint.authentication?.type !== 'none') {
        this.addWebSocketAuth(ws, endpoint);
      }

      ws.onopen = () => {
        this.updateConnectionStatus(connection.id, 'connected');
        console.log(`WebSocket connected: ${connection.id}`);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleDataUpdate(connection.id, data, 'websocket');
        } catch (error) {
          this.handleDataUpdate(connection.id, event.data, 'websocket');
        }
      };

      ws.onerror = (error) => {
        this.updateConnectionStatus(connection.id, 'error', 'WebSocket error');
        console.error('WebSocket error:', error);
      };

      ws.onclose = () => {
        this.updateConnectionStatus(connection.id, 'disconnected');
        console.log(`WebSocket disconnected: ${connection.id}`);
        
        // Auto-reconnect if enabled
        if (connection.config.autoReconnect) {
          this.scheduleReconnect(connection);
        }
      };

      this.websockets.set(connection.id, ws);
    } catch (error) {
      this.updateConnectionStatus(connection.id, 'error', `Failed to create WebSocket: ${error}`);
    }
  }

  /**
   * Connect to Server-Sent Events endpoint
   */
  private connectSSE(connection: RealTimeConnection): void {
    const endpoint = this.apiService.getEndpoint(connection.endpointId);
    if (!endpoint) {
      this.updateConnectionStatus(connection.id, 'error', 'Endpoint not found');
      return;
    }

    try {
      const eventSource = new EventSource(endpoint.url);
      
      eventSource.onopen = () => {
        this.updateConnectionStatus(connection.id, 'connected');
        console.log(`SSE connected: ${connection.id}`);
      };

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleDataUpdate(connection.id, data, 'sse');
        } catch (error) {
          this.handleDataUpdate(connection.id, event.data, 'sse');
        }
      };

      eventSource.onerror = (error) => {
        this.updateConnectionStatus(connection.id, 'error', 'SSE error');
        console.error('SSE error:', error);
      };

      this.eventSources.set(connection.id, eventSource);
    } catch (error) {
      this.updateConnectionStatus(connection.id, 'error', `Failed to create SSE: ${error}`);
    }
  }

  /**
   * Start polling for data
   */
  private startPolling(connection: RealTimeConnection): void {
    const endpoint = this.apiService.getEndpoint(connection.endpointId);
    if (!endpoint) {
      this.updateConnectionStatus(connection.id, 'error', 'Endpoint not found');
      return;
    }

    const subscription = interval(connection.config.pollingInterval!)
      .pipe(
        takeUntil(this.destroy$),
        switchMap(() => this.executeApiRequest(endpoint)),
        retry(connection.config.retryAttempts!),
        catchError(error => {
          this.updateConnectionStatus(connection.id, 'error', `Polling error: ${error.message}`);
          throw error;
        })
      )
      .subscribe({
        next: (data) => {
          this.handleDataUpdate(connection.id, data, 'polling');
          this.updateConnectionStatus(connection.id, 'connected');
        },
        error: (error) => {
          console.error(`Polling error for ${connection.id}:`, error);
        }
      });

    this.pollingSubscriptions.set(connection.id, subscription);
    this.updateConnectionStatus(connection.id, 'connected');
  }

  /**
   * Execute API request for polling
   */
  private executeApiRequest(endpoint: ApiEndpoint): Observable<any> {
    const headers: any = {};
    
    // Add authentication headers
    if (endpoint.authentication?.type === 'apiKey') {
      headers[endpoint.authentication.apiKeyHeader || 'X-API-Key'] = endpoint.authentication.apiKey;
    } else if (endpoint.authentication?.type === 'bearer') {
      headers['Authorization'] = `Bearer ${endpoint.authentication.bearerToken}`;
    } else if (endpoint.authentication?.type === 'basic') {
      const credentials = btoa(`${endpoint.authentication.username}:${endpoint.authentication.password}`);
      headers['Authorization'] = `Basic ${credentials}`;
    }

    // Add custom headers
    Object.assign(headers, endpoint.headers);

    const options: any = {
      headers,
      params: endpoint.params,
      timeout: endpoint.timeout || 30000
    };

    if (endpoint.method !== 'GET' && endpoint.body) {
      options.body = endpoint.body;
    }

    return this.http.request(endpoint.method, endpoint.url, options);
  }

  /**
   * Handle data updates from any connection type
   */
  private handleDataUpdate(connectionId: string, data: any, source: string): void {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    // Update connection data
    connection.data = data;
    connection.lastUpdate = new Date();
    this.connections.set(connectionId, connection);

    // Emit data update
    const update: DataUpdate = {
      connectionId,
      timestamp: new Date(),
      data,
      source
    };
    this.dataUpdatesSubject.next(update);

    // Update connections subject
    this.updateConnectionsSubject();
  }

  /**
   * Update connection status
   */
  private updateConnectionStatus(connectionId: string, status: RealTimeConnection['status'], error?: string): void {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    connection.status = status;
    if (error) {
      connection.error = error;
    }
    
    this.connections.set(connectionId, connection);
    this.updateConnectionsSubject();
  }

  /**
   * Schedule reconnection for failed connections
   */
  private scheduleReconnect(connection: RealTimeConnection): void {
    if (!connection.config.autoReconnect) return;

    const reconnectAttempts = connection.config.maxReconnectAttempts || 5;
    let attempts = 0;

    const reconnect = () => {
      if (attempts >= reconnectAttempts) {
        this.updateConnectionStatus(connection.id, 'error', 'Max reconnection attempts reached');
        return;
      }

      attempts++;
      console.log(`Attempting to reconnect ${connection.id} (${attempts}/${reconnectAttempts})`);

      timer(connection.config.retryDelay! * attempts).subscribe(() => {
        switch (connection.type) {
          case 'websocket':
            this.connectWebSocket(connection);
            break;
          case 'sse':
            this.connectSSE(connection);
            break;
          case 'polling':
            this.startPolling(connection);
            break;
        }
      });
    };

    reconnect();
  }

  /**
   * Convert HTTP URL to WebSocket URL
   */
  private convertToWebSocketUrl(httpUrl: string): string {
    if (httpUrl.startsWith('https://')) {
      return httpUrl.replace('https://', 'wss://');
    } else if (httpUrl.startsWith('http://')) {
      return httpUrl.replace('http://', 'ws://');
    }
    return httpUrl;
  }

  /**
   * Add authentication to WebSocket connection
   */
  private addWebSocketAuth(ws: WebSocket, endpoint: ApiEndpoint): void {
    // For WebSocket, we typically need to send auth data after connection
    // This is a simplified approach - in practice, you might need to implement
    // a custom protocol or use query parameters
    if (endpoint.authentication?.type === 'apiKey') {
      // Send API key as first message
      ws.addEventListener('open', () => {
        ws.send(JSON.stringify({
          type: 'auth',
          apiKey: endpoint.authentication.apiKey
        }));
      });
    }
  }

  /**
   * Disconnect a specific connection
   */
  disconnect(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    // Close WebSocket
    const ws = this.websockets.get(connectionId);
    if (ws) {
      ws.close();
      this.websockets.delete(connectionId);
    }

    // Close EventSource
    const eventSource = this.eventSources.get(connectionId);
    if (eventSource) {
      eventSource.close();
      this.eventSources.delete(connectionId);
    }

    // Stop polling
    const pollingSub = this.pollingSubscriptions.get(connectionId);
    if (pollingSub) {
      pollingSub.unsubscribe();
      this.pollingSubscriptions.delete(connectionId);
    }

    // Remove connection
    this.connections.delete(connectionId);
    this.updateConnectionsSubject();
  }

  /**
   * Disconnect all connections
   */
  disconnectAll(): void {
    this.connections.forEach((_, connectionId) => {
      this.disconnect(connectionId);
    });
  }

  /**
   * Get connection by ID
   */
  getConnection(connectionId: string): RealTimeConnection | undefined {
    return this.connections.get(connectionId);
  }

  /**
   * Get all connections
   */
  getAllConnections(): RealTimeConnection[] {
    return Array.from(this.connections.values());
  }

  /**
   * Get connections for a specific endpoint
   */
  getConnectionsForEndpoint(endpointId: string): RealTimeConnection[] {
    return Array.from(this.connections.values())
      .filter(conn => conn.endpointId === endpointId);
  }

  /**
   * Update connections subject
   */
  private updateConnectionsSubject(): void {
    this.connectionsSubject.next(Array.from(this.connections.values()));
  }

  /**
   * Handle endpoint changes (create/update/delete)
   */
  private handleEndpointChanges(endpoints: ApiEndpoint[]): void {
    // Remove connections for deleted endpoints
    const currentEndpointIds = new Set(endpoints.map(ep => ep.id));
    
    this.connections.forEach((connection, connectionId) => {
      if (!currentEndpointIds.has(connection.endpointId)) {
        this.disconnect(connectionId);
      }
    });
  }

  /**
   * Save connections to localStorage
   */
  private saveConnections(): void {
    const connectionsData = Array.from(this.connections.values()).map(conn => ({
      ...conn,
      lastUpdate: conn.lastUpdate.toISOString()
    }));
    
    try {
      localStorage.setItem('dashboard_rt_connections', JSON.stringify(connectionsData));
    } catch (error) {
      console.warn('Failed to save real-time connections:', error);
    }
  }

  /**
   * Restore connections from localStorage
   */
  private restoreConnections(): void {
    try {
      const saved = localStorage.getItem('dashboard_rt_connections');
      if (saved) {
        const connectionsData = JSON.parse(saved);
        connectionsData.forEach((connData: any) => {
          const connection: RealTimeConnection = {
            ...connData,
            lastUpdate: new Date(connData.lastUpdate)
          };
          this.connections.set(connection.id, connection);
        });
        this.updateConnectionsSubject();
      }
    } catch (error) {
      console.warn('Failed to restore real-time connections:', error);
    }
  }

  /**
   * Get connection statistics
   */
  getConnectionStats(): {
    total: number;
    connecting: number;
    connected: number;
    disconnected: number;
    error: number;
    byType: { [key: string]: number };
  } {
    const stats = {
      total: this.connections.size,
      connecting: 0,
      connected: 0,
      disconnected: 0,
      error: 0,
      byType: { websocket: 0, sse: 0, polling: 0 }
    };

    this.connections.forEach(conn => {
      stats[conn.status]++;
      stats.byType[conn.type]++;
    });

    return stats;
  }
}
