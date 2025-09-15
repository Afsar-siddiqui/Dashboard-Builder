import { Injectable, Type } from '@angular/core';
import { GridsterItem } from 'angular-gridster2';

/**
 * Configuration interface for widget registration
 * Defines the structure and properties of a widget type
 */
export interface WidgetConfig {
  type: string;
  label: string;
  icon: string;
  defaultCols: number;
  defaultRows: number;
  component: Type<any>;
  defaultProperties: any;
  category: 'chart' | 'data' | 'ui' | 'layout';
}

/**
 * Instance interface for created widgets
 * Represents a specific widget instance with position and data
 */
export interface WidgetInstance {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  cols: number;
  rows: number;
  properties: any;
  data?: any;
}

/**
 * Service responsible for managing widget types and creating widget instances
 * 
 * This service acts as a factory for all dashboard widgets, providing:
 * - Widget registration and configuration
 * - Widget instance creation
 * - Sample data generation
 * - Property validation
 * - Widget categorization and management
 * 
 * @example
 * ```typescript
 * // Get all available widgets
 * const widgets = widgetFactory.getAllWidgets();
 * 
 * // Create a new bar chart widget
 * const barWidget = widgetFactory.createWidget('bar', { x: 0, y: 0 });
 * 
 * // Validate widget properties
 * const validation = widgetFactory.validateWidgetProperties('bar', properties);
 * ```
 */
@Injectable({
  providedIn: 'root'
})
export class WidgetFactoryService {
  /** Registry of all available widget types and their configurations */
  private widgetRegistry: Map<string, WidgetConfig> = new Map();

  /**
   * Initializes the service and registers all default widget types
   * Called automatically when the service is instantiated
   */
  constructor() {
    this.initializeDefaultWidgets();
  }

