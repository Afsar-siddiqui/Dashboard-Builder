import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError, timer } from 'rxjs';
import { map, catchError, retry, timeout, switchMap, tap } from 'rxjs/operators';

export interface ApiEndpoint {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers: Record<string, string>;
  params: Record<string, string>;
  body?: any;
  bodyType?: 'json' | 'form' | 'raw';
  timeout: number;
  retryCount: number;
  cacheEnabled: boolean;
  cacheDuration: number; // in seconds
  rateLimit: number; // requests per minute
  authentication: ApiAuthentication;
  dataTransformation?: DataTransformation;
}

export interface ApiAuthentication {
  type: 'none' | 'apiKey' | 'bearer' | 'basic' | 'oauth2';
  apiKey?: string;
  apiKeyHeader?: string;
  bearerToken?: string;
  username?: string;
  password?: string;
  oauth2Config?: OAuth2Config;
}

export interface OAuth2Config {
  clientId: string;
  clientSecret: string;
  authorizationUrl: string;
  tokenUrl: string;
  redirectUri: string;
  scope: string;
}

export interface DataTransformation {
  type: 'none' | 'filter' | 'map' | 'aggregate' | 'custom';
  filter?: FilterConfig;
  map?: MapConfig;
  aggregate?: AggregateConfig;
  customScript?: string;
}

export interface FilterConfig {
  field: string;
  operator: 'equals' | 'contains' | 'greater' | 'less' | 'regex';
  value: any;
}

export interface MapConfig {
  fieldMappings: Record<string, string>;
  computedFields: ComputedField[];
}

export interface ComputedField {
  name: string;
  expression: string;
  type: 'string' | 'number' | 'boolean' | 'date';
}

export interface AggregateConfig {
  groupBy: string[];
  aggregations: Aggregation[];
}

export interface Aggregation {
  field: string;
  operation: 'sum' | 'avg' | 'count' | 'min' | 'max';
  alias: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
  headers?: Record<string, string>;
  executionTime: number;
  timestamp: Date;
  cached: boolean;
}

export interface ApiRequestLog {
  id: string;
  endpointId: string;
  url: string;
  method: string;
  requestTime: Date;
  responseTime?: Date;
  statusCode?: number;
  executionTime?: number;
  success: boolean;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private endpointsSubject = new BehaviorSubject<ApiEndpoint[]>([]);
  private requestLogSubject = new BehaviorSubject<ApiRequestLog[]>([]);
  private cacheSubject = new BehaviorSubject<Map<string, { data: any; timestamp: number; ttl: number }>>(new Map());
  private rateLimitMap = new Map<string, { count: number; resetTime: number }>();

  public endpoints$ = this.endpointsSubject.asObservable();
  public requestLog$ = this.requestLogSubject.asObservable();
  public cache$ = this.cacheSubject.asObservable();

  private readonly storageKey = 'dashboard_api_endpoints_v1';
  private readonly logKey = 'dashboard_api_request_logs_v1';

  constructor(private http: HttpClient) {
    this.loadEndpoints();
    this.loadRequestLogs();
  }

  /**
   * Execute API request
   */
  executeRequest<T = any>(endpointId: string, customParams?: Record<string, any>): Observable<ApiResponse<T>> {
    const endpoint = this.getEndpoint(endpointId);
    if (!endpoint) {
      return throwError(() => new Error('Endpoint not found'));
    }

    // Check rate limiting
    if (!this.checkRateLimit(endpoint)) {
      return throwError(() => new Error('Rate limit exceeded'));
    }

    // Check cache
    if (endpoint.cacheEnabled) {
      const cached = this.getCachedResponse(endpointId);
      if (cached) {
        return of({
          success: true,
          data: cached,
          executionTime: 0,
          timestamp: new Date(),
          cached: true
        });
      }
    }

    const startTime = Date.now();
    const logId = this.createRequestLog(endpointId, endpoint.url, endpoint.method);

    // Prepare request
    const url = this.buildUrl(endpoint, customParams);
    const headers = this.buildHeaders(endpoint);
    const body = this.buildBody(endpoint, customParams);

    // Execute request
    const request$ = this.createHttpRequest(endpoint.method, url, body, headers).pipe(
      timeout(endpoint.timeout),
      retry(endpoint.retryCount),
      map(response => this.handleSuccessResponse<T>(response, startTime, endpointId, logId)),
      catchError(error => this.handleErrorResponse(error, startTime, endpointId, logId))
    );

    return request$;
  }

