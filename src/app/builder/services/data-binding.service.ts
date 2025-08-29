import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject, timer, switchMap, catchError, of } from 'rxjs';
import { ApiService, ApiEndpoint } from '../../core/api.service';
import { DatabaseService } from '../../core/database.service';
import { FileUploadService } from '../../core/file-upload.service';

export interface DataBinding {
  id: string;
  sourceWidgetId: string;
  targetWidgetId: string;
  sourceProperty: string;
  targetProperty: string;
  transformation?: string;
  active: boolean;
}

export interface DataFlow {
  sourceWidget: string;
  targetWidgets: string[];
  dataType: 'filter' | 'data' | 'selection';
  transformation?: 'filter' | 'aggregate' | 'transform';
}

export interface ApiDataBinding {
  id: string;
  widgetId: string;
  endpointId: string;
  refreshInterval: number; // in seconds, 0 = manual refresh only
  dataMapping: DataMapping;
  active: boolean;
  lastRefresh?: Date;
  lastData?: any;
  error?: string;
}

export interface DataMapping {
  xAxis?: string; // For charts
  yAxis?: string; // For charts
  series?: string; // For charts
  columns?: string[]; // For tables
  value?: string; // For KPIs
  label?: string; // For labels
  customMapping?: { [key: string]: string }; // Custom property mappings
}

export interface DataSource {
  type: 'api' | 'database' | 'file' | 'static';
  id: string;
  name: string;
  config: any;
}

