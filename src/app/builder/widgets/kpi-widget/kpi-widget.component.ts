import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { DatabaseService } from 'src/app/core/database.service';
import { ApiService } from 'src/app/core/api.service';

export interface KpiWidgetData {
  title: string;
  value: number | string;
  diff?: number;
  icon?: string;
  iconPosition?: 'left' | 'right' | 'top' | 'bottom';
  iconColor?: string;
  iconSize?: number;
  valueColor?: string;
  titleColor?: string;
  diffColor?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderRadius?: number;
  showTrend?: boolean;
  trendDirection?: 'up' | 'down' | 'neutral';
  format?: 'number' | 'currency' | 'percentage' | 'decimal';
  decimalPlaces?: number;
  prefix?: string;
  suffix?: string;
  thresholdWarning?: number;
  thresholdCritical?: number;
  showThresholds?: boolean;
}

@Component({
  selector: 'app-kpi-widget',
  templateUrl: './kpi-widget.component.html',
  styleUrls: ['./kpi-widget.component.css']
})
export class KpiWidgetComponent implements OnInit, OnChanges {
  @Input() title = 'KPI';
  @Input() value: number | string = 0;
  @Input() diff?: number;
  @Input() widget?: any; // Full widget object for advanced properties

  // Default values
  icon = 'fas fa-chart-line';
  iconPosition: 'left' | 'right' | 'top' | 'bottom' = 'left';
  iconColor = '#007bff';
  iconSize = 24;
  valueColor = '#333';
  titleColor = '#666';
  diffColor = '#28a745';
  backgroundColor = '#ffffff';
  borderColor = '#e9ecef';
  borderRadius = 8;
  showTrend = true;
  trendDirection: 'up' | 'down' | 'neutral' = 'neutral';
  format: 'number' | 'currency' | 'percentage' | 'decimal' = 'number';
  decimalPlaces = 2;
  prefix = '';
  suffix = '';
  thresholdWarning?: number;
  thresholdCritical?: number;
  showThresholds = false;

  // Computed properties
  formattedValue = '';
  thresholdClass = '';
  trendIcon = '';

