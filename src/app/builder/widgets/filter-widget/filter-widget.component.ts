import { Component, Input, OnInit, OnChanges, SimpleChanges, Output, EventEmitter, OnDestroy } from '@angular/core';
import { DataBindingService } from '../../services/data-binding.service';
import { Subscription } from 'rxjs';
import { DatabaseService } from 'src/app/core/database.service';
import { ApiService } from 'src/app/core/api.service';

export interface FilterOption {
  value: string | number;
  label: string;
  count?: number;
}

export interface FilterWidgetConfig {
  title: string;
  filterType: 'dropdown' | 'checkbox' | 'radio' | 'search' | 'dateRange' | 'slider';
  placeholder: string;
  multiple: boolean;
  showCounts: boolean;
  defaultValue: string | number | (string | number)[];
  options: FilterOption[];
  minValue?: number;
  maxValue?: number;
  step?: number;
  backgroundColor: string;
  borderColor: string;
  borderRadius: number;
  textColor: string;
}

@Component({
  selector: 'app-filter-widget',
  templateUrl: './filter-widget.component.html',
  styleUrls: ['./filter-widget.component.css']
})
export class FilterWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() data: FilterOption[] = [];
  @Input() widget: any;
  @Output() filterChange = new EventEmitter<any>();

  config!: FilterWidgetConfig;
  selectedValues: (string | number)[] = [];
  searchTerm: string = '';
  sliderValue: number = 0;
  dateRange: { start: Date | null; end: Date | null } = { start: null, end: null };
  private subscription = new Subscription();

  private defaultConfig: FilterWidgetConfig = {
    title: 'Filter',
    filterType: 'dropdown',
    placeholder: 'Select options...',
    multiple: false,
    showCounts: true,
    defaultValue: '',
    options: [],
    backgroundColor: '#ffffff',
    borderColor: '#e9ecef',
    borderRadius: 8,
    textColor: '#333333'
  };

  constructor(
    private dataBindingService: DataBindingService,
    private databaseService: DatabaseService,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    this.config = { ...this.defaultConfig, ...this.widget };
    this.initializeDefaultValues();
    this.processData();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['widget']) {
      this.config = { ...this.defaultConfig, ...this.widget };
      this.initializeDefaultValues();
    }
    if (changes['data']) {
      this.config.options = this.data;
    }
  }

  private initializeDefaultValues(): void {
    if (this.config.defaultValue) {
      if (Array.isArray(this.config.defaultValue)) {
        this.selectedValues = [...this.config.defaultValue];
      } else {
        this.selectedValues = [this.config.defaultValue];
      }
    }
    
    if (this.config.filterType === 'slider' && this.config.defaultValue) {
      this.sliderValue = Number(this.config.defaultValue);
    }
  }

  onDropdownChange(event: any): void {
    const value = event.target.value;
    if (this.config.multiple) {
      if (event.target.checked) {
        this.selectedValues.push(value);
      } else {
        this.selectedValues = this.selectedValues.filter(v => v !== value);
      }
    } else {
      this.selectedValues = [value];
    }
    this.emitFilterChange();
  }

  onCheckboxChange(value: string | number, checked: boolean): void {
    if (checked) {
      if (!this.selectedValues.includes(value)) {
        this.selectedValues.push(value);
      }
    } else {
      this.selectedValues = this.selectedValues.filter(v => v !== value);
    }
    this.emitFilterChange();
  }

  onRadioChange(value: string | number): void {
    this.selectedValues = [value];
    this.emitFilterChange();
  }

  onSearchChange(): void {
    this.emitFilterChange();
  }

  onSliderChange(value: number): void {
    this.sliderValue = value;
    this.emitFilterChange();
  }

  onDateRangeChange(): void {
    this.emitFilterChange();
  }

  clearFilter(): void {
    this.selectedValues = [];
    this.searchTerm = '';
    this.sliderValue = this.config.minValue || 0;
    this.dateRange = { start: null, end: null };
    this.emitFilterChange();
  }

  private emitFilterChange(): void {
    let filterValue: any;
    
    switch (this.config.filterType) {
      case 'dropdown':
      case 'checkbox':
      case 'radio':
        filterValue = this.config.multiple ? this.selectedValues : this.selectedValues[0];
        break;
      case 'search':
        filterValue = this.searchTerm;
        break;
      case 'slider':
        filterValue = this.sliderValue;
        break;
      case 'dateRange':
        filterValue = this.dateRange;
        break;
      default:
        filterValue = this.selectedValues;
    }

    const filterEvent = {
      type: this.config.filterType,
      value: filterValue,
      widgetId: this.widget?.id,
      timestamp: new Date()
    };

    // Emit to parent component
    this.filterChange.emit(filterEvent);

    // Update data binding service if widget has an ID
    if (this.widget?.id) {
      this.dataBindingService.updateWidgetData(this.widget.id, filterValue, {
        filterType: this.config.filterType,
        selectedValues: this.selectedValues,
        searchTerm: this.searchTerm,
        sliderValue: this.sliderValue,
        dateRange: this.dateRange
      });
    }
  }

  getFilteredOptions(): FilterOption[] {
    if (this.config.filterType === 'search' && this.searchTerm) {
      return this.config.options.filter(option => 
        option.label.toLowerCase().includes(this.searchTerm.toLowerCase())
      );
    }
    return this.config.options;
  }

  isSelected(value: string | number): boolean {
    return this.selectedValues.includes(value);
  }

  getSelectedCount(): number {
    return this.selectedValues.length;
  }

  processData() {
    console.log('Processing filter widget:', this.widget);
    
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
    }
  }

  getDataFromDatabase() {
    if (!this.widget.dataBinding) return;
    
    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig.dataSource.storedQueryId;
    
    this.databaseService.executeQueryById(queryId).subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          this.data = data.map((item: any) => ({
            value: item.value || item.label,
            label: item.label || item.value,
            count: item.count || 0
          }));
          this.config.options = this.data;
        } else {
          this.generateSampleData();
        }
      },
      error: (error) => {
        console.error('Error fetching filter data from database:', error);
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
          this.config.options = this.data;
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Error fetching filter data from API:', error);
        this.generateSampleData();
      }
    });
  }

  processFileData() {
    // Process file data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      this.config.options = this.data;
    } else {
      this.generateSampleData();
    }
  }

  processComputedData() {
    // Process computed data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      this.config.options = this.data;
    } else {
      this.generateSampleData();
    }
  }

  generateSampleData() {
    this.data = [
      { value: 'option1', label: 'Option 1', count: 10 },
      { value: 'option2', label: 'Option 2', count: 15 },
      { value: 'option3', label: 'Option 3', count: 8 },
      { value: 'option4', label: 'Option 4', count: 12 },
      { value: 'option5', label: 'Option 5', count: 6 }
    ];
    this.config.options = this.data;
  }
}
