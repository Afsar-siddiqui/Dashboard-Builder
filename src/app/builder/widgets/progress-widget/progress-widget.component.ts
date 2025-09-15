import { Component, Input, OnInit, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';
import { DatabaseService } from '../../../core/database.service';
import { ApiService } from '../../../core/api.service';
import { RealTimeDataService } from '../../../core/real-time-data.service';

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
export class ProgressWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() data: ProgressData[] = [];
  @Input() widget: any;

  config!: ProgressWidgetConfig;
  progressItems: Array<ProgressData & { percentage: number; color: string }> = [];
  
  private dataSubscription?: Subscription;
  private lastWidgetHash: string = '';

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

  constructor(
    private databaseService: DatabaseService,
    private apiService: ApiService,
    private realTimeDataService: RealTimeDataService
  ) {}

  ngOnInit(): void {
    this.updateConfig();
    this.processData();
    this.setupRealTimeData();
    this.startPropertyChangeDetection();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['widget']) {
      this.updateConfig();
      this.processData();
    }
  }

  ngOnDestroy(): void {
    if (this.dataSubscription) {
      this.dataSubscription.unsubscribe();
    }
  }

  /**
   * Update configuration from widget properties
   */
  private updateConfig(): void {
    this.config = { 
      ...this.defaultConfig, 
      ...this.widget?.properties,
      ...this.widget 
    };
    console.log('Progress Widget: Config updated:', this.config);
  }

  /**
   * Handle property changes from the properties panel
   */
  onPropertyChange(): void {
    console.log('Progress Widget: Property change detected, updating config...');
    this.updateConfig();
    this.updateProgressItems();
  }

  /**
   * Force update the progress items (can be called from parent component)
   */
  public forceUpdate(): void {
    console.log('Progress Widget: Force update called');
    this.updateConfig();
    this.updateProgressItems();
  }

  /**
   * Start property change detection using polling
   */
  private startPropertyChangeDetection(): void {
    setInterval(() => {
      if (this.widget) {
        const currentHash = this.generateWidgetHash(this.widget);
        if (currentHash !== this.lastWidgetHash) {
          console.log('Progress Widget: Property change detected via polling');
          this.lastWidgetHash = currentHash;
          this.onPropertyChange();
        }
      }
    }, 500);
  }

  /**
   * Generate a hash of relevant widget properties for change detection
   */
  private generateWidgetHash(widget: any): string {
    const relevantProps = {
      title: widget?.title,
      showValue: widget?.showValue,
      showPercentage: widget?.showPercentage,
      showLabel: widget?.showLabel,
      showDescription: widget?.showDescription,
      progressStyle: widget?.progressStyle,
      colorScheme: widget?.colorScheme,
      customColor: widget?.customColor,
      thresholdWarning: widget?.thresholdWarning,
      thresholdCritical: widget?.thresholdCritical,
      normalColor: widget?.normalColor,
      warningColor: widget?.warningColor,
      criticalColor: widget?.criticalColor,
      height: widget?.height,
      borderRadius: widget?.borderRadius,
      backgroundColor: widget?.backgroundColor,
      textColor: widget?.textColor,
      properties: widget?.properties
    };
    
    return JSON.stringify(relevantProps);
  }

  /**
   * Main data processing method - handles different data source types
   */
  processData(): void {
    console.log('Processing Progress Widget data:', this.widget);
    
    if (this.widget && this.widget.dataBinding) {
      const dataBinding = this.widget.dataBinding;
      
      if (dataBinding.dataSourceType === 'database') {
        this.getDataFromDatabase();
      } else if (dataBinding.dataSourceType === 'api') {
        this.getDataFromApi();
      } else if (dataBinding.dataSourceType === 'file') {
        this.processFileData();
      } else if (dataBinding.dataSourceType === 'computed') {
        this.processComputedData();
      } else {
        this.generateSampleData();
      }
    } else if (!this.data || this.data.length === 0) {
      this.generateSampleData();
    } else {
      this.processProgressData();
    }
  }

  /**
   * Process progress-specific data
   */
  private processProgressData(): void {
    console.log('Processing progress data:', this.data);
    this.updateProgressItems();
  }

  /**
   * Get data from database
   */
  private getDataFromDatabase(): void {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig.dataSource.storedQueryId;
    
    this.databaseService.executeQueryById(queryId).subscribe({
      next: (data: any) => {
        if (data && data.data.length > 0) {
          const arrData = data.data || [];
          this.transformToProgressData(arrData);
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Database query error:', error);
        this.generateSampleData();
      }
    });
  }

  /**
   * Get data from API
   */
  private getDataFromApi(): void {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const endpointId = dataBinding.dataSourceId;
    
    this.apiService.executeRequest(endpointId).subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          const arrData = response.data || [];
          this.transformToProgressData(arrData);
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('API request error:', error);
        this.generateSampleData();
      }
    });
  }

  /**
   * Process file data
   */
  private processFileData(): void {
    if (this.data && this.data.length > 0) {
      this.processProgressData();
    } else {
      this.generateSampleData();
    }
  }

  /**
   * Process computed data
   */
  private processComputedData(): void {
    if (this.data && this.data.length > 0) {
      this.processProgressData();
    } else {
      this.generateSampleData();
    }
  }

  /**
   * Transform raw data to progress data format
   */
  private transformToProgressData(rawData: any[]): void {
    console.log('Transforming raw data to progress format:', rawData);
    
    if (!rawData || rawData.length === 0) {
      this.generateSampleData();
      return;
    }

    const progressData: ProgressData[] = rawData.map((item, index) => {
      // Try to extract value and max from common field names
      const value = item[this.widget?.properties?.valueField || ''] || 0;
      const max = item[this.widget?.properties?.maxValueField || ''] || null;
      const label = item[this.widget?.properties?.labelField || ''] || '';
      const description = item[this.widget?.properties?.descriptionField || ''] || '';

      return {
        value: Number(value),
        max: Number(max),
        label: String(label),
        description: String(description)
      };
    });

    this.data = progressData;
    this.processProgressData();
  }

  /**
   * Generate sample data for demonstration
   */
  private generateSampleData(): void {
    console.log('Generating sample progress data');
    this.data = this.generateSampleProgressData();
    this.processProgressData();
  }

  /**
   * Generate sample progress data
   */
  private generateSampleProgressData(): ProgressData[] {
    return [
      {
        value: 75,
        max: 100,
        label: 'Project Completion',
        description: 'Overall project progress'
      },
      {
        value: 45,
        max: 80,
        label: 'Sales Target',
        description: 'Monthly sales progress'
      },
      {
        value: 90,
        max: 100,
        label: 'System Uptime',
        description: 'Server availability'
      },
      {
        value: 30,
        max: 50,
        label: 'User Adoption',
        description: 'New feature usage'
      }
    ];
  }

  /**
   * Setup real-time data updates
   */
  private setupRealTimeData(): void {
    if (this.dataSubscription) {
      this.dataSubscription.unsubscribe();
    }

    this.dataSubscription = this.realTimeDataService.dataUpdates$.subscribe(update => {
      if (this.isRelevantUpdate(update)) {
        console.log('Progress Widget: Real-time update received:', update);
        this.refreshData();
      }
    });
  }

  /**
   * Check if the update is relevant to this widget
   */
  private isRelevantUpdate(update: any): boolean {
    if (!this.widget || !this.widget.dataBinding) return false;
    
    const dataBinding = this.widget.dataBinding;
    
    // Check if update matches our data source
    if (dataBinding.dataSourceType === 'database') {
      return update.type === 'database' && 
             update.queryId === dataBinding.bindingConfig.dataSource.storedQueryId;
    } else if (dataBinding.dataSourceType === 'api') {
      return update.type === 'api' && 
             update.endpointId === dataBinding.dataSourceId;
    }
    
    return false;
  }

  /**
   * Refresh data from the current source
   */
  private refreshData(): void {
    console.log('Progress Widget: Refreshing data...');
    this.processData();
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
