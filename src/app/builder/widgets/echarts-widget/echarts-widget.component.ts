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

  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;
  private chart: any;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private databaseService: DatabaseService,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.processData();
    // Initialize with a slight delay to ensure container is ready
    setTimeout(() => {
      this.initChart();
    }, 100);
  }

  ngAfterViewInit() {
    this.initChart();
    this.setupResizeObserver();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widget'] || changes['data']) {
      this.processData();
    }
    if (this.chart && (changes['type'] || changes['data'] || changes['colors'] || changes['showLegend'] || changes['showGrid'] || changes['widget'])) {
      this.updateChart();
    }
  }

  @HostListener('window:resize')
  onWindowResize() {
    if (this.chart) {
      this.chart.resize();
    }
  }

  private setupResizeObserver() {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.chart) {
          this.chart.resize();
        }
      });
      this.resizeObserver.observe(this.chartContainer.nativeElement);
    }
  }

  private initChart() {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      // Dispose existing chart if any
      if (this.chart) {
        this.chart.dispose();
      }
      
      this.chart = echarts.init(this.chartContainer.nativeElement, null, {
        renderer: 'canvas',
        useDirtyRect: false
      });
      
      this.updateChart();
      
      // Ensure chart fills container
      setTimeout(() => {
        if (this.chart) {
          this.chart.resize();
        }
      }, 50);
    }
  }

  private updateChart() {
    if (!this.chart) return;
    
    const option = this.getChartOption();
    this.chart.setOption(option, true);
    
    // Force resize after setting options
    setTimeout(() => {
      if (this.chart) {
        this.chart.resize();
      }
    }, 100);
  }

  private getChartOption() {
    const baseOption = {
      title: {
        text: this.title,
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: 16,
          fontWeight: 'bold',
          color: '#333'
        }
      },
      grid: {
        left: '10%',
        right: '10%',
        top: '15%',
        bottom: '20%', // Increased bottom margin for rotated labels
        containLabel: true
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(50, 50, 50, 0.9)',
        borderColor: '#333',
        textStyle: {
          color: '#fff'
        }
      },
      legend: {
        show: this.widget?.properties.showLegend !== false,
        top: '5%',
        textStyle: {
          color: '#666'
        }
      }
    };

    /* construct chart data based on multi series or single series except pie and donut */
    const chartData = this.prepareChartData();

    switch (this.type) {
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
              textStyle: {
                fontSize: 10,
                fontWeight: 'normal'
              },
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
            barWidth: this.widget?.properties.barWidth || 30, //width of the bar
            barGap: '5%',          // gap between different series bars
            barCategoryGap: '10%',   // gap between categories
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
              textStyle: {
                fontSize: 10,
                fontWeight: 'normal'
              },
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
            data: this.data.map(d => ({ name: d[this.widget?.properties?.xAxisField || ''], value: d[this.widget?.properties?.yAxisField || ''] })),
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
            data: this.data.map(d => ({ name: d[this.widget?.properties?.xAxisField || ''], value: d[this.widget?.properties?.yAxisField || ''] })),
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
    if(this.widget.type === 'pie' || this.widget.type === 'donut') return {categories: [], series: []};
    if(!this.data || this.data.length === 0) return {categories: [], series: []};

    //get xAxisField and yAxisField from dataBinding
    const xAxisField = this.widget.properties.xAxisField;
    const yAxisField = this.widget.properties.yAxisField;

    if(!xAxisField || !yAxisField) return this.getFallbackChartData();

    //check if yAxisField is a comma separated string
    if(yAxisField.includes(',')) {
      return this.prepareMultiSeriesData(xAxisField, yAxisField);
    }
    return this.prepareSingleSeriesData(xAxisField, yAxisField);
  }

  /* prepare chart data for multi series */
  private prepareMultiSeriesData(xAxisField: string, yAxisField: string) {
    const categories = this.data.map(d => String(d[xAxisField] || 'Unknown'));
    const series = yAxisField.split(', ').map(field =>{
      return {
        name: field,
        type: this.widget.type,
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
      type: this.widget.type,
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
      type: this.type,
      data: [10, 20, 30, 40, 50]
    }];
    return { categories, series };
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
      this.generateSampleData();
    }

    // Process the data (extract columns, update rows, pagination)
    this.updateChart();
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
          this.updateChart();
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
          this.updateChart();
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
      this.updateChart();
    } else {
      this.generateSampleData();
    }
  }

  processComputedData() {
    // Process computed data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      this.updateChart();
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
    this.updateChart();
  }

  ngOnDestroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.chart) {
      this.chart.dispose();
    }
  }
}
