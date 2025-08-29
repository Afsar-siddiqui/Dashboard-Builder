import { Component, Input, OnInit, OnChanges, SimpleChanges, ElementRef, ViewChild, AfterViewInit, OnDestroy, HostListener } from '@angular/core';
import * as echarts from 'echarts';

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

  ngOnInit() {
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
        show: this.showLegend,
        top: '5%',
        textStyle: {
          color: '#666'
        }
      }
    };

    switch (this.type) {
      case 'bar':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: this.data.map(d => d.name),
            name: this.widget?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false,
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
            name: this.widget?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.yAxisStart || undefined,
            max: this.widget?.yAxisEnd || undefined,
            show: true
          },
          series: [{
            type: 'bar',
            data: this.data.map(d => d.value),
            itemStyle: {
              borderRadius: this.widget?.barStyle === 'rounded' ? [4, 4, 0, 0] : 0,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)',
              shadowOffsetY: 2
            },
            barWidth: this.widget?.barWidth || 60,
            emphasis: {
              itemStyle: {
                shadowBlur: 20,
                shadowColor: 'rgba(0, 0, 0, 0.2)'
              }
            }
          }]
        };

      case 'line':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: this.data.map(d => d.name),
            name: this.widget?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false,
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
            name: this.widget?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.yAxisStart || undefined,
            max: this.widget?.yAxisEnd || undefined,
            show: true
          },
          series: [{
            type: 'line',
            data: this.data.map(d => d.value),
            smooth: this.widget?.smoothLines !== false,
            lineStyle: { 
              width: this.widget?.lineWidth || 3,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            symbol: 'circle',
            symbolSize: this.widget?.showPoints !== false ? (this.widget?.pointSize || 8) : 0,
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }]
        };

      case 'pie':
        return {
          ...baseOption,
          series: [{
            type: 'pie',
            radius: '60%',
            center: ['50%', '55%'],
            data: this.data.map(d => ({ name: d.name, value: d.value })),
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
              show: this.widget?.showLabels !== false,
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
            radius: [`${this.widget?.innerRadius || 40}%`, '70%'],
            center: ['50%', '55%'],
            data: this.data.map(d => ({ name: d.name, value: d.value })),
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
              show: this.widget?.showLabels !== false,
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
            data: this.data.map(d => d.name),
            name: this.widget?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            show: true
          },
          yAxis: { 
            type: 'value',
            name: this.widget?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.yAxisStart || undefined,
            max: this.widget?.yAxisEnd || undefined,
            show: true
          },
          series: [{
            type: 'line',
            data: this.data.map(d => d.value),
            smooth: this.widget?.smoothLines !== false,
            lineStyle: { 
              width: this.widget?.lineWidth || 3,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            },
            symbol: 'circle',
            symbolSize: this.widget?.showPoints !== false ? (this.widget?.pointSize || 8) : 0,
            areaStyle: {
              opacity: 0.6,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }]
        };

      case 'scatter':
        return {
          ...baseOption,
          xAxis: { 
            type: 'value', 
            scale: true,
            name: this.widget?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            show: true
          },
          yAxis: { 
            type: 'value', 
            scale: true,
            name: this.widget?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.yAxisStart || undefined,
            max: this.widget?.yAxisEnd || undefined,
            show: true
          },
          series: [{
            type: 'scatter',
            data: this.data.map(d => [d.x || d.value, d.y || d.value]),
            symbolSize: this.widget?.showPoints !== false ? (this.widget?.pointSize || 8) : 0,
            itemStyle: {
              opacity: 0.8,
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.1)'
            }
          }]
        };

      case 'stacked':
        return {
          ...baseOption,
          xAxis: { 
            type: 'category', 
            data: this.data.map(d => d.name),
            name: this.widget?.xAxisLabel || '',
            nameLocation: 'center',
            nameGap: 30,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            show: true
          },
          yAxis: { 
            type: 'value',
            name: this.widget?.yAxisLabel || '',
            nameLocation: 'middle',
            nameGap: 40,
            axisLine: { lineStyle: { color: '#e0e0e0' } },
            axisLabel: { 
              color: '#666',
              show: this.widget?.showAxisLabels !== false
            },
            splitLine: { 
              show: this.widget?.showGrid !== false,
              lineStyle: { color: '#f0f0f0' } 
            },
            min: this.widget?.yAxisStart || undefined,
            max: this.widget?.yAxisEnd || undefined,
            show: true
          },
          series: [
            {
              name: 'Series A',
              type: 'bar',
              stack: 'total',
              data: this.data.map(d => d.value1 || d.value),
              barWidth: this.widget?.barWidth || 60,
              itemStyle: { 
                borderRadius: this.widget?.barStyle === 'rounded' ? [4, 4, 0, 0] : 0,
                shadowBlur: 10,
                shadowColor: 'rgba(0, 0, 0, 0.1)'
              }
            },
            {
              name: 'Series B',
              type: 'bar',
              stack: 'total',
              data: this.data.map(d => d.value2 || d.value * 0.8),
              barWidth: this.widget?.barWidth || 60,
              itemStyle: { 
                borderRadius: this.widget?.barStyle === 'rounded' ? [4, 0, 0, 4] : 0,
                shadowBlur: 10,
                shadowColor: 'rgba(0, 0, 0, 0.1)'
              }
            }
          ]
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

  ngOnDestroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.chart) {
      this.chart.dispose();
    }
  }
}
