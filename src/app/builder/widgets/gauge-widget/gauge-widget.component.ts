import { Component, Input, OnInit, OnChanges, OnDestroy, AfterViewInit, SimpleChanges, ElementRef, ViewChild } from '@angular/core';
import { Subscription } from 'rxjs';
import * as echarts from 'echarts';
import { DatabaseService } from '../../../core/database.service';
import { ApiService } from '../../../core/api.service';
import { RealTimeDataService } from '../../../core/real-time-data.service';

export interface GaugeData {
  value: number;
  name: string;
  unit?: string;
}

export interface GaugeWidgetConfig {
  title: string;
  subtitle: string;
  min: number;
  max: number;
  threshold: {
    warning: number;
    critical: number;
  };
  colors: {
    normal: string;
    warning: string;
    critical: string;
  };
  showValue: boolean;
  showThreshold: boolean;
  gaugeStyle: 'default' | 'progress' | 'speedometer';
  backgroundColor: string;
  borderColor: string;
  borderRadius: number;
}

@Component({
  selector: 'app-gauge-widget',
  templateUrl: './gauge-widget.component.html',
  styleUrls: ['./gauge-widget.component.css']
})
export class GaugeWidgetComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() data: GaugeData[] = [];
  @Input() widget: any;
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;

  private chart: echarts.ECharts | null = null;
  private dataSubscription?: Subscription;
  private lastWidgetHash: string = '';
  private resizeObserver: ResizeObserver | null = null;
  private isDestroyed = false;
  private resizeTimeout: any = null;
  private defaultConfig: GaugeWidgetConfig = {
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

  constructor(
    private databaseService: DatabaseService,
    private apiService: ApiService,
    private realTimeDataService: RealTimeDataService
  ) {}

  ngOnInit(): void {
    this.debugWidgetState();
    this.initializeChart();
    //this.processData();
    this.setupRealTimeData();
    window.addEventListener('resize', () => this.onResize());
  }

  ngAfterViewInit(): void {
    this.setupResizeObserver();
  }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('Gauge Widget: ngOnChanges called with:', changes);
    
    if (changes['data']) {
      console.log('Gauge Widget: Data changed');
      this.processData();
    }
    
    if (changes['widget']) {
      // Always update chart when widget changes (for property changes)
      this.updateChart();
    }
  }

  /**
   * Check if data binding configuration has changed
   */
  private hasDataBindingChanged(previousWidget: any, currentWidget: any): boolean {
    if (!previousWidget || !currentWidget) {
      return true; // If either is null, consider it changed
    }
    
    // Check if only UI properties changed (not data binding)
    if (this.onlyUIPropertiesChanged(previousWidget, currentWidget)) {
      console.log('Gauge Widget: Only UI properties changed, skipping data processing');
      return false;
    }
    
    const prevDataBinding = previousWidget.dataBinding;
    const currDataBinding = currentWidget.dataBinding;
    
    if (!prevDataBinding && !currDataBinding) {
      return false; // No data binding in either, no change
    }
    
    if (!prevDataBinding || !currDataBinding) {
      return true; // One has data binding, other doesn't, changed
    }
    
    // Check if data source type changed
    if (prevDataBinding.dataSourceType !== currDataBinding.dataSourceType) {
      return true;
    }
    
    // Check if data source ID changed
    if (prevDataBinding.dataSourceId !== currDataBinding.dataSourceId) {
      return true;
    }
    
    // Check if binding config changed
    if (JSON.stringify(prevDataBinding.bindingConfig) !== JSON.stringify(currDataBinding.bindingConfig)) {
      return true;
    }
    
    return false; // No significant changes to data binding
  }

  /**
   * Check if only UI properties changed (not data binding related)
   */
  private onlyUIPropertiesChanged(previousWidget: any, currentWidget: any): boolean {
    if (!previousWidget || !currentWidget) {
      return false;
    }

    const prevProps = previousWidget.properties || {};
    const currProps = currentWidget.properties || {};

    // List of UI-only properties that don't require data processing
    const uiOnlyProperties = [
      'title',
      'subtitle',
      'min',
      'max',
      'threshold',
      'colors',
      'showValue',
      'showThreshold',
      'gaugeStyle',
      'backgroundColor',
      'borderColor',
      'borderRadius',
      'valueField',
      'nameField',
      'customUnit',
      'unitField'
    ];

    // Check if only UI properties changed
    for (const prop of uiOnlyProperties) {
      if (JSON.stringify(prevProps[prop]) !== JSON.stringify(currProps[prop])) {
        // Check if data binding is the same
        const prevDataBinding = previousWidget.dataBinding;
        const currDataBinding = currentWidget.dataBinding;
        
        if (JSON.stringify(prevDataBinding) === JSON.stringify(currDataBinding)) {
          return true; // Only UI properties changed, data binding is the same
        }
      }
    }

    return false;
  }

  private initializeChart(): void {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      // Add delay to ensure container is properly sized
      setTimeout(() => {
        if (this.chartContainer && this.chartContainer.nativeElement) {
          const container = this.chartContainer.nativeElement;
          console.log('Gauge Widget: Initializing chart with container size:', {
            width: container.offsetWidth,
            height: container.offsetHeight
          });
          
          this.chart = echarts.init(container);
          this.chart.setOption(this.getChartOption());
          
          // Resize chart to ensure proper sizing
          setTimeout(() => {
            if (this.chart) {
              this.chart.resize();
            }
          }, 100);
        }
      }, 100);
    }
  }

  private updateChart(): void {
    if (this.chart) {
      this.chart.setOption(this.getChartOption());
    }
  }

  private getChartOption(): echarts.EChartsOption {
    // Merge default config with widget properties
    const config = { 
      ...this.defaultConfig, 
      ...this.widget?.properties
    };
    
    console.log('Gauge Widget: Using config:', config);
    
    const value = this.data[0]?.value || 0;
    const name = this.data[0]?.name || config.nameField || 'Value';
    const unit = this.data[0]?.unit || config.customUnit || '';

    // Get container dimensions for responsive sizing
    const container = this.chartContainer?.nativeElement;
    const containerWidth = container?.offsetWidth || 300;
    const containerHeight = container?.offsetHeight || 300;
    
    // Calculate responsive radius based on container size
    const minDimension = Math.min(containerWidth, containerHeight);
    // Reduce radius significantly to ensure edge labels are visible
    // Account for padding and label space
    const availableSpace = minDimension - 40; // Account for padding
    const responsiveRadius = Math.max(45, Math.min(70, (availableSpace / 6))) + '%';
    
    // Calculate responsive font sizes
    const baseFontSize = Math.max(10, Math.min(18, minDimension / 25));
    const titleFontSize = Math.max(12, Math.min(20, minDimension / 18));
    const detailFontSize = Math.max(14, Math.min(28, minDimension / 15));
    
    console.log('Gauge Widget: Responsive sizing:', {
      containerWidth,
      containerHeight,
      minDimension,
      responsiveRadius,
      baseFontSize,
      titleFontSize,
      detailFontSize
    });

    // Ensure threshold object exists
    const threshold = config.threshold || { warning: 70, critical: 90 };
    const colors = config.colors || { 
      normal: '#28a745', 
      warning: '#ffc107', 
      critical: '#dc3545' 
    };
    
    // Determine color based on threshold
    let color = colors.normal;
    if (config.showThreshold) {
      if (value >= threshold.critical) {
        color = colors.critical;
      } else if (value >= threshold.warning) {
        color = colors.warning;
      }
    }

    const option: echarts.EChartsOption = {
      title: {
        text: config.title,
        subtext: config.subtitle,
        left: 'center',
        top: 20,
        textStyle: {
          color: '#333',
          fontSize: titleFontSize,
          fontWeight: 'bold'
        },
        subtextStyle: {
          color: '#666',
          fontSize: baseFontSize
        }
      },
      tooltip: {
        formatter: `${name}: {c}${unit}`,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        textStyle: {
          color: '#fff',
          fontSize: 14
        }
      },
      series: [{
        name: name,
        type: 'gauge',
        center: ['50%', '55%'],
        radius: responsiveRadius,
        min: config.min,
        max: config.max,
        detail: {
          formatter: config.showValue ? `{value}${unit}` : '',
          fontSize: detailFontSize,
          fontWeight: 'bold',
          color: color,
          offsetCenter: [0, '20%']
        },
        data: [{
          value: value,
          name: name
        }],
        axisLine: {
          lineStyle: {
            width: 25,
            color: this.getThresholdColors(threshold, colors, config)
          }
        },
        pointer: {
          itemStyle: {
            color: color
          },
          length: '80%',
          width: 8
        },
        axisTick: {
          distance: -25,
          length: 8,
          lineStyle: {
            color: '#fff',
            width: 2
          }
        },
        splitLine: {
          distance: -25,
          length: 20,
          lineStyle: {
            color: '#fff',
            width: 4
          }
        },
        axisLabel: {
          color: '#333',
          distance: -40,
          fontSize: baseFontSize,
          fontWeight: 'bold'
        },
        title: {
          offsetCenter: [0, '-30%'],
          fontSize: baseFontSize + 2,
          color: '#666',
          fontWeight: 'bold'
        }
      }],
      backgroundColor: config.backgroundColor
    };

    // Apply gauge style variations
    if (config.gaugeStyle === 'progress') {
      (option.series as any)[0].startAngle = 180;
      (option.series as any)[0].endAngle = 0;
    } else if (config.gaugeStyle === 'speedometer') {
      (option.series as any)[0].startAngle = 200;
      (option.series as any)[0].endAngle = -20;
    } else {
      // Default full circle
      (option.series as any)[0].startAngle = 200;
      (option.series as any)[0].endAngle = -20;
    }

    return option;
  }

  private getThresholdColors(threshold: any, colors: any, config: any): Array<[number, string]> {
    if (!config.showThreshold) {
      return [[1, colors.normal]];
    }

    const warningPercent = threshold.warning / config.max;
    const criticalPercent = threshold.critical / config.max;

    return [
      [warningPercent, colors.normal],
      [criticalPercent, colors.warning],
      [1, colors.critical]
    ];
  }

  /**
   * Main data processing method - routes to specific data fetching methods
   */
  private processData(): void {

    if (!this.widget?.dataBinding) {
      console.log('Gauge Widget: No data binding found, using provided data or generating sample data');
      this.processGaugeData();
      return;
    }

    const dataSourceType = this.widget.dataBinding.dataSourceType;
    console.log('Gauge Widget: Data source type:', dataSourceType);

    switch (dataSourceType) {
      case 'database':
        this.getDataFromDatabase();
        break;
      case 'api':
        this.getDataFromApi();
        break;
      case 'file':
        this.processFileData();
        break;
      case 'computed':
        this.processComputedData();
        break;
      default:
        console.log('Gauge Widget: Unknown data source type, using provided data');
        this.processGaugeData();
    }
  }

  /**
   * Process gauge data and update chart
   */
  private processGaugeData(): void {
    console.log('Gauge Widget: Processing gauge data...', this.data);
    
    if (!this.data || this.data.length === 0) {
      console.log('Gauge Widget: No data available, generating sample data');
      this.generateSampleData();
    } else {
      console.log('Gauge Widget: Using provided data');
      this.updateChart();
    }
  }

  /**
   * Fetch data from database
   */
  private getDataFromDatabase(): void {
    console.log('Gauge Widget: Fetching data from database...');
    
    if (!this.widget.dataBinding) {
      console.error('Gauge Widget: Missing data binding configuration');
      this.generateSampleData();
      return;
    }

    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig?.dataSource?.storedQueryId;
    
    if (!queryId) {
      console.error('Gauge Widget: Missing query ID');
      this.generateSampleData();
      return;
    }

    this.databaseService.executeQueryById(queryId).subscribe({
      next: (result: any) => {
        console.log('Gauge Widget: Database query result:', result);
        if (result && result.data && Array.isArray(result.data) && result.data.length > 0) {
          this.data = this.transformToGaugeData(result.data);
          this.processGaugeData();
        } else {
          console.warn('Gauge Widget: No data returned from database query');
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Gauge Widget: Database query error:', error);
        this.generateSampleData();
      }
    });
  }

  /**
   * Fetch data from API
   */
  private getDataFromApi(): void {
    console.log('Gauge Widget: Fetching data from API...');
    
    if (!this.widget.dataBinding) {
      console.error('Gauge Widget: Missing data binding configuration');
      this.generateSampleData();
      return;
    }

    const dataBinding = this.widget.dataBinding;
    const endpointId = dataBinding.dataSourceId;
    
    if (!endpointId) {
      console.error('Gauge Widget: Missing API endpoint ID');
      this.generateSampleData();
      return;
    }

    this.apiService.executeRequest(endpointId).subscribe({
      next: (result: any) => {
        console.log('Gauge Widget: API response:', result);
        if (result && result.success && result.data && Array.isArray(result.data) && result.data.length > 0) {
          this.data = this.transformToGaugeData(result.data);
          this.processGaugeData();
        } else {
          console.warn('Gauge Widget: Invalid API response format');
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Gauge Widget: API request error:', error);
        this.generateSampleData();
      }
    });
  }

  /**
   * Process file data
   */
  private processFileData(): void {
    console.log('Gauge Widget: Processing file data...');
    
    if (this.widget.data && Array.isArray(this.widget.data) && this.widget.data.length > 0) {
      this.data = this.transformToGaugeData(this.widget.data);
      this.processGaugeData();
    } else {
      console.warn('Gauge Widget: Invalid file data format');
      this.generateSampleData();
    }
  }

  /**
   * Process computed data
   */
  private processComputedData(): void {
    console.log('Gauge Widget: Processing computed data...');
    
    if (this.widget.data && Array.isArray(this.widget.data) && this.widget.data.length > 0) {
      this.data = this.transformToGaugeData(this.widget.data);
      this.processGaugeData();
    } else {
      console.warn('Gauge Widget: Invalid computed data format');
      this.generateSampleData();
    }
  }

  /**
   * Transform raw data to GaugeData format
   */
  private transformToGaugeData(rawData: any[]): GaugeData[] {
    console.log('Gauge Widget: Transforming data to gauge format...', rawData);
    
    if (!rawData || rawData.length === 0) {
      return [];
    }

    try {
      // Get the first row of data
      const firstRow = rawData[0];
      
      // Get field mappings from widget properties
      const valueField = this.widget?.properties?.valueField || 'value';
      const nameField = this.widget?.properties?.nameField || 'name';
      const unitField = this.widget?.properties?.unitField || 'unit';
      const customUnit = this.widget?.properties?.customUnit || '';
      
      console.log('Gauge Widget: Field mappings:', {
        valueField,
        nameField,
        unitField,
        customUnit
      });
      
      // Extract value - try to parse as number
      let value = firstRow[valueField];
      if (typeof value === 'string') {
        value = parseFloat(value);
      }
      if (isNaN(value)) {
        console.warn(`Gauge Widget: Invalid value for field '${valueField}':`, firstRow[valueField]);
        value = 0;
      }
      
      // Extract name
      const name = firstRow[nameField] || nameField || 'Gauge Value';
      
      // Extract unit - prioritize customUnit, then unitField, then empty string
      let unit = '';
      if (customUnit) {
        unit = customUnit;
      } else if (unitField && firstRow[unitField]) {
        unit = firstRow[unitField];
      }

      const gaugeData: GaugeData = {
        value: value,
        name: name,
        unit: unit
      };

      console.log('Gauge Widget: Transformed data:', gaugeData);
      return [gaugeData];
      
    } catch (error) {
      console.error('Gauge Widget: Error transforming data:', error);
      return this.generateSampleGaugeData();
    }
  }

  /**
   * Generate sample data for fallback
   */
  private generateSampleData(): void {
    console.log('Gauge Widget: Generating sample data...');
    this.data = this.generateSampleGaugeData();
    this.processGaugeData();
  }

  /**
   * Generate sample gauge data
   */
  private generateSampleGaugeData(): GaugeData[] {
    const customUnit = this.widget?.properties?.customUnit || '%';
    const sampleData: GaugeData[] = [
      {
        value: Math.floor(Math.random() * 100),
        name: 'Sample Gauge',
        unit: customUnit
      }
    ];
    
    console.log('Gauge Widget: Generated sample data:', sampleData);
    return sampleData;
  }

  /**
   * Setup real-time data subscription
   */
  private setupRealTimeData(): void {
    console.log('Gauge Widget: Setting up real-time data subscription...');
    
    this.dataSubscription = this.realTimeDataService.dataUpdates$.subscribe({
      next: (update: any) => {
        console.log('Gauge Widget: Real-time data update received:', update);
        
        // Check if this update is relevant to this widget
        if (this.isRelevantUpdate(update)) {
          console.log('Gauge Widget: Processing real-time update...');
          this.refreshData();
        }
      },
      error: (error: any) => {
        console.error('Gauge Widget: Real-time data subscription error:', error);
      }
    });
  }

  /**
   * Check if a real-time update is relevant to this widget
   */
  private isRelevantUpdate(update: any): boolean {
    // Check if the update matches this widget's data source
    if (this.widget?.dataBinding?.dataSourceType === 'database' && 
        update.connectionId === this.widget.dataBinding.databaseConnectionId) {
      return true;
    }
    
    if (this.widget?.dataBinding?.dataSourceType === 'api' && 
        update.endpoint === this.widget.dataBinding.apiEndpoint) {
      return true;
    }
    
    return false;
  }

  /**
   * Refresh data from source
   */
  public refreshData(): void {
    console.log('Gauge Widget: Refreshing data...');
    this.processData();
  }

  /**
   * Debug widget state
   */
  private debugWidgetState(): void {
    console.log('Gauge Widget: Current state:', {
      data: this.data,
      widget: this.widget,
      dataBinding: this.widget?.dataBinding,
      chartContainer: this.chartContainer?.nativeElement
    });
  }

  onResize(): void {
    if (this.chart) {
      console.log('Gauge Widget: Resizing chart...');
      // Update chart with new responsive sizing
      this.chart.setOption(this.getChartOption());
      this.chart.resize();
    }
  }

  private setupResizeObserver(): void {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.chart && !this.isDestroyed) {
          // Check if container has valid dimensions before resizing
          if (this.hasValidDimensions()) {
            try {
              this.debouncedResize();
            } catch (error) {
              console.warn('Gauge chart resize failed:', error);
            }
          }
        }
      });
      this.resizeObserver.observe(this.chartContainer.nativeElement);
    }
  }

  private hasValidDimensions(): boolean {
    if (!this.chartContainer || !this.chartContainer.nativeElement) {
      return false;
    }
    
    const element = this.chartContainer.nativeElement;
    const rect = element.getBoundingClientRect();
    
    return rect.width > 0 && rect.height > 0;
  }

  private debouncedResize(): void {
    if (this.resizeTimeout) {
      clearTimeout(this.resizeTimeout);
    }
    
    this.resizeTimeout = setTimeout(() => {
      if (this.chart && !this.isDestroyed && this.hasValidDimensions()) {
        try {
          console.log('Gauge Widget: Debounced resize triggered');
          // Update chart with new responsive sizing
          this.chart.setOption(this.getChartOption());
          this.chart.resize();
        } catch (error) {
          console.warn('Gauge chart resize failed:', error);
        }
      }
    }, 100);
  }

  /**
   * Handle widget resize from parent component
   */
  onWidgetResize(): void {
    setTimeout(() => {
      this.onResize();
    }, 100);
  }

  /**
   * Handle property changes from the properties panel
   */
  onPropertyChange(): void {
    console.log('Gauge Widget: Property change detected, updating chart...');
    console.log('Gauge Widget: Current widget properties:', this.widget);
    this.updateChart();
  }

  /**
   * Force update the chart (can be called from parent component)
   */
  public forceUpdate(): void {
    console.log('Gauge Widget: Force update called');
    this.updateChart();
  }


  ngOnDestroy(): void {
    this.isDestroyed = true;
    
    if (this.dataSubscription) {
      this.dataSubscription.unsubscribe();
    }
    
    if (this.resizeTimeout) {
      clearTimeout(this.resizeTimeout);
      this.resizeTimeout = null;
    }
    
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    
    if (this.chart) {
      this.chart.dispose();
    }
    
    window.removeEventListener('resize', () => this.onResize());
  }
}
