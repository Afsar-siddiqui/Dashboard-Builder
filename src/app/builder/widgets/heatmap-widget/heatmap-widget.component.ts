import { Component, Input, OnInit, OnChanges, SimpleChanges, ElementRef, ViewChild } from '@angular/core';
import * as echarts from 'echarts';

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
export class HeatmapWidgetComponent implements OnInit, OnChanges {
  @Input() data: HeatmapData[] = [];
  @Input() widget: any;
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;

  private chart: echarts.ECharts | null = null;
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

  ngOnInit(): void {
    this.initializeChart();
    this.updateChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['widget']) {
      this.updateChart();
    }
  }

  private initializeChart(): void {
    if (this.chartContainer && this.chartContainer.nativeElement) {
      this.chart = echarts.init(this.chartContainer.nativeElement);
      this.chart.setOption(this.getChartOption());
    }
  }

  private updateChart(): void {
    if (this.chart) {
      this.chart.setOption(this.getChartOption());
    }
  }

  private getChartOption(): echarts.EChartsOption {
    const config = { ...this.defaultConfig, ...this.widget };
    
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
          fontSize: 16,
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
        top: 60,
        bottom: 60,
        left: 80,
        right: 40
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
          rotate: 45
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
          show: config.showAxisLabels
        }
      },
      visualMap: {
        min: Math.min(...this.data.map(d => d.value)),
        max: Math.max(...this.data.map(d => d.value)),
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 10,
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
          fontSize: 10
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
    if (this.chart) {
      this.chart.resize();
    }
  }

  ngOnDestroy(): void {
    if (this.chart) {
      this.chart.dispose();
    }
  }
}
