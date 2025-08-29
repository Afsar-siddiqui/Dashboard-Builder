import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';

export interface ProgressData {
  value: number;
  max: number;
  label: string;
  description?: string;
}

export interface ProgressWidgetConfig {
  title: string;
  showValue: boolean;
  showPercentage: boolean;
  showLabel: boolean;
  showDescription: boolean;
  progressStyle: 'default' | 'striped' | 'animated' | 'gradient';
  colorScheme: 'auto' | 'custom' | 'threshold';
  customColor: string;
  threshold: {
    warning: number;
    critical: number;
  };
  colors: {
    normal: string;
    warning: string;
    critical: string;
  };
  height: number;
  borderRadius: number;
  backgroundColor: string;
  textColor: string;
}

@Component({
  selector: 'app-progress-widget',
  templateUrl: './progress-widget.component.html',
  styleUrls: ['./progress-widget.component.css']
})
export class ProgressWidgetComponent implements OnInit, OnChanges {
  @Input() data: ProgressData[] = [];
  @Input() widget: any;

  config!: ProgressWidgetConfig;
  progressItems: Array<ProgressData & { percentage: number; color: string }> = [];

  private defaultConfig: ProgressWidgetConfig = {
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
  };

  ngOnInit(): void {
    this.config = { ...this.defaultConfig, ...this.widget };
    this.updateProgressItems();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['widget']) {
      this.config = { ...this.defaultConfig, ...this.widget };
      this.updateProgressItems();
    }
  }

  private updateProgressItems(): void {
    this.progressItems = this.data.map(item => {
      const percentage = Math.min((item.value / item.max) * 100, 100);
      const color = this.getProgressColor(percentage);
      
      return {
        ...item,
        percentage,
        color
      };
    });
  }

  private getProgressColor(percentage: number): string {
    if (this.config.colorScheme === 'custom') {
      return this.config.customColor;
    }
    
    if (this.config.colorScheme === 'threshold') {
      if (percentage >= this.config.threshold.critical) {
        return this.config.colors.critical;
      } else if (percentage >= this.config.threshold.warning) {
        return this.config.colors.warning;
      } else {
        return this.config.colors.normal;
      }
    }
    
    // Auto color scheme - generate colors based on percentage
    if (percentage < 30) return '#dc3545';      // Red
    if (percentage < 60) return '#ffc107';      // Yellow
    if (percentage < 80) return '#17a2b8';      // Blue
    return '#28a745';                           // Green
  }

  getProgressBarClasses(): string {
    let classes = 'progress-bar';
    
    if (this.config.progressStyle === 'striped') {
      classes += ' progress-bar-striped';
    }
    
    if (this.config.progressStyle === 'animated') {
      classes += ' progress-bar-striped progress-bar-animated';
    }
    
    return classes;
  }

  getProgressBarStyles(color: string): any {
    const styles: any = {
      'background-color': color,
      'height': `${this.config.height}px`,
      'border-radius': `${this.config.borderRadius}px`
    };

    if (this.config.progressStyle === 'gradient') {
      styles['background'] = `linear-gradient(90deg, ${color}, ${this.lightenColor(color, 20)})`;
    }

    return styles;
  }

  private lightenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;
    
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
  }

  getContainerStyles(): any {
    return {
      'background-color': this.config.backgroundColor,
      'color': this.config.textColor
    };
  }
}
