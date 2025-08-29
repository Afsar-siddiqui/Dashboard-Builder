import { Component, Input, OnInit, OnChanges, SimpleChanges, ElementRef, ViewChild } from '@angular/core';
import * as echarts from 'echarts';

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
export class GaugeWidgetComponent implements OnInit, OnChanges {
  @Input() data: GaugeData[] = [];
  @Input() widget: any;
  @ViewChild('chartContainer', { static: true }) chartContainer!: ElementRef;

  private chart: echarts.ECharts | null = null;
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
    const value = this.data[0]?.value || 0;
    const name = this.data[0]?.name || 'Value';
    const unit = this.data[0]?.unit || '';

    // Determine color based on threshold
    let color = config.colors.normal;
    if (config.showThreshold) {
      if (value >= config.threshold.critical) {
        color = config.colors.critical;
      } else if (value >= config.threshold.warning) {
        color = config.colors.warning;
      }
    }

    const option: echarts.EChartsOption = {
      title: {
        text: config.title,
        subtext: config.subtitle,
        left: 'center',
        top: 10,
        textStyle: {
          color: '#333',
          fontSize: 16,
          fontWeight: 'bold'
        },
        subtextStyle: {
          color: '#666',
          fontSize: 12
        }
      },
      tooltip: {
        formatter: `${name}: {c}${unit}`
      },
      series: [{
        name: name,
        type: 'gauge',
        min: config.min,
        max: config.max,
        detail: {
          formatter: config.showValue ? `{value}${unit}` : '',
          fontSize: 20,
          fontWeight: 'bold',
          color: color
        },
        data: [{
          value: value,
          name: name
        }],
        axisLine: {
          lineStyle: {
            width: 20,
            color: this.getThresholdColors(config)
          }
        },
        pointer: {
          itemStyle: {
            color: color
          }
        },
        axisTick: {
          distance: -20,
          length: 8,
          lineStyle: {
            color: '#fff',
            width: 2
        }
        },
        splitLine: {
          distance: -20,
          length: 20,
          lineStyle: {
            color: '#fff',
            width: 4
          }
        },
        axisLabel: {
          color: '#333',
          distance: -40,
          fontSize: 12
        },
        title: {
          offsetCenter: [0, '-20%'],
          fontSize: 14,
          color: '#666'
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
    }

    return option;
  }

  private getThresholdColors(config: GaugeWidgetConfig): Array<[number, string]> {
    if (!config.showThreshold) {
      return [[1, config.colors.normal]];
    }

    const warningPercent = config.threshold.warning / config.max;
    const criticalPercent = config.threshold.critical / config.max;

    return [
      [warningPercent, config.colors.normal],
      [criticalPercent, config.colors.warning],
      [1, config.colors.critical]
    ];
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