export interface WidgetDataUpdate {
  widgetId: string;
  data: any;
  properties?: any;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class DataBindingService {
  private bindings: Map<string, DataBinding> = new Map();
  private dataFlow: Map<string, DataFlow> = new Map();
  private widgetDataSubject = new BehaviorSubject<Map<string, any>>(new Map());
  private bindingUpdateSubject = new Subject<WidgetDataUpdate>();
  
  // API Data Bindings
  private apiBindings: Map<string, ApiDataBinding> = new Map();
  private apiBindingsSubject = new BehaviorSubject<Map<string, ApiDataBinding>>(new Map());
  private activeRefreshTimers: Map<string, any> = new Map();
  
  // Data Sources
  private dataSources: Map<string, DataSource> = new Map();
  private dataSourcesSubject = new BehaviorSubject<Map<string, DataSource>>(new Map());

  // Observable for widget data updates
  public widgetData$ = this.widgetDataSubject.asObservable();
  public bindingUpdates$ = this.bindingUpdateSubject.asObservable();
  
  // API Bindings observables
  public apiBindings$ = this.apiBindingsSubject.asObservable();
  public dataSources$ = this.dataSourcesSubject.asObservable();

  constructor(
    private apiService: ApiService,
    private databaseService: DatabaseService,
    private fileUploadService: FileUploadService
  ) {}

  /**
   * Create a data binding between two widgets
   */
  createBinding(
    sourceWidgetId: string,
    targetWidgetId: string,
    sourceProperty: string = 'value',
    targetProperty: string = 'data',
    transformation?: string
  ): string {
    const bindingId = `binding_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const binding: DataBinding = {
      id: bindingId,
      sourceWidgetId,
      targetWidgetId,
      sourceProperty,
      targetProperty,
      transformation,
      active: true
    };

    this.bindings.set(bindingId, binding);
    this.updateDataFlow(sourceWidgetId, targetWidgetId, 'filter');
    
    return bindingId;
  }

  /**
   * Remove a data binding
   */
  removeBinding(bindingId: string): boolean {
    const binding = this.bindings.get(bindingId);
    if (binding) {
      this.bindings.delete(bindingId);
      this.updateDataFlow(binding.sourceWidgetId, binding.targetWidgetId, 'filter', true);
      return true;
    }
    return false;
  }

  /**
   * Get all bindings for a specific widget
   */
  getWidgetBindings(widgetId: string): DataBinding[] {
    return Array.from(this.bindings.values()).filter(
      binding => binding.sourceWidgetId === widgetId || binding.targetWidgetId === widgetId
    );
  }

  /**
   * Get source bindings (widgets that send data to this widget)
   */
  getSourceBindings(widgetId: string): DataBinding[] {
    return Array.from(this.bindings.values()).filter(
      binding => binding.targetWidgetId === widgetId && binding.active
    );
  }

  /**
   * Get target bindings (widgets that receive data from this widget)
   */
  getTargetBindings(widgetId: string): DataBinding[] {
    return Array.from(this.bindings.values()).filter(
      binding => binding.sourceWidgetId === widgetId && binding.active
    );
  }

  /**
   * Update widget data and trigger binding updates
   */
  updateWidgetData(widgetId: string, data: any, properties?: any): void {
    const currentData = this.widgetDataSubject.value;
    currentData.set(widgetId, { data, properties, timestamp: new Date() });
    this.widgetDataSubject.next(currentData);

    // Trigger binding updates
    this.triggerBindingUpdates(widgetId, data, properties);
  }

  /**
   * Get current data for a widget
   */
  getWidgetData(widgetId: string): any {
    const widgetData = this.widgetDataSubject.value.get(widgetId);
    return widgetData?.data || null;
  }

  /**
   * Get filtered data based on active filters
   */
  getFilteredData(originalData: any[], filters: any[]): any[] {
    if (!filters || filters.length === 0) {
      return originalData;
    }

    return originalData.filter(item => {
      return filters.every(filter => {
        switch (filter.type) {
          case 'dropdown':
          case 'checkbox':
          case 'radio':
            if (Array.isArray(filter.value)) {
              return filter.value.length === 0 || filter.value.includes(item[filter.field]);
            }
            return filter.value === '' || item[filter.field] === filter.value;
          
          case 'search':
            if (!filter.value) return true;
            const searchValue = filter.value.toLowerCase();
            const fieldValue = String(item[filter.field] || '').toLowerCase();
            return fieldValue.includes(searchValue);
          
          case 'slider':
            const itemValue = Number(item[filter.field]);
            return itemValue >= filter.minValue && itemValue <= filter.maxValue;
          
          case 'dateRange':
            if (!filter.value.start || !filter.value.end) return true;
            const itemDate = new Date(item[filter.field]);
            const startDate = new Date(filter.value.start);
            const endDate = new Date(filter.value.end);
            return itemDate >= startDate && itemDate <= endDate;
          
          default:
            return true;
        }
      });
    });
  }

  /**
   * Apply data transformation based on binding configuration
   */
  applyTransformation(data: any, transformation: string, params?: any): any {
    switch (transformation) {
      case 'filter':
        return this.applyFilterTransformation(data, params);
      case 'aggregate':
        return this.applyAggregateTransformation(data, params);
      case 'transform':
        return this.applyTransformTransformation(data, params);
      default:
        return data;
    }
  }

  /**
   * Private method to update data flow
   */
  private updateDataFlow(
    sourceWidgetId: string, 
    targetWidgetId: string, 
    dataType: 'filter' | 'data' | 'selection',
    remove: boolean = false
  ): void {
    if (remove) {
      // Remove from data flow
      const existingFlow = this.dataFlow.get(sourceWidgetId);
      if (existingFlow) {
        existingFlow.targetWidgets = existingFlow.targetWidgets.filter(id => id !== targetWidgetId);
        if (existingFlow.targetWidgets.length === 0) {
          this.dataFlow.delete(sourceWidgetId);
        }
      }
    } else {
      // Add to data flow
      const existingFlow = this.dataFlow.get(sourceWidgetId);
      if (existingFlow) {
        if (!existingFlow.targetWidgets.includes(targetWidgetId)) {
          existingFlow.targetWidgets.push(targetWidgetId);
        }
      } else {
        this.dataFlow.set(sourceWidgetId, {
          sourceWidget: sourceWidgetId,
          targetWidgets: [targetWidgetId],
          dataType
        });
      }
    }
  }

  /**
   * Trigger binding updates when source widget data changes
   */
  private triggerBindingUpdates(widgetId: string, data: any, properties?: any): void {
    const targetBindings = this.getTargetBindings(widgetId);
    
    targetBindings.forEach(binding => {
      if (binding.active) {
        // Get the data to send based on source property
        let sourceData = data;
        if (binding.sourceProperty !== 'data') {
          sourceData = properties?.[binding.sourceProperty] || data;
        }

        // Apply transformation if specified
        if (binding.transformation) {
          sourceData = this.applyTransformation(sourceData, binding.transformation);
        }

        // Update target widget data
        this.updateWidgetData(binding.targetWidgetId, sourceData, properties);

        // Emit binding update event
        this.bindingUpdateSubject.next({
          widgetId: binding.targetWidgetId,
          data: sourceData,
          properties,
          timestamp: new Date()
        });
      }
    });
  }

  /**
   * Apply filter transformation
   */
  private applyFilterTransformation(data: any[], params?: any): any[] {
    if (!Array.isArray(data)) return data;
    
    // Apply filters based on params
    if (params && params.filters) {
      return this.getFilteredData(data, params.filters);
    }
    
    return data;
  }

  /**
   * Apply aggregate transformation
   */
  private applyAggregateTransformation(data: any[], params?: any): any {
    if (!Array.isArray(data)) return data;
    
    const { groupBy, aggregate, valueField } = params || {};
    
    if (groupBy && aggregate && valueField) {
      const grouped = data.reduce((acc, item) => {
        const key = item[groupBy];
        if (!acc[key]) {
          acc[key] = { [groupBy]: key, count: 0, sum: 0, values: [] };
        }
        
        acc[key].count++;
        acc[key].sum += Number(item[valueField]) || 0;
        acc[key].values.push(item[valueField]);
        
        return acc;
      }, {});

      // Calculate aggregates
      Object.values(grouped).forEach((group: any) => {
        group.avg = group.sum / group.count;
        group.min = Math.min(...group.values);
        group.max = Math.max(...group.values);
        delete group.values; // Clean up
      });

      return Object.values(grouped);
    }
    
    return data;
  }

  /**
   * Apply transform transformation
   */
  private applyTransformTransformation(data: any, params?: any): any {
    if (!params || !params.transform) return data;
    
    const { transform, fields, format } = params;
    
    switch (transform) {
      case 'sort':
        if (Array.isArray(data) && fields?.sortBy) {
          return [...data].sort((a, b) => {
            const aVal = a[fields.sortBy];
            const bVal = b[fields.sortBy];
            return fields.sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
          });
        }
        break;
      
      case 'limit':
        if (Array.isArray(data) && fields?.limit) {
          return data.slice(0, fields.limit);
        }
        break;
      
      case 'format':
        if (format && fields?.formatField) {
          return data.map((item: any) => ({
            ...item,
            [fields.formatField]: this.formatValue(item[fields.formatField], format)
          }));
        }
        break;
    }
    
    return data;
  }

  /**
   * Format value based on format specification
   */
  private formatValue(value: any, format: any): string {
    if (format.type === 'number') {
      return Number(value).toLocaleString(format.locale, {
        minimumFractionDigits: format.decimals || 0,
        maximumFractionDigits: format.decimals || 0
      });
    }
    
    if (format.type === 'currency') {
      return Number(value).toLocaleString(format.locale, {
        style: 'currency',
        currency: format.currency || 'USD'
      });
    }
    
    if (format.type === 'date') {
      return new Date(value).toLocaleDateString(format.locale, format.options);
    }
    
    return String(value);
  }

  /**
   * Get all active bindings
   */
  getAllBindings(): DataBinding[] {
    return Array.from(this.bindings.values());
  }

  /**
   * Get data flow information
   */
  getDataFlow(): DataFlow[] {
    return Array.from(this.dataFlow.values());
  }

  /**
   * Clear all bindings
   */
  clearAllBindings(): void {
    this.bindings.clear();
    this.dataFlow.clear();
  }

  /**
   * Export bindings configuration
   */
  exportBindings(): string {
    return JSON.stringify({
      bindings: Array.from(this.bindings.values()),
      dataFlow: Array.from(this.dataFlow.values())
    }, null, 2);
  }

  /**
   * Import bindings configuration
   */
  importBindings(config: string): boolean {
    try {
      const parsed = JSON.parse(config);
      
      if (parsed.bindings && Array.isArray(parsed.bindings)) {
        this.bindings.clear();
        parsed.bindings.forEach((binding: DataBinding) => {
          this.bindings.set(binding.id, binding);
        });
      }
      
      if (parsed.dataFlow && Array.isArray(parsed.dataFlow)) {
        this.dataFlow.clear();
        parsed.dataFlow.forEach((flow: DataFlow) => {
          this.dataFlow.set(flow.sourceWidget, flow);
        });
      }
      
      return true;
    } catch (error) {
      console.error('Failed to import bindings:', error);
      return false;
    }
  }
}