  /**
   * Create HTTP request based on method
   */
  private createHttpRequest(method: string, url: string, body: any, headers: HttpHeaders): Observable<any> {
    switch (method) {
      case 'GET':
        return this.http.get(url, { headers });
      case 'POST':
        return this.http.post(url, body, { headers });
      case 'PUT':
        return this.http.put(url, body, { headers });
      case 'DELETE':
        return this.http.delete(url, { headers });
      case 'PATCH':
        return this.http.patch(url, body, { headers });
      default:
        return this.http.get(url, { headers });
    }
  }

  /**
   * Build URL with parameters
   */
  private buildUrl(endpoint: ApiEndpoint, customParams?: Record<string, any>): string {
    let url = endpoint.url;
    const params = { ...endpoint.params, ...customParams };
    
    if (Object.keys(params).length > 0) {
      const httpParams = new HttpParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          httpParams.set(key, String(value));
        }
      });
      url += `?${httpParams.toString()}`;
    }
    
    return url;
  }

  /**
   * Build request headers
   */
  private buildHeaders(endpoint: ApiEndpoint): HttpHeaders {
    let headers = new HttpHeaders(endpoint.headers);
    
    // Add authentication headers
    if (endpoint.authentication.type === 'apiKey' && endpoint.authentication.apiKey) {
      const headerName = endpoint.authentication.apiKeyHeader || 'X-API-Key';
      headers = headers.set(headerName, endpoint.authentication.apiKey);
    } else if (endpoint.authentication.type === 'bearer' && endpoint.authentication.bearerToken) {
      headers = headers.set('Authorization', `Bearer ${endpoint.authentication.bearerToken}`);
    } else if (endpoint.authentication.type === 'basic' && endpoint.authentication.username && endpoint.authentication.password) {
      const credentials = btoa(`${endpoint.authentication.username}:${endpoint.authentication.password}`);
      headers = headers.set('Authorization', `Basic ${credentials}`);
    }
    
    return headers;
  }

  /**
   * Build request body
   */
  private buildBody(endpoint: ApiEndpoint, customParams?: Record<string, any>): any {
    if (endpoint.method === 'GET') return null;
    
    const body = { ...endpoint.body, ...customParams };
    return Object.keys(body).length > 0 ? body : null;
  }

  /**
   * Handle successful response
   */
  private handleSuccessResponse<T>(response: any, startTime: number, endpointId: string, logId: string): ApiResponse<T> {
    const executionTime = Date.now() - startTime;
    
    // Transform data if needed
    let data = response;
    const endpoint = this.getEndpoint(endpointId);
    if (endpoint?.dataTransformation) {
      data = this.transformData(response, endpoint.dataTransformation);
    }
    
    // Cache response if enabled
    if (endpoint?.cacheEnabled) {
      this.cacheResponse(endpointId, data, endpoint.cacheDuration);
    }
    
    // Update request log
    this.updateRequestLog(logId, true, 200, executionTime);
    
    return {
      success: true,
      data,
      statusCode: 200,
      executionTime,
      timestamp: new Date(),
      cached: false
    };
  }

  /**
   * Handle error response
   */
  private handleErrorResponse(error: HttpErrorResponse, startTime: number, endpointId: string, logId: string): Observable<ApiResponse<any>> {
    const executionTime = Date.now() - startTime;
    const errorMessage = error.error?.message || error.message || 'Request failed';
    
    // Update request log
    this.updateRequestLog(logId, false, error.status, executionTime, errorMessage);
    
    return of({
      success: false,
      error: errorMessage,
      statusCode: error.status,
      executionTime,
      timestamp: new Date(),
      cached: false
    });
  }

  /**
   * Transform data based on configuration
   */
  private transformData(data: any, transformation: DataTransformation): any {
    if (!transformation || transformation.type === 'none') return data;
    
    switch (transformation.type) {
      case 'filter':
        return this.applyFilter(data, transformation.filter!);
      case 'map':
        return this.applyMap(data, transformation.map!);
      case 'aggregate':
        return this.applyAggregate(data, transformation.aggregate!);
      case 'custom':
        return this.applyCustomTransformation(data, transformation.customScript!);
      default:
        return data;
    }
  }

  /**
   * Apply filter transformation
   */
  private applyFilter(data: any[], filter: FilterConfig): any[] {
    if (!Array.isArray(data)) return data;
    
    return data.filter(item => {
      const value = item[filter.field];
      
      switch (filter.operator) {
        case 'equals':
          return value === filter.value;
        case 'contains':
          return String(value).includes(String(filter.value));
        case 'greater':
          return Number(value) > Number(filter.value);
        case 'less':
          return Number(value) < Number(filter.value);
        case 'regex':
          return new RegExp(filter.value).test(String(value));
        default:
          return true;
      }
    });
  }

  /**
   * Apply map transformation
   */
  private applyMap(data: any[], mapConfig: MapConfig): any[] {
    if (!Array.isArray(data)) return data;
    
    return data.map(item => {
      const mapped: any = {};
      
      // Apply field mappings
      Object.entries(mapConfig.fieldMappings).forEach(([oldName, newName]) => {
        mapped[newName] = item[oldName];
      });
      
      // Apply computed fields
      mapConfig.computedFields.forEach(computed => {
        try {
          // Simple expression evaluation (in production, use a proper expression parser)
          mapped[computed.name] = this.evaluateExpression(computed.expression, item);
        } catch (error) {
          mapped[computed.name] = null;
        }
      });
      
      return mapped;
    });
  }

  /**
   * Apply aggregate transformation
   */
  private applyAggregate(data: any[], aggregateConfig: AggregateConfig): any[] {
    if (!Array.isArray(data)) return data;
    
    const grouped = data.reduce((acc, item) => {
      const key = aggregateConfig.groupBy.map(field => item[field]).join('|');
      
      if (!acc[key]) {
        acc[key] = { ...item };
        aggregateConfig.aggregations.forEach(agg => {
          acc[key][agg.alias] = 0;
        });
      }
      
      aggregateConfig.aggregations.forEach(agg => {
        const value = Number(item[agg.field]) || 0;
        switch (agg.operation) {
          case 'sum':
            acc[key][agg.alias] += value;
            break;
          case 'count':
            acc[key][agg.alias]++;
            break;
          case 'min':
            acc[key][agg.alias] = Math.min(acc[key][agg.alias], value);
            break;
          case 'max':
            acc[key][agg.alias] = Math.max(acc[key][agg.alias], value);
            break;
        }
      });
      
      return acc;
    }, {} as Record<string, any>);
    
    return Object.values(grouped);
  }

  /**
   * Apply custom transformation
   */
  private applyCustomTransformation(data: any, script: string): any {
    try {
      // In production, use a proper expression parser or sandboxed environment
      const func = new Function('data', script);
      return func(data);
    } catch (error) {
      console.error('Custom transformation failed:', error);
      return data;
    }
  }

  /**
   * Evaluate simple expression
   */
  private evaluateExpression(expression: string, context: any): any {
    // Simple expression evaluation - in production use a proper parser
    try {
      const func = new Function(...Object.keys(context), `return ${expression}`);
      return func(...Object.values(context));
    } catch {
      return null;
    }
  }

  /**
   * Check rate limit
   */
  private checkRateLimit(endpoint: ApiEndpoint): boolean {
    const key = endpoint.id;
    const now = Date.now();
    const limit = this.rateLimitMap.get(key);
    
    if (!limit || now > limit.resetTime) {
      this.rateLimitMap.set(key, { count: 1, resetTime: now + 60000 }); // 1 minute
      return true;
    }
    
    if (limit.count >= endpoint.rateLimit) {
      return false;
    }
    
    limit.count++;
    return true;
  }

  /**
   * Cache response
   */
  private cacheResponse(endpointId: string, data: any, ttl: number): void {
    const cache = this.cacheSubject.value;
    cache.set(endpointId, {
      data,
      timestamp: Date.now(),
      ttl: ttl * 1000 // Convert to milliseconds
    });
    this.cacheSubject.next(cache);
  }

  /**
   * Get cached response
   */
  private getCachedResponse(endpointId: string): any | null {
    const cache = this.cacheSubject.value;
    const cached = cache.get(endpointId);
    
    if (!cached) return null;
    
    const now = Date.now();
    if (now - cached.timestamp > cached.ttl) {
      cache.delete(endpointId);
      this.cacheSubject.next(cache);
      return null;
    }
    
    return cached.data;
  }

  /**
   * Create request log entry
   */
  private createRequestLog(endpointId: string, url: string, method: string): string {
    const logId = crypto.randomUUID();
    const log: ApiRequestLog = {
      id: logId,
      endpointId,
      url,
      method,
      requestTime: new Date(),
      success: false
    };
    
    const logs = [log, ...this.requestLogSubject.value].slice(0, 1000); // Keep last 1000 logs
    this.requestLogSubject.next(logs);
    return logId;
  }

  /**
   * Update request log
   */
  private updateRequestLog(logId: string, success: boolean, statusCode?: number, executionTime?: number, error?: string): void {
    const logs = this.requestLogSubject.value;
    const logIndex = logs.findIndex(l => l.id === logId);
    
    if (logIndex !== -1) {
      logs[logIndex] = {
        ...logs[logIndex],
        success,
        statusCode,
        executionTime,
        error,
        responseTime: new Date()
      };
      
      this.requestLogSubject.next([...logs]);
      this.saveRequestLogs();
    }
  }

  /**
   * CRUD operations for endpoints
   */
  createEndpoint(endpoint: Omit<ApiEndpoint, 'id'>): ApiEndpoint {
    const newEndpoint: ApiEndpoint = {
      ...endpoint,
      id: crypto.randomUUID()
    };
    
    const endpoints = [...this.endpointsSubject.value, newEndpoint];
    this.endpointsSubject.next(endpoints);
    this.saveEndpoints();
    return newEndpoint;
  }

  updateEndpoint(id: string, updates: Partial<ApiEndpoint>): boolean {
    const endpoints = this.endpointsSubject.value;
    const index = endpoints.findIndex(e => e.id === id);
    
    if (index === -1) return false;
    
    endpoints[index] = { ...endpoints[index], ...updates };
    this.endpointsSubject.next(endpoints);
    this.saveEndpoints();
    return true;
  }

  deleteEndpoint(id: string): boolean {
    const endpoints = this.endpointsSubject.value.filter(e => e.id !== id);
    this.endpointsSubject.next(endpoints);
    this.saveEndpoints();
    return true;
  }

  getEndpoint(id: string): ApiEndpoint | undefined {
    return this.endpointsSubject.value.find(e => e.id === id);
  }

  getEndpoints(): ApiEndpoint[] {
    return this.endpointsSubject.value;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cacheSubject.next(new Map());
  }

  /**
   * Get request statistics
   */
  getRequestStats(): { total: number; success: number; failed: number; avgResponseTime: number } {
    const logs = this.requestLogSubject.value;
    const total = logs.length;
    const success = logs.filter(l => l.success).length;
    const failed = total - success;
    const avgResponseTime = logs.reduce((sum, log) => sum + (log.executionTime || 0), 0) / total;
    
    return { total, success, failed, avgResponseTime };
  }

  /**
   * Export endpoints configuration
   */
  exportEndpoints(): string {
    return JSON.stringify(this.endpointsSubject.value, null, 2);
  }

  /**
   * Import endpoints configuration
   */
  importEndpoints(config: string): boolean {
    try {
      const endpoints = JSON.parse(config);
      if (Array.isArray(endpoints)) {
        this.endpointsSubject.next(endpoints);
        this.saveEndpoints();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Save/load methods
   */
  private saveEndpoints(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.endpointsSubject.value));
    } catch (error) {
      console.error('Failed to save endpoints:', error);
    }
  }

  private loadEndpoints(): void {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        const endpoints = JSON.parse(saved);
        this.endpointsSubject.next(endpoints);
      }
    } catch (error) {
      console.error('Failed to load endpoints:', error);
      this.endpointsSubject.next([]);
    }
  }

  private saveRequestLogs(): void {
    try {
      localStorage.setItem(this.logKey, JSON.stringify(this.requestLogSubject.value));
    } catch (error) {
      console.error('Failed to save request logs:', error);
    }
  }

  private loadRequestLogs(): void {
    try {
      const saved = localStorage.getItem(this.logKey);
      if (saved) {
        const logs = JSON.parse(saved);
        this.requestLogSubject.next(logs);
      }
    } catch (error) {
      console.error('Failed to load request logs:', error);
      this.requestLogSubject.next([]);
    }
  }
}
