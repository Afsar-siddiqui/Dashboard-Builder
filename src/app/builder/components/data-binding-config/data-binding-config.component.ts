import { Component, OnInit, Input, Output, EventEmitter, OnDestroy } from '@angular/core';
import { DataBindingService, DataBinding, DataFlow } from '../../services/data-binding.service';
import { WidgetFactoryService } from '../../services/widget-factory.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-data-binding-config',
  templateUrl: './data-binding-config.component.html',
  styleUrls: ['./data-binding-config.component.css']
})
export class DataBindingConfigComponent implements OnInit, OnDestroy {
  @Input() selectedWidgetId: string | null = null;
  @Output() bindingCreated = new EventEmitter<DataBinding>();
  @Output() bindingRemoved = new EventEmitter<string>();

  availableWidgets: any[] = [];
  currentBindings: DataBinding[] = [];
  dataFlow: DataFlow[] = [];
  
  // Binding creation form
  newBinding = {
    sourceWidgetId: '',
    targetWidgetId: '',
    sourceProperty: 'value',
    targetProperty: 'data',
    transformation: 'filter'
  };

  // Available properties for different widget types
  availableProperties = {
    filter: ['value', 'selectedValues', 'filterValue'],
    chart: ['data', 'filteredData', 'selectedData'],
    table: ['data', 'filteredData', 'selectedRows'],
    kpi: ['value', 'data'],
    progress: ['data', 'progressItems']
  };

  // Available transformations
  availableTransformations = [
    { value: 'filter', label: 'Filter Data', description: 'Apply filters to data' },
    { value: 'aggregate', label: 'Aggregate Data', description: 'Group and summarize data' },
    { value: 'transform', label: 'Transform Data', description: 'Sort, limit, or format data' }
  ];

  showCreateForm = false;
  private subscription = new Subscription();

  constructor(
    private dataBindingService: DataBindingService,
    private widgetFactory: WidgetFactoryService
  ) {}

  ngOnInit(): void {
    this.loadAvailableWidgets();
    this.loadCurrentBindings();
    this.loadDataFlow();

    // Subscribe to binding updates
    this.subscription.add(
      this.dataBindingService.bindingUpdates$.subscribe((update: any) => {
        this.loadCurrentBindings();
        this.loadDataFlow();
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  /**
   * Load all available widgets for binding
   */
  loadAvailableWidgets(): void {
    this.availableWidgets = this.widgetFactory.getAllWidgets().map(widget => ({
      id: widget.type,
      label: widget.label,
      type: widget.type,
      category: widget.category
    }));
  }

  /**
   * Load current bindings for the selected widget
   */
  loadCurrentBindings(): void {
    if (this.selectedWidgetId) {
      this.currentBindings = this.dataBindingService.getWidgetBindings(this.selectedWidgetId);
    } else {
      this.currentBindings = this.dataBindingService.getAllBindings();
    }
  }

  /**
   * Load data flow information
   */
  loadDataFlow(): void {
    this.dataFlow = this.dataBindingService.getDataFlow();
  }

  /**
   * Get available source properties for a widget type
   */
  getAvailableSourceProperties(widgetType: string): string[] {
    const widget = this.availableWidgets.find(w => w.id === widgetType);
    if (!widget) return [];

    switch (widget.category) {
      case 'ui':
        return this.availableProperties.filter;
      case 'chart':
        return this.availableProperties.chart;
      case 'data':
        return this.availableProperties.table;
      default:
        return ['data', 'value'];
    }
  }

  /**
   * Get available target properties for a widget type
   */
  getAvailableTargetProperties(widgetType: string): string[] {
    const widget = this.availableWidgets.find(w => w.id === widgetType);
    if (!widget) return [];

    switch (widget.category) {
      case 'chart':
        return this.availableProperties.chart;
      case 'data':
        return this.availableProperties.table;
      case 'ui':
        return this.availableProperties.kpi;
      default:
        return ['data', 'value'];
    }
  }

  /**
   * Create a new data binding
   */
  createBinding(): void {
    if (!this.newBinding.sourceWidgetId || !this.newBinding.targetWidgetId) {
      return;
    }

    const bindingId = this.dataBindingService.createBinding(
      this.newBinding.sourceWidgetId,
      this.newBinding.targetWidgetId,
      this.newBinding.sourceProperty,
      this.newBinding.targetProperty,
      this.newBinding.transformation
    );

    // Reset form
    this.newBinding = {
      sourceWidgetId: '',
      targetWidgetId: '',
      sourceProperty: 'value',
      targetProperty: 'data',
      transformation: 'filter'
    };

    this.showCreateForm = false;
    this.loadCurrentBindings();
    this.loadDataFlow();

    // Emit event
    const binding = this.dataBindingService.getAllBindings().find(b => b.id === bindingId);
    if (binding) {
      this.bindingCreated.emit(binding);
    }
  }

  /**
   * Remove a data binding
   */
  removeBinding(bindingId: string): void {
    if (this.dataBindingService.removeBinding(bindingId)) {
      this.loadCurrentBindings();
      this.loadDataFlow();
      this.bindingRemoved.emit(bindingId);
    }
  }

  /**
   * Toggle binding active state
   */
  toggleBinding(binding: DataBinding): void {
    binding.active = !binding.active;
    // Note: In a real implementation, you'd update this in the service
    this.loadCurrentBindings();
  }

  /**
   * Get widget label by type
   */
  getWidgetLabel(widgetType: string): string {
    const widget = this.availableWidgets.find(w => w.id === widgetType);
    return widget ? widget.label : widgetType;
  }

  /**
   * Get binding description
   */
  getBindingDescription(binding: DataBinding): string {
    const sourceLabel = this.getWidgetLabel(binding.sourceWidgetId);
    const targetLabel = this.getWidgetLabel(binding.targetWidgetId);
    const transformation = binding.transformation ? ` (${binding.transformation})` : '';
    
    return `${sourceLabel} → ${targetLabel}${transformation}`;
  }

  /**
   * Get binding status class
   */
  getBindingStatusClass(binding: DataBinding): string {
    return binding.active ? 'binding-active' : 'binding-inactive';
  }

  /**
   * Export bindings configuration
   */
  exportBindings(): void {
    const config = this.dataBindingService.exportBindings();
    const blob = new Blob([config], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dashboard-bindings.json';
    a.click();
    window.URL.revokeObjectURL(url);
  }

  /**
   * Import bindings configuration
   */
  importBindings(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const config = e.target.result;
        if (this.dataBindingService.importBindings(config)) {
          this.loadCurrentBindings();
          this.loadDataFlow();
        }
      };
      reader.readAsText(file);
    }
  }

  /**
   * Clear all bindings
   */
  clearAllBindings(): void {
    if (confirm('Are you sure you want to clear all data bindings? This action cannot be undone.')) {
      this.dataBindingService.clearAllBindings();
      this.loadCurrentBindings();
      this.loadDataFlow();
    }
  }

  /**
   * Get binding count
   */
  getBindingCount(): number {
    return this.currentBindings.length;
  }

  /**
   * Get active binding count
   */
  getActiveBindingCount(): number {
    return this.currentBindings.filter(b => b.active).length;
  }
}
