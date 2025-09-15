import { Component, Input, OnInit, OnChanges, SimpleChanges, ElementRef, ViewChild, AfterViewInit, OnDestroy, HostListener } from '@angular/core';
import * as echarts from 'echarts';
import { DatabaseService } from 'src/app/core/database.service';
import { ApiService } from 'src/app/core/api.service';

@Component({
  selector: 'app-echarts-widget',
  templateUrl: './echarts-widget.component.html',
  styleUrls: ['./echarts-widget.component.css']
})
export class EchartsWidgetComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() title: string = '';
  @Input() type: string = 'bar';
  @Input() data: any[] = [];
  @Input() colors: string[] = ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'];
  @Input() showLegend: boolean = true;
  @Input() showGrid: boolean = true;
  @Input() widget: any = {}; // Add widget input to access all properties

  // Enhanced customization properties
  @Input() colorScheme: string = 'default';
  @Input() chartTheme: string = 'light';
  @Input() animationEnabled: boolean = true;
  @Input() animationDuration: number = 1000;
  @Input() animationEasing: string = 'cubicOut';
  @Input() backgroundColor: string = '#ffffff';
  @Input() borderColor: string = '#e0e0e0';
  @Input() borderWidth: number = 0;
  @Input() borderRadius: number = 0;
  @Input() showDataLabels: boolean = false;
  @Input() dataLabelPosition: string = 'top';
  @Input() dataLabelColor: string = '#333';
  @Input() dataLabelFontSize: number = 12;
  @Input() tooltipBackgroundColor: string = 'rgba(50, 50, 50, 0.9)';
  @Input() tooltipBorderColor: string = '#333';
  @Input() tooltipTextColor: string = '#fff';
  @Input() tooltipBorderRadius: number = 4;
  @Input() enableZoom: boolean = false;
  @Input() enablePan: boolean = false;
  @Input() enableBrush: boolean = false;
  @Input() enableDataView: boolean = false;

  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;
  private chart: any;
  private resizeObserver: ResizeObserver | null = null;
  private isDestroyed = false;
  private lastOptions: any = null;
  private updateTimeout: any = null;
  private resizeTimeout: any = null;

  constructor(
    private databaseService: DatabaseService,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    // Process data first to ensure we have data before initializing chart
    //this.processData();
    // Initialize with a delay to ensure DOM is ready and container has dimensions
    setTimeout(() => {
      if (!this.isDestroyed) {
        this.initChart();
      }
    }, 200);
  }

  ngAfterViewInit() {
    this.initChart();
    this.setupResizeObserver();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (this.isDestroyed) return;
    
    // Only process data if widget or data actually changed
    if (changes['data']) {
      this.processData();
    }
    
    // Debounce chart updates for better performance
    if (this.chart && !this.isDestroyed && this.shouldUpdateChart(changes)) {
      this.debouncedUpdateChart();
    }
  }

  private shouldUpdateChart(changes: SimpleChanges): boolean {
    // Check for data-related changes that require full update
    if (changes['data'] || changes['type']) {
      return true;
    }
    
    // Check for property changes that only require partial update
    if (changes['widget'] || changes['colors'] || changes['showLegend'] || changes['showGrid']) {
      return true;
    }
    
    return false;
  }

  private debouncedUpdateChart() {
    // Clear existing timeout
    if (this.updateTimeout) {
      clearTimeout(this.updateTimeout);
    }
    
    // Debounce updates to prevent excessive re-renders
    this.updateTimeout = setTimeout(() => {
      if (!this.isDestroyed) {
        this.updateChart();
      }
    }, 50);
  }

  @HostListener('window:resize')
  onWindowResize() {
    if (this.chart && !this.isDestroyed && this.hasValidDimensions()) {
      try {
        this.chart.resize();
      } catch (error) {
        // Chart might be disposed, ignore error
        console.warn('Chart resize failed:', error);
      }
    }
  }

  private setupResizeObserver() {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.chart && !this.isDestroyed) {
          // Check if container has valid dimensions before resizing
          if (this.hasValidDimensions()) {
            try {
              this.chart.resize();
            } catch (error) {
              // Chart might be disposed, ignore error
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
    
    const container = this.chartContainer.nativeElement;
    return container.clientWidth > 0 && container.clientHeight > 0;
  }

  /**
   * Get color scheme based on selection
   */
  private getColorScheme(scheme: string): string[] {
    const schemes: { [key: string]: string[] } = {
      'default': ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'],
      'vibrant': ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57', '#ff9ff3', '#54a0ff', '#5f27cd'],
      'pastel': ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff', '#e6b3ff', '#ffb3e6', '#ffd9b3'],
      'monochrome': ['#2c3e50', '#34495e', '#7f8c8d', '#95a5a6', '#bdc3c7', '#ecf0f1', '#d5dbdb', '#f8f9fa'],
      'ocean': ['#1e3c72', '#2a5298', '#3b82f6', '#60a5fa', '#93c5fd', '#dbeafe', '#e0f2fe', '#f0f9ff'],
      'sunset': ['#ff7e5f', '#feb47b', '#ff6b6b', '#ee5a24', '#ff9ff3', '#f368e0', '#a55eea', '#8b5cf6'],
      'forest': ['#2d5016', '#3d6b1a', '#4a7c59', '#6b8e23', '#9acd32', '#adff2f', '#7cfc00', '#32cd32'],
      'fire': ['#8b0000', '#dc143c', '#ff4500', '#ff6347', '#ff7f50', '#ffa500', '#ffd700', '#ffff00']
    };
    
    return schemes[scheme] || schemes['default'];
  }

  /**
   * Get chart theme configuration
   */
  private getChartTheme(theme: string): any {
    const themes: { [key: string]: any } = {
      'light': {
        backgroundColor: '#ffffff',
        textStyle: { color: '#333' },
        title: { textStyle: { color: '#333' } },
        legend: { textStyle: { color: '#333' } },
        grid: { borderColor: '#e0e0e0' },
        categoryAxis: { axisLine: { lineStyle: { color: '#e0e0e0' } } },
        valueAxis: { axisLine: { lineStyle: { color: '#e0e0e0' } } }
      },
      'dark': {
        backgroundColor: '#1a1a1a',
        textStyle: { color: '#fff' },
        title: { textStyle: { color: '#fff' } },
        legend: { textStyle: { color: '#fff' } },
        grid: { borderColor: '#444' },
        categoryAxis: { axisLine: { lineStyle: { color: '#444' } } },
        valueAxis: { axisLine: { lineStyle: { color: '#444' } } }
      },
      'blue': {
        backgroundColor: '#f0f8ff',
        textStyle: { color: '#1e3a8a' },
        title: { textStyle: { color: '#1e3a8a' } },
        legend: { textStyle: { color: '#1e3a8a' } },
        grid: { borderColor: '#3b82f6' },
        categoryAxis: { axisLine: { lineStyle: { color: '#3b82f6' } } },
        valueAxis: { axisLine: { lineStyle: { color: '#3b82f6' } } }
      }
    };
    
    return themes[theme] || themes['light'];
  }

  /**
   * Get animation configuration
   */
  private getAnimationConfig(): any {
    if (!this.animationEnabled) {
      return { animation: false };
    }
    
    return {
      animation: true,
      animationDuration: this.animationDuration,
      animationEasing: this.animationEasing,
      animationDelay: (idx: number) => idx * 100
    };
  }

  private initChart() {
    console.log('Initializing chart...', {
      hasContainer: !!this.chartContainer,
      hasNativeElement: !!this.chartContainer?.nativeElement,
      isDestroyed: this.isDestroyed,
      hasData: !!this.data,
      dataLength: this.data?.length
    });

    if (!this.chartContainer || !this.chartContainer.nativeElement || this.isDestroyed) {
      console.warn('Cannot initialize chart: missing container or destroyed');
      return;
    }

    const container = this.chartContainer.nativeElement;
    
    // Check if container has valid dimensions
    if (!this.hasValidDimensions()) {
      console.log('Container dimensions not ready, retrying...', {
        width: container.clientWidth,
        height: container.clientHeight
      });
      // Retry after a short delay if dimensions are not ready
      setTimeout(() => {
        if (!this.isDestroyed) {
          this.initChart();
        }
      }, 100);
      return;
    }

    // Dispose existing chart if any
    if (this.chart) {
      try {
        this.chart.dispose();
      } catch (error) {
        console.warn('Error disposing existing chart:', error);
      }
    }
    
    try {
      this.chart = echarts.init(container, null, {
        renderer: 'canvas',
        useDirtyRect: false
      });
      
      console.log('Chart initialized successfully');
      this.updateChart();
    } catch (error) {
      console.error('Chart initialization failed:', error);
    }
  }

  private updateChart() {
    if (!this.chart || this.isDestroyed) {
      console.warn('Cannot update chart: chart not initialized or destroyed');
      return;
    }
    
    try {
      const newOptions = this.getChartOption();
      //console.log('Updating chart with options:', newOptions);
      
      // Check if options actually changed to avoid unnecessary updates
      if (this.hasOptionsChanged(newOptions)) {
        this.lastOptions = JSON.parse(JSON.stringify(newOptions));
        
        // Use notMerge: false for better performance (only update changed parts)
        this.chart.setOption(newOptions, false);
        console.log('Chart updated successfully');
        
        // Only resize if necessary (avoid multiple resize calls)
        this.debouncedResize();
      } else {
        //console.log('Chart options unchanged, skipping update');
      }
    } catch (error) {
      // Chart might be disposed, ignore error
      console.error('Chart update failed:', error);
    }
  }

  private hasOptionsChanged(newOptions: any): boolean {
    if (!this.lastOptions) return true;
    
    // Simple deep comparison for key properties
    try {
      return JSON.stringify(newOptions) !== JSON.stringify(this.lastOptions);
    } catch (error) {
      // If comparison fails, assume changed
      return true;
    }
  }

  private debouncedResize() {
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

  private getChartOption() {
    // Get theme configuration
    const theme = this.getChartTheme(this.widget?.properties?.chartTheme || this.chartTheme);
    
    // Get color scheme
    const colorScheme = this.getColorScheme(this.widget?.properties?.colorScheme || this.colorScheme);
    
    // Get animation configuration
    const animationConfig = this.getAnimationConfig();
    
    const baseOption = {
      ...animationConfig,
      backgroundColor: this.widget?.properties?.backgroundColor || this.backgroundColor,
      textStyle: theme.textStyle,
      title: {
        //text: this.title || this.widget?.label || '',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: 16,
          fontWeight: 'bold',
          ...theme.title.textStyle
        }
      },
      grid: {
        left: '10%',
        right: '10%',
        top: '15%',
        bottom: '20%',
        containLabel: true,
        ...theme.grid
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: this.tooltipBackgroundColor,
        borderColor: this.tooltipBorderColor,
        borderRadius: this.tooltipBorderRadius,
        textStyle: {
          color: this.tooltipTextColor
        },
        formatter: (params: any) => {
          if (Array.isArray(params)) {
            let result = `<div style="font-weight: bold; margin-bottom: 5px;">${params[0].axisValue}</div>`;
            params.forEach((param: any) => {
              result += `<div style="margin: 2px 0;">
                <span style="display: inline-block; width: 10px; height: 10px; background-color: ${param.color}; margin-right: 5px; border-radius: 50%;"></span>
                ${param.seriesName}: <strong>${param.value}</strong>
              </div>`;
            });
            return result;
          } else {
            return `<div style="font-weight: bold;">${params.seriesName}</div>
              <div>${params.axisValue}: <strong>${params.value}</strong></div>`;
          }
        }
      },
      legend: {
        show: this.widget?.properties.showLegend !== false,
        top: '5%',
        textStyle: theme.legend.textStyle
      },
      color: colorScheme,
      // Add zoom and pan functionality
      ...((this.widget?.properties?.enableZoom || this.enableZoom) || (this.widget?.properties?.enablePan || this.enablePan) || (this.widget?.properties?.enableDataView || this.enableDataView) ? {
        toolbox: {
          feature: {
            ...((this.widget?.properties?.enableZoom || this.enableZoom) ? {
              dataZoom: {
                yAxisIndex: 'none',
                title: {
                  zoom: 'Zoom',
                  back: 'Reset Zoom'
                }
              }
            } : {}),
            ...((this.widget?.properties?.enableDataView || this.enableDataView) ? {
              dataView: {
                title: 'Data View',
                readOnly: false
              }
            } : {}),
            ...((this.widget?.properties?.enableBrush || this.enableBrush) ? {
              brush: {
                title: {
                  rect: 'Rectangle Selection',
                  polygon: 'Polygon Selection',
                  lineX: 'Horizontal Selection',
                  lineY: 'Vertical Selection',
                  keep: 'Keep Selection',
                  clear: 'Clear Selection'
                }
              }
            } : {})
          }
        }
      } : {}),
      // Add brush selection if enabled
      ...((this.widget?.properties?.enableBrush || this.enableBrush) ? {
        brush: {
          toolbox: ['rect', 'polygon', 'lineX', 'lineY', 'keep', 'clear'],
          throttleType: 'debounce',
          throttleDelay: 300
        }
      } : {})
    };

    /* construct chart data based on multi series or single series except pie and donut */
    const chartData = this.prepareChartData();

    switch (this.widget?.type) {
      case 'bar':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: chartData?.categories || [],
            name: this.widget?.properties.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties.showAxisLabels !== false,
              rotate: 45, // Rotate labels for better readability
              interval: 0, // Show all labels (no skipping)
              fontSize: 10,
              fontWeight: 'normal',
              formatter: function(value: string) {
                // Truncate long labels and add ellipsis
                if (value.length > 20) {
                  return value.substring(0, 20) + '...';
                }
                return value;
              }
            },
            axisTick: {
              alignWithLabel: true,
              interval: 0 // Show all tick marks
            },
            show: true
          },
          yAxis: { 
            type: 'value',
            name: this.widget?.properties.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.properties.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.properties.yAxisStart || undefined,
            max: this.widget?.properties.yAxisEnd || undefined,
            show: true
          },
          series: chartData?.series.map((series: any) => ({
            name: series.name,
            type: 'bar',
            data: series.data,
            itemStyle: {
              borderRadius: this.widget?.properties.barStyle === 'rounded' ? [4, 4, 0, 0] : 0,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)',
              shadowOffsetY: 2
            },
            barWidth: this.widget?.properties.barWidth || 30,
            barGap: '5%',
            barCategoryGap: '10%',
            label: {
              show: this.showDataLabels,
              position: this.dataLabelPosition,
              color: this.dataLabelColor,
              fontSize: this.dataLabelFontSize,
              formatter: '{c}'
            },
            emphasis: {
              itemStyle: {
                shadowBlur: 20,
                shadowColor: 'rgba(0, 0, 0, 0.2)'
              }
            }
          }))
        };

      case 'line':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: chartData?.categories || [],
            name: this.widget?.properties?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false,
              rotate: 45, // Rotate labels for better readability
              interval: 0, // Show all labels (no skipping)
              fontSize: 10,
              fontWeight: 'normal',
              formatter: function(value: string) {
                // Truncate long labels and add ellipsis
                if (value.length > 20) {
                  return value.substring(0, 20) + '...';
                }
                return value;
              }
            },
            axisTick: {
              alignWithLabel: true,
              interval: 0 // Show all tick marks
            },
            show: true
          },
          yAxis: { 
            type: 'value',
            name: this.widget?.properties?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.properties?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.properties?.yAxisStart || undefined,
            max: this.widget?.properties?.yAxisEnd || undefined,
            show: true
          },
          series: chartData?.series.map((series: any) => ({
            name: series.name,
            type: 'line',
            data: series.data,
            smooth: this.widget?.properties?.smoothLines !== false,
            lineStyle: { 
              width: this.widget?.properties?.lineWidth || 3,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            symbol: 'circle',
            symbolSize: this.widget?.properties?.showPoints !== false ? (this.widget?.properties?.pointSize || 8) : 0,
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            label: {
              show: this.showDataLabels,
              position: this.dataLabelPosition,
              color: this.dataLabelColor,
              fontSize: this.dataLabelFontSize,
              formatter: '{c}'
            },
            emphasis: {
              itemStyle: {
                shadowBlur: 20,
                shadowColor: 'rgba(0, 0, 0, 0.2)'
              }
            }
          }))
        };

      case 'pie':
        return {
          ...baseOption,
          series: [{
            type: 'pie',
            radius: '60%',
            center: ['50%', '55%'],
            data: chartData.pieData || this.getFallbackPieData(),
            itemStyle: {
              borderRadius: 8,
              borderColor: '#fff',
              borderWidth: 2,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            emphasis: {
              itemStyle: {
                shadowBlur: 20,
                shadowOffsetX: 0,
                shadowColor: 'rgba(0, 0, 0, 0.2)'
              }
            },
            label: {
              show: this.widget?.properties?.showLabels !== false,
              formatter: '{b}: {c} ({d}%)',
              color: '#666'
            }
          }]
        };

      case 'donut':
        return {
          ...baseOption,
          series: [{
            type: 'pie',
            radius: [`${this.widget?.properties?.innerRadius || 40}%`, '70%'],
            center: ['50%', '55%'],
            data: chartData.pieData || this.getFallbackPieData(),
            itemStyle: {
              borderRadius: 8,
              borderColor: '#fff',
              borderWidth: 2,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            emphasis: {
              itemStyle: {
                shadowBlur: 20,
                shadowOffsetX: 0,
                shadowColor: 'rgba(0, 0, 0, 0.2)'
              }
            },
            label: {
              show: this.widget?.properties?.showLabels !== false,
              formatter: '{b}: {c} ({d}%)',
              color: '#666'
            }
          }]
        };

      case 'area':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: chartData?.categories || [],
            name: this.widget?.properties?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            show: true
          },
          yAxis: { 
            type: 'value',
            name: this.widget?.properties?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.properties?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.properties?.yAxisStart || undefined,
            max: this.widget?.properties?.yAxisEnd || undefined,
            show: true
          },
          series: chartData?.series.map((series: any) => ({
            name: series.name,
            type: 'line',
            data: series.data,
            smooth: this.widget?.properties?.smoothLines !== false,
            lineStyle: { 
              width: this.widget?.properties?.lineWidth || 3,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            symbol: 'circle',
            symbolSize: this.widget?.properties?.showPoints !== false ? (this.widget?.properties?.pointSize || 8) : 0,
            areaStyle: {
              opacity: 0.6,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }))
        };

      case 'scatter':
        return {
          ...baseOption,
          xAxis: { 
            type: 'value', 
            scale: true,
            name: this.widget?.properties?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.properties?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            show: true
          },
          yAxis: { 
            type: 'value', 
            scale: true,
            name: this.widget?.properties?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.properties?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.properties?.yAxisStart || undefined,
            max: this.widget?.properties?.yAxisEnd || undefined,
            show: true
          },
          series: chartData?.series.map((series: any) => ({
            name: series.name,
            type: 'scatter',
            data: series.data,
            symbolSize: this.widget?.properties?.showPoints !== false ? (this.widget?.properties?.pointSize || 8) : 0,
            itemStyle: {
              opacity: 0.8,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }))
        };

      case 'stacked':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: chartData?.categories || [],
            name: this.widget?.properties?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            show: true
          },
          yAxis: { 
            type: 'value',
            name: this.widget?.properties?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.properties?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.properties?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.properties?.yAxisStart || undefined,
            max: this.widget?.properties?.yAxisEnd || undefined,
            show: true
          },
          series: chartData?.series.map((series: any) => ({
            name: series.name,
            type: 'bar',
            stack: 'total',
            data: series.data,
            barWidth: this.widget?.properties?.barWidth || 60,
            itemStyle: {
              borderRadius: this.widget?.properties?.barStyle === 'rounded' ? [4, 4, 0, 0] : 0,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }))
        };

      default:
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: this.data.map(d => d.name),
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { color: '#666' }
          },
          yAxis: { 
            type: 'value',
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { color: '#666' },
            splitLine: { lineStyle: { color: '#f0f0f0' } }
          },
          series: [{
            type: 'bar',
            data: this.data.map(d => d.value),
            itemStyle: {
              borderRadius: [4, 4, 0, 0],
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }]
        };
    }
  }

  /* prepare chart data based on multi series or single series except pie and donut */
  private prepareChartData() {
    const chartType = this.widget?.type;
    if(chartType === 'pie' || chartType === 'donut') {
      return this.preparePieChartData();
    }
    if(!this.data || this.data.length === 0) return {categories: [], series: []};

    //get xAxisField and yAxisField from dataBinding
    const xAxisField = this.widget?.properties?.xAxisField;
    const yAxisField = this.widget?.properties?.yAxisField;

    if(!xAxisField || !yAxisField) return this.getFallbackChartData();

    //check if yAxisField is a comma separated string
    if(yAxisField.includes(',')) {
      return this.prepareMultiSeriesData(xAxisField, yAxisField);
    }
    return this.prepareSingleSeriesData(xAxisField, yAxisField);
  }

  /* prepare chart data for pie and donut charts */
  private preparePieChartData(): any {

    if (!this.data || this.data.length === 0) {
      console.log('No data available for pie chart, returning empty');
      return { categories: [], series: [] };
    }

    // Get xAxisField and yAxisField from dataBinding
    const xAxisField = this.widget?.properties?.xAxisField;
    const yAxisField = this.widget?.properties?.yAxisField;

    if (!xAxisField || !yAxisField) {
      console.log('Missing xAxisField or yAxisField, using fallback data');
      // Return fallback data for pie charts
      const fallbackData = [
        { name: 'Sample 1', value: 30 },
        { name: 'Sample 2', value: 25 },
        { name: 'Sample 3', value: 20 },
        { name: 'Sample 4', value: 15 },
        { name: 'Sample 5', value: 10 }
      ];
      return { categories: [], series: [], pieData: fallbackData };
    }

    // Prepare pie chart data
    const pieData = this.data.map(d => ({
      name: String(d[xAxisField] || 'Unknown'),
      value: this.parseNumericValue(d[yAxisField])
    })).filter(item => item.value > 0); // Filter out zero values

    //console.log('Prepared pie data:', pieData);
    return { categories: [], series: [], pieData };
  }

  /* prepare chart data for multi series */
  private prepareMultiSeriesData(xAxisField: string, yAxisField: string) {
    const categories = this.data.map(d => String(d[xAxisField] || 'Unknown'));
    const series = yAxisField.split(', ').map(field =>{
      return {
        name: field,
        type: this.widget?.type,
        data: this.data.map(d => this.parseNumericValue(d[field]))
      }
    });
    return {categories: categories, series: series};
  }

  /* prepare chart data for single series */
  private prepareSingleSeriesData(xAxisField: string, yAxisField: string) {
    const categories = this.data.map(d => String(d[xAxisField] || 'Unknown'));
    const series = {
      name: yAxisField,
      type: this.widget?.type,
      data: this.data.map(d => this.parseNumericValue(d[yAxisField]))
    };
    return {categories: categories, series: [series]};
  }

  /**
   * Fallback chart data when no binding is available
   */
  private getFallbackChartData(): any {
    // Generate sample data
    const categories = ['Sample 1', 'Sample 2', 'Sample 3', 'Sample 4', 'Sample 5'];
    const series = [{
      name: 'Sample Data',
      type: this.widget?.type,
      data: [10, 20, 30, 40, 50]
    }];
    
    // Also set the data property for proper rendering
    this.data = categories.map((category, index) => ({
      name: category,
      value: series[0].data[index]
    }));
    
    return { categories, series };
  }

  /**
   * Fallback pie chart data when no binding is available
   */
  private getFallbackPieData(): any[] {
    return [
      { name: 'Sample 1', value: 30 },
      { name: 'Sample 2', value: 25 },
      { name: 'Sample 3', value: 20 },
      { name: 'Sample 4', value: 15 },
      { name: 'Sample 5', value: 10 }
    ];
  }

  /* return numeric value from string or number */
  private parseNumericValue(value: any): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  }


  processData() {
    console.log('Processing chart widget:', this.widget);
    
    if (this.widget && this.widget?.dataBinding) {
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
        this.getFallbackChartData();
      }
    } else {
      console.log('getFallbackChartData fallback databinding not exist');
      this.getFallbackChartData();
    }

    // Process the data (extract columns, update rows, pagination)
    // Only update chart if it's already initialized
    if (this.chart && !this.isDestroyed) {
      this.updateChart();
    }
  }

  getDataFromDatabase() {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig.dataSource.storedQueryId;
    
    this.databaseService.executeQueryById(queryId).subscribe({
      next: (data) => {
        if (data && data.data.length > 0) {
          this.data = data.data;
          console.log('getDataFromDatabase', this.data);
          // Initialize chart if not already done, otherwise update
          if (!this.chart) {
            this.initChart();
          } else {
            this.updateChart();
          }
        } else {
          this.generateSampleData();
        }
      },
      error: (error) => {
        console.error('Error fetching chart data from database:', error);
        this.generateSampleData();
      }
    });
  }

  getDataFromApi() {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const endpointId = dataBinding.dataSourceId;
    
    this.apiService.executeRequest(endpointId).subscribe({
      next: (response: any) => {
        if (response.success && response.data && response.data.length > 0) {
          this.data = response.data;
          // Initialize chart if not already done, otherwise update
          if (!this.chart) {
            this.initChart();
          } else {
            this.updateChart();
          }
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Error fetching chart data from API:', error);
        this.generateSampleData();
      }
    });
  }

  processFileData() {
    // Process file data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      // Initialize chart if not already done, otherwise update
      if (!this.chart) {
        this.initChart();
      } else {
        this.updateChart();
      }
    } else {
      this.generateSampleData();
    }
  }

  processComputedData() {
    // Process computed data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      // Initialize chart if not already done, otherwise update
      if (!this.chart) {
        this.initChart();
      } else {
        this.updateChart();
      }
    } else {
      this.generateSampleData();
    }
  }

  generateSampleData() {
    const categories = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    this.data = categories.map(category => ({
      name: category,
      value: Math.floor(Math.random() * 100) + 10
    }));
    // Initialize chart if not already done, otherwise update
    if (!this.chart) {
      this.initChart();
    } else {
      this.updateChart();
    }
  }

  /**
   * Export chart as image
   */
  exportChart(format: 'png' | 'jpg' | 'svg' = 'png'): void {
    if (!this.chart) {
      console.warn('Chart not initialized');
      return;
    }
    
    try {
      const dataURL = this.chart.getDataURL({
        type: format,
        pixelRatio: 2,
        backgroundColor: this.widget?.properties?.backgroundColor || this.backgroundColor
      });
      
      // Create download link
      const link = document.createElement('a');
      link.download = `chart-${Date.now()}.${format}`;
      link.href = dataURL;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Export failed:', error);
    }
  }

  /**
   * Export chart as PDF (requires additional library)
   */
  exportAsPDF(): void {
    if (!this.chart) {
      console.warn('Chart not initialized');
      return;
    }
    
    try {
      // For PDF export, we'll use the SVG format and let the browser handle it
      const svgDataURL = this.chart.getDataURL({
        type: 'svg',
        pixelRatio: 2,
        backgroundColor: this.widget?.properties?.backgroundColor || this.backgroundColor
      });
      
      // Create a new window with the SVG for printing
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Chart Export</title>
              <style>
                body { margin: 0; padding: 20px; }
                img { max-width: 100%; height: auto; }
              </style>
            </head>
            <body>
              <img src="${svgDataURL}" alt="Chart" />
              <script>
                window.onload = function() {
                  window.print();
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
    } catch (error) {
      console.error('PDF export failed:', error);
    }
  }

  ngOnDestroy() {
    this.isDestroyed = true;
    
    // Clear all timeouts
    if (this.updateTimeout) {
      clearTimeout(this.updateTimeout);
      this.updateTimeout = null;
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
        // Chart might already be disposed, ignore error
        console.warn('Chart disposal failed:', error);
      }
      this.chart = null;
    }
    
    this.lastOptions = null;
  }
}