  /**
   * Registers all default widget types with their configurations
   * 
   * This method sets up the core widget library including:
   * - Chart widgets (bar, line, pie, donut, area, scatter, stacked, heatmap, gauge)
   * - Data widgets (table, KPI)
   * - UI widgets (link, filter, progress)
   * 
   * Each widget is configured with appropriate default properties,
   * dimensions, and styling options.
   * 
   * @private
   */
  private initializeDefaultWidgets() {
    // Chart Widgets
    this.registerWidget({
      type: 'bar',
      label: 'Bar Chart',
      icon: 'fas fa-chart-bar',
      defaultCols: 4,
      defaultRows: 3,
      component: null as any, // Will be set dynamically
      defaultProperties: {
        showAxisLabels: true,
        xAxisLabel: '',
        yAxisLabel: '',
        barStyle: 'rounded',
        barWidth: 60,
        yAxisStart: 0,
        yAxisEnd: null,
        seriesColors: ['#5470c6'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'line',
      label: 'Line Chart',
      icon: 'fas fa-chart-line',
      defaultCols: 4,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        showAxisLabels: true,
        xAxisLabel: '',
        yAxisLabel: '',
        lineStyle: 'solid',
        lineWidth: 3,
        smoothLines: true,
        showPoints: true,
        yAxisStart: 0,
        yAxisEnd: null,
        seriesColors: ['#5470c6'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'pie',
      label: 'Pie Chart',
      icon: 'fas fa-chart-pie',
      defaultCols: 3,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        showLegend: true,
        seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'donut',
      label: 'Donut Chart',
      icon: 'fas fa-circle-notch',
      defaultCols: 3,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        showLegend: true,
        innerRadius: 60,
        seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'area',
      label: 'Area Chart',
      icon: 'fas fa-chart-area',
      defaultCols: 4,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        showAxisLabels: true,
        xAxisLabel: '',
        yAxisLabel: '',
        lineStyle: 'solid',
        lineWidth: 3,
        smoothLines: true,
        showPoints: false,
        yAxisStart: 0,
        yAxisEnd: null,
        seriesColors: ['#5470c6'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'scatter',
      label: 'Scatter Plot',
      icon: 'fas fa-braille',
      defaultCols: 4,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        showAxisLabels: true,
        xAxisLabel: '',
        yAxisLabel: '',
        pointSize: 8,
        showPoints: true,
        showTrendLine: false,
        smoothLines: false,
        showGrid: true,
        yAxisStart: 0,
        yAxisEnd: null,
        seriesColors: ['#5470c6'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'stacked',
      label: 'Stacked Bar',
      icon: 'fas fa-chart-bar',
      defaultCols: 4,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        showAxisLabels: true,
        xAxisLabel: '',
        yAxisLabel: '',
        barStyle: 'rounded',
        barWidth: 60,
        yAxisStart: 0,
        yAxisEnd: null,
        seriesColors: ['#5470c6', '#91cc75', '#fac858'],
        chartTheme: 'default'
      },
      category: 'chart'
    });

    // Data Widgets
    this.registerWidget({
      type: 'table',
      label: 'Data Table',
      icon: 'fas fa-table',
      defaultCols: 6,
      defaultRows: 4,
      component: null as any,
      defaultProperties: {
        showHeaders: true,
        enablePagination: true,
        rowsPerPage: 10,
        enableSorting: true,
        enableColumnSelection: true,
        enableColumnReorder: true,
        title: 'Data Table'
      },
      category: 'data'
    });

    this.registerWidget({
      type: 'kpi',
      label: 'KPI Widget',
      icon: 'fas fa-tachometer-alt',
      defaultCols: 2,
      defaultRows: 2,
      component: null as any,
      defaultProperties: {
        showIcon: true,
        showTrend: true,
        showThreshold: true,
        icon: 'fas fa-chart-line',
        iconColor: '#007bff',
        backgroundColor: '#ffffff',
        textColor: '#333333',
        borderColor: '#e9ecef',
        borderRadius: 8,
        value: 0,
        prefix: '',
        suffix: '',
        decimalPlaces: 2,
        threshold: {
          warning: 70,
          critical: 90,
          colors: {
            normal: '#28a745',
            warning: '#ffc107',
            critical: '#dc3545'
          }
        }
      },
      category: 'data'
    });

    // UI Widgets
    this.registerWidget({
      type: 'link',
      label: 'Link Widget',
      icon: 'fas fa-link',
      defaultCols: 2,
      defaultRows: 2,
      component: null as any,
      defaultProperties: {
        title: 'Link Widget',
        url: 'https://example.com',
        description: 'Click to navigate to external application or website',
        icon: 'fas fa-external-link-alt',
        iconColor: '#007bff',
        backgroundColor: '#ffffff',
        textColor: '#333333',
        borderColor: '#e9ecef',
        borderRadius: 8,
        openInNewTab: true,
        showIcon: true,
        showDescription: true,
        linkType: 'external'
      },
      category: 'ui'
    });

    // Advanced Chart Widgets
    this.registerWidget({
      type: 'heatmap',
      label: 'Heatmap',
      icon: 'fas fa-th',
      defaultCols: 4,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        title: 'Heatmap',
        showAxisLabels: true,
        xAxisLabel: 'X Axis',
        yAxisLabel: 'Y Axis',
        colorScheme: 'viridis',
        showValues: true,
        showTooltip: true,
        cellSize: 20,
        borderRadius: 4,
        backgroundColor: '#ffffff'
      },
      category: 'chart'
    });

    this.registerWidget({
      type: 'gauge',
      label: 'Gauge',
      icon: 'fas fa-tachometer-alt',
      defaultCols: 3,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        title: 'Gauge',
        subtitle: '',
        min: 0,
        max: 100,
        threshold: {
          warning: 70,
          critical: 90
        },
        colors: {
          normal: '#28a745',
          warning: '#ffc107',
          critical: '#dc3545'
        },
        showValue: true,
        showThreshold: true,
        gaugeStyle: 'default',
        backgroundColor: '#ffffff',
        borderColor: '#e9ecef',
        borderRadius: 8
      },
      category: 'chart'
    });

    // Interactive Widgets
    this.registerWidget({
      type: 'filter',
      label: 'Filter Widget',
      icon: 'fas fa-filter',
      defaultCols: 2,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        title: 'Filter',
        filterType: 'dropdown',
        placeholder: 'Select options...',
        multiple: false,
        showCounts: true,
        defaultValue: '',
        options: [],
        backgroundColor: '#ffffff',
        borderColor: '#e9ecef',
        borderRadius: 8,
        textColor: '#333333'
      },
      category: 'ui'
    });

    this.registerWidget({
      type: 'progress',
      label: 'Progress Bars',
      icon: 'fas fa-tasks',
      defaultCols: 3,
      defaultRows: 3,
      component: null as any,
      defaultProperties: {
        title: 'Progress Bars',
        showValue: true,
        showPercentage: true,
        showLabel: true,
        showDescription: true,
        progressStyle: 'default',
        colorScheme: 'auto',
        customColor: '#007bff',
        threshold: {
          warning: 70,
          critical: 90
        },
        colors: {
          normal: '#28a745',
          warning: '#ffc107',
          critical: '#dc3545'
        },
        height: 20,
        borderRadius: 4,
        backgroundColor: '#ffffff',
        textColor: '#333333'
      },
      category: 'ui'
    });
  }

  /**
   * Registers a new widget type in the widget registry
   * 
   * @param config - The widget configuration object containing type, label, icon, dimensions, and properties
   * 
   * @example
   * ```typescript
   * widgetFactory.registerWidget({
   *   type: 'custom-chart',
   *   label: 'Custom Chart',
   *   icon: 'fas fa-chart-custom',
   *   defaultCols: 4,
   *   defaultRows: 3,
   *   component: CustomChartComponent,
   *   defaultProperties: { customProp: 'value' },
   *   category: 'chart'
   * });
   * ```
   */
  registerWidget(config: WidgetConfig): void {
    this.widgetRegistry.set(config.type, config);
  }

  /**
   * Retrieves the configuration for a specific widget type
   * 
   * @param type - The widget type identifier (e.g., 'bar', 'line', 'table')
   * @returns The widget configuration object or undefined if not found
   * 
   * @example
   * ```typescript
   * const barConfig = widgetFactory.getWidgetConfig('bar');
   * if (barConfig) {
   *   console.log('Bar chart default cols:', barConfig.defaultCols);
   * }
   * ```
   */
  getWidgetConfig(type: string): WidgetConfig | undefined {
    return this.widgetRegistry.get(type);
  }

  /**
   * Gets all registered widget configurations
   * 
   * @returns Array of all available widget configurations
   * 
   * @example
   * ```typescript
   * const allWidgets = widgetFactory.getAllWidgets();
   * allWidgets.forEach(widget => {
   *   console.log(`${widget.label}: ${widget.type}`);
   * });
   * ```
   */
  getAllWidgets(): WidgetConfig[] {
    return Array.from(this.widgetRegistry.values());
  }

  /**
   * Filters widgets by category
   * 
   * @param category - The category to filter by ('chart', 'data', 'ui', 'layout')
   * @returns Array of widgets belonging to the specified category
   * 
   * @example
   * ```typescript
   * const chartWidgets = widgetFactory.getWidgetsByCategory('chart');
   * // Returns: bar, line, pie, donut, area, scatter, stacked, heatmap, gauge
   * ```
   */
  getWidgetsByCategory(category: string): WidgetConfig[] {
    return this.getAllWidgets().filter(widget => widget.category === category);
  }

  /**
   * Creates a new widget instance with default properties and sample data
   * 
   * @param type - The widget type to create
   * @param position - Object containing x and y coordinates for widget placement
   * @returns A new WidgetInstance with unique ID, default properties, and sample data
   * @throws Error if the widget type is unknown
   * 
   * @example
   * ```typescript
   * const newWidget = widgetFactory.createWidget('bar', { x: 2, y: 1 });
   * console.log('New widget ID:', newWidget.id);
   * console.log('Position:', { x: newWidget.x, y: newWidget.y });
   * ```
   */
  createWidget(type: string, position: { x: number; y: number }): WidgetInstance {
    const config = this.getWidgetConfig(type);
    if (!config) {
      throw new Error(`Unknown widget type: ${type}`);
    }

    return {
      id: this.generateWidgetId(),
      type: type,
      label: config.label,
      x: position.x,
      y: position.y,
      cols: config.defaultCols,
      rows: config.defaultRows,
      properties: this.getDefaultPropertiesForType(type), //{ ...config.defaultProperties },
      data: this.getSampleData(type)
    };
  }

  /**
   * Generates a unique identifier for new widgets
   * 
   * @returns A unique string ID in format: widget_[timestamp]_[random]
   * 
   * @private
   * @example
   * // Returns: "widget_1703123456789_a1b2c3d4e"
   */
  private generateWidgetId(): string {
    return `widget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Provides sample data for different widget types
   * 
   * This method returns realistic sample data that demonstrates
   * the widget's capabilities and helps users understand how to
   * structure their own data.
   * 
   * @param type - The widget type to get sample data for
   * @returns Sample data appropriate for the widget type
   * 
   * @example
   * ```typescript
   * const sampleData = widgetFactory.getSampleData('bar');
   * // Returns monthly revenue data for bar charts
   * 
   * const tableData = widgetFactory.getSampleData('table');
   * // Returns employee data for tables
   * ```
   */
  public getSampleData(type: string): any {
    switch (type) {
      case 'bar':
      case 'line':
      case 'area':
      case 'stacked':
        return [
          { name: 'January', value: 12500 },
          { name: 'February', value: 18200 },
          { name: 'March', value: 15800 },
          { name: 'April', value: 22100 },
          { name: 'May', value: 25400 },
          { name: 'June', value: 28900 },
          { name: 'July', value: 31200 },
          { name: 'August', value: 29500 },
          { name: 'September', value: 27800 },
          { name: 'October', value: 33100 },
          { name: 'November', value: 35600 },
          { name: 'December', value: 38900 }
        ];
      case 'pie':
      case 'donut':
        return [
          { name: 'Mobile Apps', value: 42.5 },
          { name: 'Web Applications', value: 31.2 },
          { name: 'Desktop Software', value: 15.8 },
          { name: 'Cloud Services', value: 7.3 },
          { name: 'IoT Solutions', value: 3.2 }
        ];
      case 'scatter':
        return [
          { x: 65, y: 120, name: 'Marketing' },
          { x: 78, y: 180, name: 'Sales' },
          { x: 85, y: 220, name: 'Engineering' },
          { x: 45, y: 90, name: 'Support' },
          { x: 92, y: 280, name: 'Product' },
          { x: 55, y: 130, name: 'HR' },
          { x: 73, y: 195, name: 'Finance' },
          { x: 88, y: 260, name: 'Operations' },
          { x: 62, y: 145, name: 'Legal' },
          { x: 95, y: 310, name: 'Research' }
        ];
      case 'table':
        return [
          { id: 1, name: 'John Doe', email: 'john.doe@company.com', role: 'Admin', department: 'IT', salary: 85000, status: 'Active' },
          { id: 2, name: 'Jane Smith', email: 'jane.smith@company.com', role: 'Manager', department: 'Sales', salary: 75000, status: 'Active' },
          { id: 3, name: 'Bob Johnson', email: 'bob.johnson@company.com', role: 'Developer', department: 'Engineering', salary: 70000, status: 'Active' },
          { id: 4, name: 'Alice Brown', email: 'alice.brown@company.com', role: 'Designer', department: 'Design', salary: 65000, status: 'Active' },
          { id: 5, name: 'Charlie Wilson', email: 'charlie.wilson@company.com', role: 'Analyst', department: 'Finance', salary: 60000, status: 'Inactive' },
          { id: 6, name: 'Diana Davis', email: 'diana.davis@company.com', role: 'Developer', department: 'Engineering', salary: 72000, status: 'Active' },
          { id: 7, name: 'Ethan Miller', email: 'ethan.miller@company.com', role: 'Coordinator', department: 'Marketing', salary: 55000, status: 'Active' }
        ];
      case 'kpi':
        return [{
          value: 24750,
          diff: 15.8,
          trend: 'up',
          unit: '$',
          title: 'Monthly Revenue',
          previousValue: 21385
        }];
      case 'heatmap':
        return [
          { x: 'Monday', y: '00:00', value: 5 },
          { x: 'Monday', y: '04:00', value: 2 },
          { x: 'Monday', y: '08:00', value: 45 },
          { x: 'Monday', y: '12:00', value: 85 },
          { x: 'Monday', y: '16:00', value: 95 },
          { x: 'Monday', y: '20:00', value: 30 },
          { x: 'Tuesday', y: '00:00', value: 3 },
          { x: 'Tuesday', y: '04:00', value: 1 },
          { x: 'Tuesday', y: '08:00', value: 50 },
          { x: 'Tuesday', y: '12:00', value: 80 },
          { x: 'Tuesday', y: '16:00', value: 90 },
          { x: 'Tuesday', y: '20:00', value: 35 },
          { x: 'Wednesday', y: '00:00', value: 4 },
          { x: 'Wednesday', y: '04:00', value: 2 },
          { x: 'Wednesday', y: '08:00', value: 55 },
          { x: 'Wednesday', y: '12:00', value: 88 },
          { x: 'Wednesday', y: '16:00', value: 100 },
          { x: 'Wednesday', y: '20:00', value: 40 },
          { x: 'Thursday', y: '00:00', value: 6 },
          { x: 'Thursday', y: '04:00', value: 3 },
          { x: 'Thursday', y: '08:00', value: 48 },
          { x: 'Thursday', y: '12:00', value: 92 },
          { x: 'Thursday', y: '16:00', value: 88 },
          { x: 'Thursday', y: '20:00', value: 45 },
          { x: 'Friday', y: '00:00', value: 8 },
          { x: 'Friday', y: '04:00', value: 4 },
          { x: 'Friday', y: '08:00', value: 60 },
          { x: 'Friday', y: '12:00', value: 95 },
          { x: 'Friday', y: '16:00', value: 75 },
          { x: 'Friday', y: '20:00', value: 65 },
          { x: 'Saturday', y: '00:00', value: 12 },
          { x: 'Saturday', y: '04:00', value: 8 },
          { x: 'Saturday', y: '08:00', value: 25 },
          { x: 'Saturday', y: '12:00', value: 70 },
          { x: 'Saturday', y: '16:00', value: 85 },
          { x: 'Saturday', y: '20:00', value: 80 },
          { x: 'Sunday', y: '00:00', value: 15 },
          { x: 'Sunday', y: '04:00', value: 10 },
          { x: 'Sunday', y: '08:00', value: 20 },
          { x: 'Sunday', y: '12:00', value: 60 },
          { x: 'Sunday', y: '16:00', value: 75 },
          { x: 'Sunday', y: '20:00', value: 70 }
        ];
      case 'gauge':
        return [
          { value: 68, name: 'CPU Usage', unit: '%', max: 100, min: 0 },
          { value: 45, name: 'Memory', unit: 'GB', max: 64, min: 0 },
          { value: 82, name: 'Disk Space', unit: '%', max: 100, min: 0 }
        ];
       case 'filter':
         return [
           { value: 'product', label: 'Product Category', count: 45 },
           { value: 'region', label: 'North America', count: 38 },
           { value: 'region', label: 'Europe', count: 32 },
           { value: 'region', label: 'Asia Pacific', count: 28 },
           { value: 'status', label: 'Active', count: 85 },
           { value: 'status', label: 'Pending', count: 15 },
           { value: 'status', label: 'Inactive', count: 8 },
           { value: 'priority', label: 'High Priority', count: 22 },
           { value: 'priority', label: 'Medium Priority', count: 56 },
           { value: 'priority', label: 'Low Priority', count: 30 }
         ];
       case 'progress':
         return [
           { value: 85, max: 100, label: 'Project Alpha', description: 'Backend API Development - 85% Complete' },
           { value: 65, max: 100, label: 'Project Beta', description: 'Frontend UI Implementation - 65% Complete' },
         ];
       default:
         return [];
    }
  }

  /**
   * Validates widget properties against type-specific rules
   * 
   * Performs validation checks including:
   * - Required field validation
   * - Type-specific validation (e.g., axis ranges for charts)
   * - Business rule validation
   * 
   * @param type - The widget type to validate
   * @param properties - The properties object to validate
   * @returns Validation result with boolean validity and array of error messages
   * 
   * @example
   * ```typescript
   * const properties = { label: 'My Chart', yAxisStart: 100, yAxisEnd: 50 };
   * const validation = widgetFactory.validateWidgetProperties('bar', properties);
   * 
   * if (!validation.isValid) {
   *   console.log('Validation errors:', validation.errors);
   * }
   * ```
   */
  validateWidgetProperties(type: string, properties: any): { isValid: boolean; errors: string[] } {
    const config = this.getWidgetConfig(type);
    if (!config) {
      return { isValid: false, errors: ['Unknown widget type'] };
    }

    const errors: string[] = [];

    // Basic validation
    if (!properties.label || properties.label.trim() === '') {
      errors.push('Widget label is required');
    }

    // Type-specific validation
    switch (type) {
      case 'bar':
      case 'line':
      case 'area':
        if (properties.yAxisStart !== null && properties.yAxisEnd !== null) {
          if (properties.yAxisStart >= properties.yAxisEnd) {
            errors.push('Y-axis start must be less than Y-axis end');
          }
        }
        break;
      case 'kpi':
        if (properties.decimalPlaces < 0 || properties.decimalPlaces > 10) {
          errors.push('Decimal places must be between 0 and 10');
        }
        break;
      case 'link':
        if (!properties.url || properties.url.trim() === '') {
          errors.push('URL is required for link widget');
        }
        break;
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  /**
   * Gets all available widget categories
   * 
   * @returns Array of unique category names
   * 
   * @example
   * ```typescript
   * const categories = widgetFactory.getWidgetCategories();
   * // Returns: ['chart', 'data', 'ui', 'layout']
   * ```
   */
  getWidgetCategories(): string[] {
    const categories = new Set(this.getAllWidgets().map(widget => widget.category));
    return Array.from(categories);
  }

  /**
   * Gets the total count of registered widgets
   * 
   * @returns Number of available widget types
   * 
   * @example
   * ```typescript
   * const totalWidgets = widgetFactory.getWidgetCount();
   * console.log(`Total available widgets: ${totalWidgets}`);
   * ```
   */
  getWidgetCount(): number {
    return this.widgetRegistry.size;
  }


  /**
   * Gets default properties for a specific widget type
   * 
   * Returns a configuration object with sensible defaults for each widget type.
   * Includes chart-specific properties like colors, styles, and display options.
   * These defaults provide a good starting point for widget configuration.
   * 
   * @param type - The widget type to get defaults for
   * @returns Object containing default properties for the widget type
   */
  getDefaultPropertiesForType(type: string): any {
    switch (type) {
      case 'bar':
        return {
          showAxisLabels: true,
          xAxisLabel: '',
          yAxisLabel: '',
          barStyle: 'rounded',
          barWidth: 30,
          yAxisStart: 0,
          yAxisEnd: null,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
          chartTheme: 'default',
          enableMultiSeries: true,
          showLegend: true,
          stackSeries: false,
          enableSeriesGrouping: true,
          seriesSpacing: 2,
          enableDataLabels: false,
          enableTooltips: true,
          enableZoom: false,
          enableDrillDown: false
        };
      case 'stacked':
        return {
          showAxisLabels: true,
          xAxisLabel: '',
          yAxisLabel: '',
          barStyle: 'rounded',
          barWidth: 60,
          yAxisStart: 0,
          yAxisEnd: null,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
          chartTheme: 'default',
          enableMultiSeries: true,
          showLegend: true,
          stackSeries: true,
          enableSeriesGrouping: true,
          seriesSpacing: 0,
          enableDataLabels: false,
          enableTooltips: true,
          enableZoom: false,
          enableDrillDown: false,
          stackType: 'normal' // 'normal', '100%', 'expand'
        };
      case 'line':
        return {
          showAxisLabels: true,
          xAxisLabel: '',
          yAxisLabel: '',
          lineStyle: 'solid',
          lineWidth: 3,
          smoothLines: true,
          showPoints: true,
          yAxisStart: 0,
          yAxisEnd: null,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
          chartTheme: 'default',
          enableMultiSeries: true,
          showLegend: true,
          stackSeries: false,
          enableSeriesGrouping: true,
          enableDataLabels: false,
          enableTooltips: true,
          enableZoom: true,
          enableDrillDown: false,
          pointSize: 6,
          enableAreaFill: false,
          enableGridLines: true
        };
      case 'area':
        return {
          showAxisLabels: true,
          xAxisLabel: '',
          yAxisLabel: '',
          lineStyle: 'solid',
          lineWidth: 3,
          smoothLines: true,
          showPoints: false,
          yAxisStart: 0,
          yAxisEnd: null,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
          chartTheme: 'default',
          enableMultiSeries: true,
          showLegend: true,
          stackSeries: true,
          enableSeriesGrouping: true,
          enableDataLabels: false,
          enableTooltips: true,
          enableZoom: true,
          enableDrillDown: false,
          areaOpacity: 0.6,
          enableGridLines: true,
          fillMode: 'solid' // 'solid', 'gradient', 'pattern'
        };
      case 'scatter':
        return {
          showAxisLabels: true,
          xAxisLabel: '',
          yAxisLabel: '',
          pointSize: 8,
          showPoints: true,
          showTrendLine: false,
          smoothLines: false,
          showGrid: true,
          yAxisStart: 0,
          yAxisEnd: null,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
          chartTheme: 'default',
          enableMultiSeries: true,
          showLegend: true,
          stackSeries: false,
          enableSeriesGrouping: true,
          enableDataLabels: false,
          enableTooltips: true,
          enableZoom: true,
          enableDrillDown: false,
          pointShape: 'circle', // 'circle', 'square', 'triangle', 'diamond'
          enableBubbleSize: false,
          bubbleSizeField: '',
          enableTrendAnalysis: false
        };
      case 'pie':
        return {
          showAxisLabels: false,
          innerRadius: 0,
          showLabels: true,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272'],
          chartTheme: 'default'
        };
      case 'donut':
        return {
          showAxisLabels: false,
          innerRadius: 40,
          showLabels: true,
          seriesColors: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272'],
          chartTheme: 'default'
        };
      case 'table':
        return {
          showHeaders: true,
          enablePagination: true,
          rowsPerPage: 10,
          enableSorting: true,
          enableColumnSelection: true,
          enableColumnReorder: true
        };
      case 'kpi':
        return {
          format: 'number',
          decimalPlaces: 2,
          prefix: '',
          suffix: '',
          icon: 'fas fa-chart-line',
          iconPosition: 'left',
          iconColor: '#007bff',
          iconSize: 24,
          valueColor: '#333',
          titleColor: '#666',
          diffColor: '#28a745',
          backgroundColor: '#ffffff',
          borderColor: '#e9ecef',
          borderRadius: 8,
          showTrend: true,
          showThresholds: false,
          thresholdWarning: null,
          thresholdCritical: null
        };
      case 'table':
        return {
          showHeaders: true,
          enablePagination: true,
          rowsPerPage: 10,
          enableSorting: true,
          enableColumnSelection: true,
          enableColumnReorder: true,
          title: 'Data Table'
        };
      case 'link':
        return {
          title: 'Link Widget',
          url: 'https://example.com',
          description: 'Click to navigate to external application or website',
          icon: 'fas fa-external-link-alt',
          iconColor: '#007bff',
          backgroundColor: '#ffffff',
          textColor: '#333333',
          borderColor: '#e9ecef',
          borderRadius: 8,
          openInNewTab: true,
          showIcon: true,
          showDescription: true,
          linkType: 'external'
        };
      case 'heatmap':
        return {
          showAxisLabels: true,
          xAxisLabel: 'X Axis',
          yAxisLabel: 'Y Axis',
          colorScheme: 'viridis',
          showValues: true,
          showTooltip: true,
          cellSize: 20,
          borderRadius: 4,
          backgroundColor: '#ffffff'
        };
      case 'gauge':
        return {
          title: 'Gauge',
          subtitle: '',
          min: 0,
          max: 100,
          threshold: {
            warning: 70,
            critical: 90
          },
          colors: {
            normal: '#28a745',
            warning: '#ffc107',
            critical: '#dc3545'
          },
          showValue: true,
          showThreshold: true,
          gaugeStyle: 'default',
          backgroundColor: '#ffffff',
          borderColor: '#e9ecef',
          borderRadius: 8
        };
      case 'filter':
        return {
          title: 'Filter',
          filterType: 'dropdown',
          placeholder: 'Select options...',
          multiple: false,
          showCounts: true,
          defaultValue: '',
          options: [],
        };
      case 'progress':
        return {
          title: 'Progress Bars',
          progressType: 'bar',
          progressStyle: 'default',
          progressColor: '#007bff',
          progressBackgroundColor: '#e9ecef',
          progressBorderRadius: 8,
          valueField: '',
          maxValueField: '',
          labelField: '',
          showValue: true,
          showPercentage: true,
          showLabel: true,
          showDescription: true,
          colorScheme: 'auto',
          customColor: '#007bff',
          threshold: {
            warning: 70,
            critical: 90
          },
          colors: {
            normal: '#28a745',
            warning: '#ffc107',
            critical: '#dc3545'
          },
          height: 20,
          borderRadius: 4,
          backgroundColor: '#ffffff',
          textColor: '#333333',
          descriptionField: ''
        };
      default:
        return {};
    }
  }

} 








