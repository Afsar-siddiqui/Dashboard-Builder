import { Component, Input, OnInit, OnChanges, OnDestroy, AfterViewInit, ViewChild, ElementRef, SimpleChanges } from '@angular/core';
import * as echarts from 'echarts';
import { DatabaseService } from 'src/app/core/database.service';
import { ApiService } from 'src/app/core/api.service';
import { RealTimeDataService } from 'src/app/core/real-time-data.service';
import { Subscription } from 'rxjs';

export interface HeatmapData {
  x: string;
  y: string;
  value: number;
}

export interface HeatmapWidgetConfig {
  showAxisLabels: boolean;
  xAxisLabel: string;
  yAxisLabel: string;
  colorScheme: string;
  showValues: boolean;
  showTooltip: boolean;
  cellSize: number;
  borderRadius: number;
  backgroundColor: string;
  title: string;
}

@Component({
  selector: 'app-heatmap-widget',
  templateUrl: './heatmap-widget.component.html',
  styleUrls: ['./heatmap-widget.component.css']
})
export class HeatmapWidgetComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() data: HeatmapData[] = [];
  @Input() widget: any;
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;

  private chart: echarts.ECharts | null = null;
  private dataSubscription?: Subscription;
  private lastWidgetHash: string = '';
  private resizeObserver: ResizeObserver | null = null;
  private isDestroyed = false;
  private resizeTimeout: any = null;
  private defaultConfig: HeatmapWidgetConfig = {
    showAxisLabels: true,
    xAxisLabel: 'X Axis',
    yAxisLabel: 'Y Axis',
    colorScheme: 'viridis',
    showValues: true,
    showTooltip: true,
    cellSize: 20,
    borderRadius: 4,
    backgroundColor: '#ffffff',
    title: 'Heatmap'
  };

  constructor(
    private databaseService: DatabaseService,
    private apiService: ApiService,
    private realTimeDataService: RealTimeDataService
  ) {}

  ngOnInit(): void {
    console.log('Heatmap widget initialized');
    this.debugWidgetState();
    this.initializeChart();
    this.processData();
    this.setupRealTimeData();
    
    // Add resize listener
    window.addEventListener('resize', () => this.onResize());
    
    // Start property change detection
    this.startPropertyChangeDetection();
  }

  ngAfterViewInit(): void {
    this.setupResizeObserver();
  }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('Heatmap widget changes detected:', changes);
    if (changes['data'] || changes['widget']) {
      this.processData();
    }
  }

  private initializeChart(): void {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      console.log('Initializing heatmap chart');
      
      // Dispose existing chart if any
      if (this.chart) {
        try {
          this.chart.dispose();
        } catch (error) {
          console.log('Chart was already disposed');
        }
        this.chart = null;
      }
      
      // Add a small delay to ensure container is properly sized
      setTimeout(() => {
        if (this.chartContainer && this.chartContainer.nativeElement) {
          const container = this.chartContainer.nativeElement;
          console.log('Heatmap Widget: Initializing chart with container size:', {
            width: container.offsetWidth,
            height: container.offsetHeight
          });
          
          try {
            this.chart = echarts.init(container);
            const chartOption = this.getChartOption();
            console.log('Chart option:', chartOption);
            this.chart.setOption(chartOption);
            
            // Resize after initialization
            setTimeout(() => {
              if (this.chart && !this.isChartDisposed()) {
                this.chart.resize();
              }
            }, 100);
          } catch (error) {
            console.error('Error initializing chart:', error);
            this.chart = null;
          }
        }
      }, 100);
    } else {
      console.error('Chart container not found');
    }
  }

  private updateChart(): void {
    if (this.chart && !this.isChartDisposed()) {
      console.log('Updating heatmap chart');
      const chartOption = this.getChartOption();
      console.log('Updated chart option:', chartOption);
      this.chart.setOption(chartOption);
    } else {
      console.warn('Chart not initialized or disposed, attempting to initialize...');
      this.initializeChart();
    }
  }

  /**
   * Main data processing method - handles different data source types
   */
  processData(): void {
    console.log('Processing heatmap widget:', this.widget);
    console.log('Current data:', this.data);
    
    if (this.widget && this.widget.dataBinding) {
      const dataBinding = this.widget.dataBinding;
      
      if (dataBinding.dataSourceType === 'database') {
        this.getDataFromDatabase();
        return; // Exit early, processData will be called again after data is fetched
      } else if (dataBinding.dataSourceType === 'api') {
        this.getDataFromApi();
        return; // Exit early, processData will be called again after data is fetched
      } else if (dataBinding.dataSourceType === 'file') {
        this.processFileData();
      } else if (dataBinding.dataSourceType === 'computed') {
        this.processComputedData();
      } else {
        this.generateSampleData();
      }
    } else if (!this.data || this.data.length === 0) {
      console.log('No data available, generating sample data');
      this.generateSampleData();
    }

    // Process the data and update chart
    this.processHeatmapData();
  }

  /**
   * Process raw data into heatmap format
   */
  processHeatmapData(): void {
    if (this.data && this.data.length > 0) {
      // Data is already in heatmap format, just update the chart
      this.updateChart();
    } else {
      this.generateSampleData();
    }
  }

  /**
   * Fetch data from database
   */
  getDataFromDatabase(): void {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig.dataSource.storedQueryId;
    
    this.databaseService.executeQueryById(queryId).subscribe({
      next: (data) => {
        if (data && data.data.length > 0) {
          this.data = this.transformToHeatmapData(data.data);
          this.processHeatmapData();
        } else {
          this.generateSampleData();
        }
      },
      error: (error) => {
        console.error('Error fetching heatmap data from database:', error);
        this.generateSampleData();
      }
    });
  }

  /**
   * Fetch data from API
   */
  getDataFromApi(): void {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const endpointId = dataBinding.dataSourceId;
    
    this.apiService.executeRequest(endpointId).subscribe({
      next: (response: any) => {
        if (response.success && response.data && response.data.length > 0) {
          this.data = this.transformToHeatmapData(response.data);
          this.processHeatmapData();
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Error fetching heatmap data from API:', error);
        this.generateSampleData();
      }
    });
  }

  /**
   * Process file data
   */
  processFileData(): void {
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.transformToHeatmapData(this.widget.data);
      this.processHeatmapData();
    } else {
      this.generateSampleData();
    }
  }

  /**
   * Process computed data
   */
  processComputedData(): void {
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.transformToHeatmapData(this.widget.data);
      this.processHeatmapData();
    } else {
      this.generateSampleData();
    }
  }

  /**
   * Transform raw data to heatmap format
   */
  transformToHeatmapData(rawData: any[]): HeatmapData[] {
    if (!rawData || rawData.length === 0) {
      return [];
    }

    // Check if data is already in heatmap format
    const firstItem = rawData[0];
    if (firstItem.x !== undefined && firstItem.y !== undefined && firstItem.value !== undefined) {
      return rawData as HeatmapData[];
    }

    // Transform tabular data to heatmap format
    // This assumes the data has at least 3 columns: x, y, and value
    const columns = Object.keys(firstItem);
    if (columns.length < 3) {
      console.warn('Insufficient columns for heatmap transformation');
      return this.generateSampleHeatmapData();
    }

    const xColumn = columns[0];
    const yColumn = columns[1];
    const valueColumn = columns[2];

    return rawData.map(item => ({
      x: String(item[xColumn]),
      y: String(item[yColumn]),
      value: Number(item[valueColumn]) || 0
    }));
  }

  /**
   * Generate sample data for demonstration
   */
  generateSampleData(): void {
    this.data = this.generateSampleHeatmapData();
    this.processHeatmapData();
  }

  /**
   * Generate sample heatmap data
   */
  generateSampleHeatmapData(): HeatmapData[] {
    const categories = ['Category A', 'Category B', 'Category C', 'Category D', 'Category E'];
    const subcategories = ['Sub 1', 'Sub 2', 'Sub 3', 'Sub 4', 'Sub 5'];
    const data: HeatmapData[] = [];

    categories.forEach(category => {
      subcategories.forEach(subcategory => {
        data.push({
          x: category,
          y: subcategory,
          value: Math.floor(Math.random() * 100)
        });
      });
    });

    return data;
  }

  /**
   * Get empty chart option when no data is available
   */
  private getEmptyChartOption(config: HeatmapWidgetConfig): echarts.EChartsOption {
    // Get container dimensions for responsive sizing
    const container = this.chartContainer?.nativeElement;
    const containerWidth = container?.offsetWidth || 400;
    const containerHeight = container?.offsetHeight || 300;
    
    // Calculate responsive grid dimensions
    const responsiveTop = Math.max(60, Math.min(100, containerHeight * 0.15));
    const responsiveBottom = Math.max(80, Math.min(120, containerHeight * 0.25));
    const responsiveLeft = Math.max(80, Math.min(120, containerWidth * 0.2));
    const responsiveRight = Math.max(50, Math.min(80, containerWidth * 0.15));
    
    // Calculate responsive font sizes
    const baseFontSize = Math.max(8, Math.min(14, Math.min(containerWidth, containerHeight) / 30));
    const titleFontSize = Math.max(12, Math.min(20, Math.min(containerWidth, containerHeight) / 25));
    
    return {
      title: {
        text: config.title || 'Heatmap',
        left: 'center',
        textStyle: {
          color: '#333',
          fontSize: titleFontSize,
          fontWeight: 'bold'
        }
      },
      tooltip: {
        show: false
      },
      grid: {
        top: responsiveTop,
        bottom: responsiveBottom,
        left: responsiveLeft,
        right: responsiveRight,
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: [],
        splitArea: {
          show: true
        },
        name: config.showAxisLabels ? config.xAxisLabel : '',
        nameLocation: 'middle',
        nameGap: 30,
        axisLabel: {
          show: config.showAxisLabels,
          rotate: 0,
          interval: 0,
          fontSize: baseFontSize
        }
      },
      yAxis: {
        type: 'category',
        data: [],
        splitArea: {
          show: true
        },
        name: config.showAxisLabels ? config.yAxisLabel : '',
        nameLocation: 'middle',
        nameGap: 50,
        axisLabel: {
          show: config.showAxisLabels,
          fontSize: baseFontSize
        }
      },
      visualMap: {
        min: 0,
        max: 100,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 10,
        textStyle: {
          fontSize: baseFontSize
        },
        inRange: {
          color: this.getColorScheme(config.colorScheme)
        }
      },
      series: [{
        name: 'Heatmap',
        type: 'heatmap',
        data: [],
        label: {
          show: config.showValues,
          fontSize: Math.max(6, baseFontSize - 2),
          color: '#000'
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        },
        itemStyle: {
          borderRadius: config.borderRadius
        }
      }],
      backgroundColor: config.backgroundColor
    };
  }

  /**
   * Setup real-time data updates
   */
  setupRealTimeData(): void {
    if (this.widget && this.widget.dataBinding && this.widget.dataBinding.realTime) {
      // Subscribe to real-time data updates
      this.dataSubscription = this.realTimeDataService.dataUpdates$.subscribe(update => {
        if (update.connectionId === this.widget.dataBinding.connectionId) {
          this.data = this.transformToHeatmapData(update.data);
          this.processHeatmapData();
        }
      });
    }
  }

  /**
   * Refresh data - useful for manual refresh or real-time updates
   */
  refreshData(): void {
    this.processData();
  }

  private getChartOption(): echarts.EChartsOption {
    const config = { ...this.defaultConfig, ...this.widget };
    
    // Get container dimensions for responsive sizing
    const container = this.chartContainer?.nativeElement;
    const containerWidth = container?.offsetWidth || 400;
    const containerHeight = container?.offsetHeight || 300;
    
    // Calculate responsive grid dimensions
    const responsiveTop = Math.max(60, Math.min(100, containerHeight * 0.15));
    const responsiveBottom = Math.max(80, Math.min(120, containerHeight * 0.25));
    const responsiveLeft = Math.max(80, Math.min(120, containerWidth * 0.2));
    const responsiveRight = Math.max(50, Math.min(80, containerWidth * 0.15));
    
    // Calculate responsive font sizes
    const baseFontSize = Math.max(8, Math.min(14, Math.min(containerWidth, containerHeight) / 30));
    const titleFontSize = Math.max(12, Math.min(20, Math.min(containerWidth, containerHeight) / 25));
    
    console.log('Heatmap Widget: Responsive sizing:', {
      containerWidth,
      containerHeight,
      responsiveTop,
      responsiveBottom,
      responsiveLeft,
      responsiveRight,
      baseFontSize,
      titleFontSize
    });
    
    // Ensure we have data
    if (!this.data || this.data.length === 0) {
      console.warn('No data available for heatmap, using empty chart');
      return this.getEmptyChartOption(config);
    }
    
    // Process data for heatmap
    const xAxisData = [...new Set(this.data.map(item => item.x))];
    const yAxisData = [...new Set(this.data.map(item => item.y))];
    
    const heatmapData = this.data.map(item => [
      xAxisData.indexOf(item.x),
      yAxisData.indexOf(item.y),
      item.value
    ]);

    return {
      title: {
        text: config.title,
        left: 'center',
        textStyle: {
          color: '#333',
          fontSize: titleFontSize,
          fontWeight: 'bold'
        }
      },
      tooltip: {
        position: 'top',
        show: config.showTooltip,
        formatter: (params: any) => {
          const xLabel = xAxisData[params.data[0]];
          const yLabel = yAxisData[params.data[1]];
          const value = params.data[2];
          return `${xLabel} × ${yLabel}<br/>Value: ${value}`;
        }
      },
      grid: {
        top: responsiveTop,
        bottom: responsiveBottom,
        left: responsiveLeft,
        right: responsiveRight,
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: xAxisData,
        splitArea: {
          show: true
        },
        name: config.showAxisLabels ? config.xAxisLabel : '',
        nameLocation: 'middle',
        nameGap: 30,
        axisLabel: {
          show: config.showAxisLabels,
          rotate: 0,
          interval: 0,
          fontSize: baseFontSize
        }
      },
      yAxis: {
        type: 'category',
        data: yAxisData,
        splitArea: {
          show: true
        },
        name: config.showAxisLabels ? config.yAxisLabel : '',
        nameLocation: 'middle',
        nameGap: 50,
        axisLabel: {
          show: config.showAxisLabels,
          fontSize: baseFontSize
        }
      },
      visualMap: {
        min: Math.min(...this.data.map(d => d.value)),
        max: Math.max(...this.data.map(d => d.value)),
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 20,
        height: 20,
        textStyle: {
          fontSize: baseFontSize
        },
        inRange: {
          color: this.getColorScheme(config.colorScheme)
        }
      },
      series: [{
        name: 'Heatmap',
        type: 'heatmap',
        data: heatmapData,
        label: {
          show: config.showValues,
          fontSize: Math.max(6, baseFontSize - 2),
          color: '#000'
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        },
        itemStyle: {
          borderRadius: config.borderRadius
        }
      }],
      backgroundColor: config.backgroundColor
    };
  }

  private getColorScheme(scheme: string): string[] {
    const schemes: { [key: string]: string[] } = {
      'viridis': ['#440154', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
      'plasma': ['#0d0887', '#41049d', '#6a00a8', '#900da4', '#b12a90', '#cc4778', '#e16462', '#f89441', '#fdc527'],
      'inferno': ['#000004', '#1b0c41', '#4a0c6b', '#781c6d', '#a52c60', '#cf4446', '#ed6925', '#fb9b06', '#f7d03c'],
      'magma': ['#000004', '#180f3d', '#440f76', '#721f81', '#a92f5e', '#dd513a', '#f37819', '#fbb61a'],
      'cool': ['#0000ff', '#0040ff', '#0080ff', '#00bfff', '#00ffff', '#40ffdf', '#80ffbf', '#bfff9f', '#ffff80'],
      'warm': ['#ff0000', '#ff4000', '#ff8000', '#ffbf00', '#ffff00', '#dfff40', '#bfff80', '#9fffb0', '#80ff80']
    };
    
    return schemes[scheme] || schemes['viridis'];
  }

  onResize(): void {
    if (this.chart && !this.isChartDisposed()) {
      console.log('Resizing heatmap chart');
      this.chart.resize();
    } else {
      console.warn('Chart not available for resize, reinitializing...');
      this.initializeChart();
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
              console.warn('Chart resize failed:', error);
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
          this.chart.resize();
        } catch (error) {
          console.warn('Chart resize failed:', error);
        }
      }
    }, 100);
  }

  /**
   * Called when the widget container is resized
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
    console.log('Heatmap Widget: Property change detected, updating chart...');
    console.log('Heatmap Widget: Current widget properties:', this.widget);
    this.updateChart();
  }

  /**
   * Force update the chart (can be called from parent component)
   */
  public forceUpdate(): void {
    console.log('Heatmap Widget: Force update called');
    this.updateChart();
  }

  /**
   * Check if the chart instance has been disposed
   */
  private isChartDisposed(): boolean {
    if (!this.chart) return true;
    
    try {
      // Try to access a property that would throw if disposed
      this.chart.getWidth();
      return false;
    } catch (error) {
      console.log('Chart is disposed, will reinitialize');
      this.chart = null;
      return true;
    }
  }

  /**
   * Start property change detection using polling
   */
  private startPropertyChangeDetection(): void {
    setInterval(() => {
      if (this.widget) {
        const currentHash = this.generateWidgetHash(this.widget);
        if (currentHash !== this.lastWidgetHash) {
          console.log('Heatmap Widget: Property change detected via polling');
          this.lastWidgetHash = currentHash;
          this.updateChart();
        }
      }
    }, 500); // Check every 500ms
  }

  /**
   * Generate a hash for the widget to detect changes
   */
  private generateWidgetHash(widget: any): string {
    if (!widget) return '';
    
    const properties = widget.properties || {};
    return JSON.stringify({
      title: properties.title,
      showAxisLabels: properties.showAxisLabels,
      xAxisLabel: properties.xAxisLabel,
      yAxisLabel: properties.yAxisLabel,
      colorScheme: properties.colorScheme,
      showValues: properties.showValues,
      showTooltip: properties.showTooltip,
      cellSize: properties.cellSize,
      borderRadius: properties.borderRadius,
      backgroundColor: properties.backgroundColor
    });
  }

  /**
   * Debug method to check widget state
   */
  debugWidgetState(): void {
    console.log('=== Heatmap Widget Debug State ===');
    console.log('Widget:', this.widget);
    console.log('Data:', this.data);
    console.log('Data length:', this.data?.length || 0);
    console.log('Chart initialized:', !!this.chart);
    console.log('Chart container:', !!this.chartContainer);
    console.log('Chart container element:', !!this.chartContainer?.nativeElement);
    console.log('================================');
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
      try {
        this.chart.dispose();
      } catch (error) {
        console.log('Chart was already disposed during cleanup');
      }
      this.chart = null;
    }
    // Remove resize listener
    window.removeEventListener('resize', () => this.onResize());
  }
}