  constructor(
    private databaseService: DatabaseService,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.updateProperties();
    this.processData();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widget'] || changes['value'] || changes['diff']) {
      this.updateProperties();
      this.processData();
    }
  }

  updateProperties() {
    if (this.widget) {
      this.icon = this.widget.icon || this.icon;
      this.iconPosition = this.widget.iconPosition || this.iconPosition;
      this.iconColor = this.widget.iconColor || this.iconColor;
      this.iconSize = this.widget.iconSize || this.iconSize;
      this.valueColor = this.widget.valueColor || this.valueColor;
      this.titleColor = this.widget.titleColor || this.titleColor;
      this.diffColor = this.widget.diffColor || this.diffColor;
      this.backgroundColor = this.widget.backgroundColor || this.backgroundColor;
      this.borderColor = this.widget.borderColor || this.borderColor;
      this.borderRadius = this.widget.borderRadius || this.borderRadius;
      this.showTrend = this.widget.showTrend !== undefined ? this.widget.showTrend : this.showTrend;
      this.format = this.widget.format || this.format;
      this.decimalPlaces = this.widget.decimalPlaces || this.decimalPlaces;
      this.prefix = this.widget.prefix || this.prefix;
      this.suffix = this.widget.suffix || this.suffix;
      this.thresholdWarning = this.widget.thresholdWarning;
      this.thresholdCritical = this.widget.thresholdCritical;
      this.showThresholds = this.widget.showThresholds || this.showThresholds;
    }

    this.updateTrendDirection();
    this.updateFormattedValue();
    this.updateThresholdClass();
  }

  processData() {
    console.log('Processing KPI widget:', this.widget);
    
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
    } else if (!this.value || this.value === 0) {
      this.generateSampleData();
    }
  }

  getDataFromDatabase() {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig.dataSource.storedQueryId;
    
    this.databaseService.executeQueryById(queryId).subscribe({
      next: (data) => {
        if (data && data.data.length > 0) {
          const arrData = data.data || [];

          // Get field mappings from data binding configuration
          const valueField = this.widget.valueField;
          const formulaType = this.widget.formulaType;

          //get array of values
          const values = arrData.map((item:any) => this.parseNumericValue(item[valueField]));
          let result = 0;
          
          // Extract values using mapped field names
          switch (formulaType) {
            case 'sum':
              result = values.reduce((acc: number, val: number) => acc + val, 0);
              break;
            case 'average':
              result = values.length ? values.reduce((acc: number, val: number) => acc + val, 0) / values.length : 0;
              break;
            case 'count':
              result = arrData.length;
              break;
            case 'min':
              result = values.length ? Math.min(...values) : 0;
              break;
            case 'max':
              result = values.length ? Math.max(...values) : 0;
              break;
            default:
              console.warn(`Unknown formulaType: ${formulaType}`);
              result = 0;
          }

          this.value = result;
          this.diff = 0; //result - values.reduce((acc: number, val: number) => acc + val, 0);
          
          this.updateFormattedValue();
          this.updateTrendDirection();
          this.updateThresholdClass();
        }
      },
      error: (error) => {
        console.error('Error fetching KPI data from database:', error);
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
        if (response.success && response.data) {
          const arrData = response.data || [];
          // Get field mappings from data binding configuration
          const valueField = this.widget.valueField;
          const formulaType = this.widget.formulaType;

          //get array of values
          const values = arrData.map((item:any) => this.parseNumericValue(item[valueField]));
          let result = 0;
          
          // Extract values using mapped field names
          switch (formulaType) {
            case 'sum':
              result = values.reduce((acc: number, val: number) => acc + val, 0);
              break;
            case 'average':
              result = values.length ? values.reduce((acc: number, val: number) => acc + val, 0) / values.length : 0;
              break;
            case 'count':
              result = arrData.length;
              break;
            case 'min':
              result = values.length ? Math.min(...values) : 0;
              break;
            case 'max':
              result = values.length ? Math.max(...values) : 0;
              break;
            default:
              console.warn(`Unknown formulaType: ${formulaType}`);
              result = 0;
          }

          this.value = result;
          this.diff = 0; //result - values.reduce((acc: number, val: number) => acc + val, 0);
          
          
          this.updateFormattedValue();
          this.updateTrendDirection();
          this.updateThresholdClass();
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Error fetching KPI data from API:', error);
        this.generateSampleData();
      }
    });
  }

  processFileData() {
    // Process file data if available
    if (this.widget.data && this.widget.data.length > 0) {
      const arrData = this.widget.data || [];
      // Get field mappings from data binding configuration
      const valueField = this.widget.valueField;
      const formulaType = this.widget.formulaType;

      //get array of values
      const values = arrData.map((item:any) => this.parseNumericValue(item[valueField]));
      let result = 0;
      
      // Extract values using mapped field names
      switch (formulaType) {
        case 'sum':
          result = values.reduce((acc: number, val: number) => acc + val, 0);
          break;
        case 'average':
          result = values.length ? values.reduce((acc: number, val: number) => acc + val, 0) / values.length : 0;
          break;
        case 'count':
          result = arrData.length;
          break;
        case 'min':
          result = values.length ? Math.min(...values) : 0;
          break;
        case 'max':
          result = values.length ? Math.max(...values) : 0;
          break;
        default:
          console.warn(`Unknown formulaType: ${formulaType}`);
          result = 0;
      }

      this.value = result;
      this.diff = 0; //result - values.reduce((acc: number, val: number) => acc + val, 0);
      
    } else {
      this.generateSampleData();
    }
  }

  processComputedData() {
    // Process computed data if available
    if (this.widget.data) {
      const arrData = this.widget.data || [];
      const valueField = this.widget.valueField;
      const formulaType = this.widget.formulaType;

      //get array of values
      const values = arrData.map((item:any) => this.parseNumericValue(item[valueField]));
      let result = 0;
      
      // Extract values using mapped field names
      switch (formulaType) {
        case 'sum':
          result = values.reduce((acc: number, val: number) => acc + val, 0);
          break;
        case 'average':
          result = values.length ? values.reduce((acc: number, val: number) => acc + val, 0) / values.length : 0;
          break;
        case 'count':
          result = arrData.length;
          break;
        case 'min':
          result = values.length ? Math.min(...values) : 0;
          break;
        case 'max':
          result = values.length ? Math.max(...values) : 0;
          break;
        default:
          console.warn(`Unknown formulaType: ${formulaType}`);
          result = 0;
      }

      this.value = result;
      this.diff = 0; //result - values.reduce((acc: number, val: number) => acc + val, 0);
    } else {
      this.generateSampleData();
    }
  }

  generateSampleData() {
    this.value = Math.floor(Math.random() * 1000) + 100;
    this.diff = Math.floor(Math.random() * 20) - 10;
    this.updateFormattedValue();
    this.updateTrendDirection();
    this.updateThresholdClass();
  }

  /**
   * Parses a value to ensure it's numeric
   */
  private parseNumericValue(value: any): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  }

  updateTrendDirection() {
    if (this.diff !== undefined) {
      if (this.diff > 0) {
        this.trendDirection = 'up';
        this.trendIcon = 'fas fa-arrow-up';
      } else if (this.diff < 0) {
        this.trendDirection = 'down';
        this.trendIcon = 'fas fa-arrow-down';
      } else {
        this.trendDirection = 'neutral';
        this.trendIcon = 'fas fa-minus';
      }
    }
  }

  updateFormattedValue() {
    let numValue = typeof this.value === 'string' ? parseFloat(this.value) : this.value;
    
    if (isNaN(numValue)) {
      this.formattedValue = String(this.value);
      return;
    }

    switch (this.format) {
      case 'currency':
        this.formattedValue = this.prefix + numValue.toLocaleString('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: this.decimalPlaces,
          maximumFractionDigits: this.decimalPlaces
        });
        break;
      case 'percentage':
        this.formattedValue = this.prefix + numValue.toFixed(this.decimalPlaces) + '%' + this.suffix;
        break;
      case 'decimal':
        this.formattedValue = this.prefix + numValue.toFixed(this.decimalPlaces) + this.suffix;
        break;
      default: // number
        this.formattedValue = this.prefix + numValue.toLocaleString('en-US', {
          minimumFractionDigits: this.decimalPlaces,
          maximumFractionDigits: this.decimalPlaces
        }) + this.suffix;
    }
  }

  updateThresholdClass() {
    if (!this.showThresholds || this.thresholdWarning === undefined || this.thresholdCritical === undefined) {
      this.thresholdClass = '';
      return;
    }

    const numValue = typeof this.value === 'string' ? parseFloat(this.value) : this.value;
    if (isNaN(numValue)) {
      this.thresholdClass = '';
      return;
    }

    if (numValue >= this.thresholdCritical) {
      this.thresholdClass = 'threshold-critical';
    } else if (numValue >= this.thresholdWarning) {
      this.thresholdClass = 'threshold-warning';
    } else {
      this.thresholdClass = 'threshold-good';
    }
  }

  getIconStyle() {
    return {
      color: this.iconColor,
      fontSize: this.iconSize + 'px'
    };
  }

  getWidgetStyle() {
    return {
      backgroundColor: this.backgroundColor,
      borderColor: this.borderColor,
      borderRadius: this.borderRadius + 'px'
    };
  }
}
