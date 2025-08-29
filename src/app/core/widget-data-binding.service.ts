import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject, Subscription, combineLatest } from 'rxjs';
import { map, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { RealTimeDataService, RealTimeConnection, DataUpdate } from './real-time-data.service';
import { ApiService, ApiEndpoint } from './api.service';
import { DatabaseService, DatabaseConnection } from './database.service';
import { FileUploadService, FileUploadResult } from './file-upload.service';

export interface WidgetDataBinding {
  id: string;
  widgetId: string;
  dataSourceType: 'api' | 'database' | 'file' | 'computed';
  dataSourceId: string;
  bindingConfig: BindingConfig;
  isActive: boolean;
  lastUpdate?: Date;
  error?: string;
}

export interface BindingConfig {
  // Data mapping configuration
  dataMapping: DataMapping;
  
  // Update frequency
  updateInterval?: number; // milliseconds
  
  // Real-time configuration
  realTime?: {
    enabled: boolean;
    type: 'websocket' | 'sse' | 'polling';
    config?: any;
  };
  
  // Data transformation
  transformation?: {
    type: 'none' | 'filter' | 'map' | 'aggregate' | 'custom';
    config?: any;
  };
  
  // Widget-specific configuration
  widgetConfig?: {
    chartType?: string;
    axisMapping?: Record<string, string>;
    seriesMapping?: string[];
    kpiMapping?: string;
    tableColumns?: string[];
  };
}

export interface DataMapping {
  // For charts
  xAxis?: string;
  yAxis?: string;
  series?: string;
  labels?: string;
  isMultiSeries?: boolean,
  
  // For KPI widgets
  value?: string;
  label?: string;
  unit?: string;
  
  // For tables
  columns?: string[];
  rows?: string;
  
  // For computed values
  formula?: string;
  dependencies?: string[];
}

export interface WidgetData {
  widgetId: string;
  data: any;
  timestamp: Date;
  source: string;
  metadata?: any;
}

@Injectable({
  providedIn: 'root'
})
export class WidgetDataBindingService implements OnDestroy {
  private bindings = new Map<string, WidgetDataBinding>();
  private bindingsSubject = new BehaviorSubject<WidgetDataBinding[]>([]);
  private widgetDataSubject = new Subject<WidgetData>();
  private destroy$ = new Subject<void>();

  // Real-time connections for widgets
  private realTimeConnections = new Map<string, string>(); // widgetId -> connectionId
  
  // Subscriptions
  private subscriptions = new Map<string, Subscription>();

  // Observable streams
  public bindings$ = this.bindingsSubject.asObservable();
  public widgetData$ = this.widgetDataSubject.asObservable();

  constructor(
    private realTimeDataService: RealTimeDataService,
    private apiService: ApiService,
    private databaseService: DatabaseService,
    private fileUploadService: FileUploadService
  ) {
    this.initializeService();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.unsubscribeAll();
  }

  /**
   * Initialize the service
   */
  private initializeService(): void {
    // Subscribe to real-time data updates
    this.realTimeDataService.dataUpdates$.subscribe(update => {
      this.handleRealTimeUpdate(update);
    });

    // Subscribe to API endpoint changes
    this.apiService.endpoints$.subscribe(endpoints => {
      this.handleEndpointChanges(endpoints);
    });

    // Subscribe to database connection changes
    this.databaseService.connections$.subscribe(connections => {
      this.handleDatabaseChanges(connections);
    });

    // Subscribe to file upload changes
    this.fileUploadService.uploadHistory$.subscribe(results => {
      this.handleFileUploadChanges(results);
    });
  }

  /**
   * Create a new data binding for a widget
   */
  createBinding(
    widgetId: string,
    dataSourceType: 'api' | 'database' | 'file' | 'computed',
    dataSourceId: string,
    bindingConfig: BindingConfig
  ): string {
    const bindingId = `binding_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const binding: WidgetDataBinding = {
      id: bindingId,
      widgetId,
      dataSourceType,
      dataSourceId,
      bindingConfig,
      isActive: true,
      lastUpdate: new Date()
    };

    this.bindings.set(bindingId, binding);
    this.updateBindingsSubject();

    // Setup real-time connection if enabled
    if (bindingConfig.realTime?.enabled) {
      this.setupRealTimeConnection(binding);
    }

    // Setup initial data fetch
    this.fetchInitialData(binding);

    return bindingId;
  }

  /**
   * Update an existing binding
   */
  updateBinding(bindingId: string, updates: Partial<WidgetDataBinding>): void {
    const binding = this.bindings.get(bindingId);
    if (!binding) return;

    // Update binding
    Object.assign(binding, updates);
    this.bindings.set(bindingId, binding);

    // Re-setup real-time connection if real-time config changed
    if (updates.bindingConfig?.realTime) {
      this.setupRealTimeConnection(binding);
    }

    this.updateBindingsSubject();
  }

  /**
   * Delete a binding
   */
  deleteBinding(bindingId: string): void {
    const binding = this.bindings.get(bindingId);
    if (!binding) return;

    // Cleanup real-time connection
    this.cleanupRealTimeConnection(binding.widgetId);

    // Remove binding
    this.bindings.delete(bindingId);
    this.updateBindingsSubject();
  }

  /**
   * Get binding by ID
   */
  getBinding(bindingId: string): WidgetDataBinding | undefined {
    return this.bindings.get(bindingId);
  }

  /**
   * Get all bindings for a specific widget
   */
  getWidgetBindings(widgetId: string): WidgetDataBinding[] {
    return Array.from(this.bindings.values())
      .filter(binding => binding.widgetId === widgetId);
  }

  /**
   * Get all bindings
   */
  getAllBindings(): WidgetDataBinding[] {
    return Array.from(this.bindings.values());
  }

  /**
   * Activate/deactivate a binding
   */
  setBindingActive(bindingId: string, active: boolean): void {
    const binding = this.bindings.get(bindingId);
    if (!binding) return;

    binding.isActive = active;
    
    if (active) {
      // Setup real-time connection if enabled
      if (binding.bindingConfig.realTime?.enabled) {
        this.setupRealTimeConnection(binding);
      }
      // Fetch fresh data
      this.fetchInitialData(binding);
    } else {
      // Cleanup real-time connection
      this.cleanupRealTimeConnection(binding.widgetId);
    }

    this.bindings.set(bindingId, binding);
    this.updateBindingsSubject();
  }

  /**
   * Setup real-time connection for a binding
   */
  private setupRealTimeConnection(binding: WidgetDataBinding): void {
    if (!binding.bindingConfig.realTime?.enabled) return;

    // Cleanup existing connection
    this.cleanupRealTimeConnection(binding.widgetId);

    // Create new real-time connection
    if (binding.dataSourceType === 'api') {
      const connectionId = this.realTimeDataService.createConnection(
        binding.dataSourceId,
        binding.bindingConfig.realTime.type || 'polling',
        binding.bindingConfig.realTime.config || {}
      );

      this.realTimeConnections.set(binding.widgetId, connectionId);
    }
  }

  /**
   * Cleanup real-time connection for a widget
   */
  private cleanupRealTimeConnection(widgetId: string): void {
    const connectionId = this.realTimeConnections.get(widgetId);
    if (connectionId) {
      this.realTimeDataService.disconnect(connectionId);
      this.realTimeConnections.delete(widgetId);
    }
  }

  /**
   * Fetch initial data for a binding
   */
  private fetchInitialData(binding: WidgetDataBinding): void {
    if (!binding.isActive) return;

    switch (binding.dataSourceType) {
      case 'api':
        this.fetchApiData(binding);
        break;
      case 'database':
        this.fetchDatabaseData(binding);
        break;
      case 'file':
        this.fetchFileData(binding);
        break;
      case 'computed':
        this.computeData(binding);
        break;
    }
  }

  /**
   * Fetch data from API endpoint
   */
  private fetchApiData(binding: WidgetDataBinding): void {
    const endpoint = this.apiService.getEndpoint(binding.dataSourceId);
    if (!endpoint) {
      this.updateBindingError(binding.id, 'API endpoint not found');
      return;
    }

    // Use the API service to execute the request
    this.apiService.executeRequest(endpoint.id).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.processWidgetData(binding, response.data, 'api');
        } else {
          this.updateBindingError(binding.id, response.error || 'API request failed');
        }
      },
      error: (error) => {
        this.updateBindingError(binding.id, `API request error: ${error.message}`);
      }
    });
  }

  /**
   * Fetch data from database
   */
  private fetchDatabaseData(binding: WidgetDataBinding): void {
    // This would typically involve executing a stored query
    // For now, we'll just emit an error
    this.updateBindingError(binding.id, 'Database data fetching not yet implemented');
  }

  /**
   * Fetch data from file upload
   */
  private fetchFileData(binding: WidgetDataBinding): void {
    const uploadResult = this.fileUploadService.getUploadHistory()
      .find(result => result.fileName === binding.dataSourceId);
    
    if (!uploadResult || !uploadResult.success) {
      this.updateBindingError(binding.id, 'File data not found or failed to upload');
      return;
    }

    this.processWidgetData(binding, uploadResult.data, 'file');
  }

  /**
   * Compute data based on formula
   */
  private computeData(binding: WidgetDataBinding): void {
    // This would involve evaluating mathematical expressions
    // For now, we'll just emit an error
    this.updateBindingError(binding.id, 'Computed data not yet implemented');
  }

  /**
   * Handle real-time data updates
   */
  private handleRealTimeUpdate(update: DataUpdate): void {
    // Find bindings that use this connection
    const connection = this.realTimeDataService.getConnection(update.connectionId);
    if (!connection) return;

    // Find bindings for this endpoint
    const bindings = Array.from(this.bindings.values())
      .filter(binding => 
        binding.dataSourceType === 'api' && 
        binding.dataSourceId === connection.endpointId &&
        binding.isActive
      );

    // Process data for each binding
    bindings.forEach(binding => {
      this.processWidgetData(binding, update.data, 'realtime');
    });
  }

  /**
   * Process data for a widget
   */
  private processWidgetData(binding: WidgetDataBinding, data: any, source: string): void {
    try {
      // Apply data transformation if configured
      let processedData = data;
      if (binding.bindingConfig.transformation) {
        processedData = this.applyTransformation(data, binding.bindingConfig.transformation);
      }

      // Apply data mapping
      const mappedData = this.applyDataMapping(processedData, binding.bindingConfig.dataMapping);

      // Emit widget data
      const widgetData: WidgetData = {
        widgetId: binding.widgetId,
        data: mappedData,
        timestamp: new Date(),
        source,
        metadata: {
          bindingId: binding.id,
          dataSourceType: binding.dataSourceType,
          dataSourceId: binding.dataSourceId
        }
      };

      this.widgetDataSubject.next(widgetData);

      // Update binding status
      binding.lastUpdate = new Date();
      binding.error = undefined;
      this.bindings.set(binding.id, binding);
      this.updateBindingsSubject();

          } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        this.updateBindingError(binding.id, `Data processing error: ${errorMessage}`);
      }
  }

  /**
   * Apply data transformation
   */
  private applyTransformation(data: any, transformation: any): any {
    // This is a simplified implementation
    // In practice, you'd want a more robust transformation engine
    switch (transformation.type) {
      case 'filter':
        return this.applyFilter(data, transformation.config);
      case 'map':
        return this.applyMap(data, transformation.config);
      case 'aggregate':
        return this.applyAggregate(data, transformation.config);
      default:
        return data;
    }
  }

  /**
   * Apply filter transformation
   */
  private applyFilter(data: any[], filterConfig: any): any[] {
    if (!Array.isArray(data)) return data;
    
    return data.filter(item => {
      const value = item[filterConfig.field];
      switch (filterConfig.operator) {
        case 'equals':
          return value === filterConfig.value;
        case 'contains':
          return String(value).includes(filterConfig.value);
        case 'greater':
          return value > filterConfig.value;
        case 'less':
          return value < filterConfig.value;
        default:
          return true;
      }
    });
  }

  /**
   * Apply map transformation
   */
  private applyMap(data: any[], mapConfig: any): any[] {
    if (!Array.isArray(data)) return data;
    
    return data.map(item => {
      const mappedItem: any = {};
      
             // Apply field mappings
       if (mapConfig.fieldMappings) {
         Object.entries(mapConfig.fieldMappings).forEach(([newField, oldField]) => {
           mappedItem[newField as keyof typeof mappedItem] = item[oldField as keyof typeof item];
         });
       }
      
      return mappedItem;
    });
  }

  /**
   * Apply aggregate transformation
   */
  private applyAggregate(data: any[], aggregateConfig: any): any[] {
    if (!Array.isArray(data)) return data;
    
    // This is a simplified aggregation
    // In practice, you'd want a more sophisticated aggregation engine
    const groups = new Map<string, any>();
    
    data.forEach(item => {
      const groupKey = aggregateConfig.groupBy.map((field: string) => item[field]).join('|');
      
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {});
        aggregateConfig.groupBy.forEach((field: string) => {
          const group = groups.get(groupKey);
          if (group) {
            group[field] = item[field];
          }
        });
      }
      
      const group = groups.get(groupKey);
      if (group) {
        aggregateConfig.aggregations.forEach((agg: any) => {
          const field = agg.field;
          const operation = agg.operation;
          const alias = agg.alias;
          
          if (!group[alias]) {
            group[alias] = 0;
          }
          
          switch (operation) {
            case 'sum':
              group[alias] += Number(item[field]) || 0;
              break;
            case 'count':
              group[alias]++;
              break;
            case 'avg':
              // Simplified average calculation
              break;
          }
        });
      }
    });
    
    return Array.from(groups.values());
  }

  /**
   * Apply data mapping to widget-specific format
   */
  private applyDataMapping(data: any, mapping: DataMapping): any {
    if (!mapping) return data;

    // This is a simplified mapping
    // In practice, you'd want more sophisticated mapping logic
    if (Array.isArray(data)) {
      return data.map(item => {
        const mapped: any = {};
        
              if (mapping.xAxis && item[mapping.xAxis as keyof typeof item] !== undefined) {
        mapped.x = item[mapping.xAxis as keyof typeof item];
      }
      if (mapping.yAxis && item[mapping.yAxis as keyof typeof item] !== undefined) {
        mapped.y = item[mapping.yAxis as keyof typeof item];
      }
      if (mapping.series && item[mapping.series as keyof typeof item] !== undefined) {
        mapped.series = item[mapping.series as keyof typeof item];
      }
      if (mapping.labels && item[mapping.labels as keyof typeof item] !== undefined) {
        mapped.label = item[mapping.labels as keyof typeof item];
      }
      if (mapping.value && item[mapping.value as keyof typeof item] !== undefined) {
        mapped.value = item[mapping.value as keyof typeof item];
      }
        
        return mapped;
      });
    }
    
    return data;
  }

  /**
   * Update binding error
   */
  private updateBindingError(bindingId: string, error: string): void {
    const binding = this.bindings.get(bindingId);
    if (!binding) return;

    binding.error = error;
    binding.lastUpdate = new Date();
    this.bindings.set(bindingId, binding);
    this.updateBindingsSubject();
  }

  /**
   * Handle API endpoint changes
   */
  private handleEndpointChanges(endpoints: ApiEndpoint[]): void {
    const currentEndpointIds = new Set(endpoints.map(ep => ep.id));
    
    this.bindings.forEach((binding, bindingId) => {
      if (binding.dataSourceType === 'api' && !currentEndpointIds.has(binding.dataSourceId)) {
        this.updateBindingError(bindingId, 'API endpoint no longer exists');
      }
    });
  }

  /**
   * Handle database connection changes
   */
  private handleDatabaseChanges(connections: DatabaseConnection[]): void {
    // Similar to endpoint changes
  }

  /**
   * Handle file upload changes
   */
  private handleFileUploadChanges(results: FileUploadResult[]): void {
    // Similar to endpoint changes
  }

  /**
   * Update bindings subject
   */
  private updateBindingsSubject(): void {
    this.bindingsSubject.next(Array.from(this.bindings.values()));
  }

  /**
   * Unsubscribe from all subscriptions
   */
  private unsubscribeAll(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.subscriptions.clear();
  }

  /**
   * Get binding statistics
   */
  getBindingStats(): {
    total: number;
    active: number;
    inactive: number;
    withErrors: number;
    byType: { [key: string]: number };
  } {
    const stats = {
      total: this.bindings.size,
      active: 0,
      inactive: 0,
      withErrors: 0,
      byType: { api: 0, database: 0, file: 0, computed: 0 }
    };

    this.bindings.forEach(binding => {
      if (binding.isActive) stats.active++;
      else stats.inactive++;
      
      if (binding.error) stats.withErrors++;
      
      stats.byType[binding.dataSourceType]++;
    });

    return stats;
  }
}
