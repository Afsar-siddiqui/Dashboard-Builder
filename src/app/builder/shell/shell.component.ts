import { Component, OnInit, OnDestroy } from '@angular/core';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { GridsterConfig, GridsterItem } from 'angular-gridster2';
import { DashboardStateService } from '../../core/dashboard-state.service';
import { DataSourceService, DataSourceDefinition, DataSourceKind } from '../../core/data-source.service';
import { DataFetchService } from '../../core/data-fetch.service';
import { WidgetFactoryService } from '../services/widget-factory.service';
import { WidgetDataBindingService, WidgetDataBinding } from '../../core/widget-data-binding.service';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { DatabaseService } from '../../core/database.service';
import { FileUploadService } from '../../core/file-upload.service';
import { HttpClient } from '@angular/common/http';
import { PermissionService } from '../../core/permission.service';
import { AuthService } from '../../core/auth.service';
import { DashboardService, Dashboard, DashboardCreateRequest, DashboardUpdateRequest } from '../../core/dashboard.service';

/**
 * Shell Component - Main Dashboard Builder Interface
 * 
 * This component serves as the primary interface for building and managing dashboards.
 * It provides a drag-and-drop grid layout system, widget management, data binding,
 * and comprehensive dashboard configuration capabilities.
 * 
 * Features:
 * - Grid-based dashboard layout with Angular Gridster2
 * - Widget palette and management
 * - Data source integration and binding
 * - Real-time data updates and filtering
 * - Power BI-style advanced features
 * - Export and sharing capabilities
 * - Progressive data loading and performance optimization
 */
@Component({
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  styleUrls: ['./shell.component.css']
})
export class ShellComponent implements OnInit, OnDestroy {
  /**
   * Grid configuration for the dashboard layout
   * Configures drag-and-drop, resizing, and grid behavior
   */
  gridOptions: GridsterConfig = {
    draggable: { enabled: true, start: undefined, stop: () => this.dashboardState.saveToLocalStorage() },
    resizable: { enabled: true, start: undefined, stop: () => this.dashboardState.saveToLocalStorage() },
    pushItems: true,
    minCols: 12,
    maxCols: 24, // Increased from 12 to allow more horizontal space
    minRows: 12,
    maxRows: 500, // Increased from 100 to allow many more widgets
    margin: 8,
    displayGrid: 'onDrag&Resize',
    dropOverItems: true,
    dropOverItemsCallback: (item: GridsterItem, item2: GridsterItem, event: DragEvent) => {
      // This will be called when dropping over existing items
      return false; // Don't allow dropping over existing items
    },
    // Additional flexible options
    pushDirections: { north: true, east: true, south: true, west: true },
    pushResizeItems: true,
    swap: true,
    swapWhileDragging: true
  } as GridsterConfig;

  /** Array of grid items representing dashboard widgets */
  items: GridsterItem[] = [];

  /** Available widgets that can be added to the dashboard */
  widgetPalette: any[] = [];

  /** Flag to show/hide the data source picker */
  showDsPicker = false;
  
  /** Currently selected data source definition */
  selectedDs: DataSourceDefinition | null = null;
  
  /** Currently selected grid item/widget */
  selectedItem: GridsterItem | null = null;
  
  /** Index of the selected color for theming */
  selectedColorIndex: number | null = null;
  
  /** List of all available data sources */
  availableDataSources: DataSourceDefinition[] = [];
  
  /** Name of the current dashboard */
  dashboardName: string = 'Untitled Dashboard';
  
  /** Flag indicating if there are unsaved changes */
  hasUnsavedChanges: boolean = false;
  
  /** Flag to show/hide the properties panel */
  propertiesPanelVisible: boolean = false;

  /** Current dashboard from API */
  currentDashboard: Dashboard | null = null;
  
  /** List of available dashboards from API */
  availableDashboards: Dashboard[] = [];

  // Permission properties
  /** Observable for dashboard creation permission */
  canCreateDashboard$ = this.permissionService.canCreateDashboard();
  
  /** Observable for dashboard editing permission */
  canEditDashboard$ = this.permissionService.canEditDashboard();
  
  /** Observable for dashboard deletion permission */
  canDeleteDashboard$ = this.permissionService.canDeleteDashboard();
  
  /** Observable for dashboard sharing permission */
  canShareDashboard$ = this.permissionService.canShareDashboard();
  
  /** Observable for dashboard publishing permission */
  canPublishDashboard$ = this.permissionService.canPublishDashboard();
  
  /** Observable for data source creation permission */
  canCreateDataSource$ = this.permissionService.canCreateDataSource();
  
  /** Observable for data source editing permission */
  canEditDataSource$ = this.permissionService.canEditDataSource();
  
  /** Observable for data source deletion permission */
  canDeleteDataSource$ = this.permissionService.canDeleteDataSource();
  
  /** Observable for data source testing permission */
  canTestDataSource$ = this.permissionService.canTestDataSource();

  // Data preview properties
  /** Preview data from the selected data source */
  dataSourcePreview: any = null;
  
  /** Flag to show/hide the data preview section */
  showDataPreviewSection: boolean = false;

  // Data binding form properties
  /** Type of data binding (e.g., 'chart', 'table', 'gauge') */
  newBindingType: string = '';
  
  /** Selected data source for binding */
  newBindingSource: string = '';
  
  /** X-axis field for chart bindings */
  newBindingXAxis: string = '';
  
  /** Y-axis field for chart bindings (comma-separated for multiple) */
  newBindingYAxis: string = '';
  
  /** Update frequency for data binding */
  newBindingUpdateFrequency: string = 'manual';
  
  /** Data limit for binding operations */
  newBindingDataLimit: string = '100';
  
  // Axis field management properties
  
  /** Selected fields for Y-axis mapping */
  selectedYAxisFields: string[] = [];
  
  /** Selected fields for legend mapping */
  selectedLegendFields: string[] = [];
  
  /** Selected fields for multiple series mapping */
  selectedMultiplesFields: string[] = [];
  
  /** Selected fields for tooltip mapping */
  selectedTooltipFields: string[] = [];
  
  // Multi-series chart configuration
  /** Flag to enable multi-series mode */
  enableMultiSeriesMode: boolean = false;
  
  /** Maximum number of Y-axis fields allowed */
  maxYAxisFields: number = 5;
  
  /** Available fields from the current data source */
  availableFields: string[] = [];

  /** Available executed queries for database connections */
  availableExecutedQueries: any[] = [];

  /** Available stored queries for the selected database connection */
  availableStoredQueries: any[] = [];

  /** Selected stored query for data binding */
  selectedStoredQuery: string = '';
  
  /** Selected executed query for data binding */
  selectedExecutedQuery: string = '';
  
  /** Selected table fields for table widgets */
  selectedTableFields: string[] = [];

  // Data pagination and performance settings
  /** Number of records per page for data display */
  dataPageSize: number = 50;
  
  /** Maximum records for chart rendering */
  maxChartRecords: number = 100;
  
  /** Enable smart data sampling for charts */
  enableDataSampling: boolean = true;

  /** Subscription management for cleanup */
  private subscription = new Subscription();

  // Performance and loading states
  /** Flag indicating if data is currently loading */
  isDataLoading: boolean = false;
  
  /** Error message from data loading operations */
  dataLoadError: string | null = null;

  // Power BI Style Features
  // Advanced data sampling and aggregation
  /** Enable Power BI-style data sampling */
  enablePowerBISampling: boolean = true;
  
  /** Strategy for data sampling (random, systematic, stratified) */
  samplingStrategy: 'random' | 'systematic' | 'stratified' = 'stratified';
  
  /** Maximum sample size for data sampling */
  maxSampleSize: number = 1000;
  
  /** Enable drill-down functionality */
  enableDrillDown: boolean = true;
  
  /** Enable drill-through functionality */
  enableDrillThrough: boolean = true;
  
  // Progressive loading states
  /** Flag indicating if progressive loading is active */
  isProgressiveLoading: boolean = false;
  
  /** Percentage of data loaded during progressive loading */
  loadedDataPercentage: number = 0;
  
  /** Current data chunk being processed */
  currentDataChunk: number = 0;
  
  /** Total number of data chunks to process */
  totalDataChunks: number = 0;
  
  // Advanced filtering and slicing
  /** Active filters applied to the dashboard */
  activeFilters: Map<string, any[]> = new Map();
  
  /** Slicer values for cross-filtering */
  slicerValues: Map<string, any[]> = new Map();
  
  /** Enable cross-filtering between widgets */
  enableCrossFiltering: boolean = true;
  
  // Data refresh and real-time
  /** Auto-refresh interval in milliseconds */
  autoRefreshInterval: number = 30000; // 30 seconds
  
  /** Flag indicating if auto-refresh is enabled */
  isAutoRefreshEnabled: boolean = false;
  
  /** Timestamp of the last data refresh */
  lastRefreshTime: Date | null = null;
  
  /** History of refresh operations with status and record counts */
  refreshHistory: Array<{timestamp: Date, status: string, recordCount: number}> = [];
  
  // Export and sharing
  /** Available export formats for dashboard data */
  exportFormats: string[] = ['csv', 'excel', 'pdf', 'image'];
  
  /** Enable data sharing functionality */
  enableDataSharing: boolean = true;

  // Track selected widget and its binding state
  /** Map of widget IDs to their binding configurations */
  private selectedWidgetBindings: Map<string, any> = new Map();
  
  /** Map of widget IDs to their current data */
  private selectedWidgetData: Map<string, any> = new Map();

  /**
   * Constructor for ShellComponent
   * 
   * Initializes the component with required services and sets up initial state.
   * Configures data source selection and loads available data sources.
   * 
   * @param dashboardState - Service for managing dashboard state and persistence
   * @param dataSources - Service for managing data source definitions
   * @param dataFetch - Service for fetching data from various sources
   * @param widgetFactory - Service for creating and managing widgets
   * @param widgetDataBindingService - Service for managing widget data bindings
   * @param apiService - Service for API operations
   * @param databaseService - Service for database operations
   * @param fileUploadService - Service for file upload operations
   * @param http - Angular HTTP client for making requests
   */
  constructor(
    public readonly dashboardState: DashboardStateService,
    private readonly dataSources: DataSourceService,
    private readonly dataFetch: DataFetchService,
    private readonly widgetFactory: WidgetFactoryService,
    private readonly widgetDataBindingService: WidgetDataBindingService,
    private readonly apiService: ApiService,
    private readonly databaseService: DatabaseService,
    private readonly fileUploadService: FileUploadService,
    private readonly http: HttpClient,
    private readonly permissionService: PermissionService,
    private readonly authService: AuthService,
    private readonly dashboardService: DashboardService
  ) {
    this.selectedDs = this.dataSources.getSelected();
    if (!this.selectedDs) {
      this.showDsPicker = true;
    }
    // Initialize items from dashboard state
    this.items = this.dashboardState.items;
    // Load available data sources
    this.loadAvailableDataSources();
  }

  /**
   * Lifecycle hook that is called after data-bound properties are initialized
   * 
   * Sets up subscriptions to dashboard state changes, data source updates,
   * and widget binding changes. Loads the widget palette and initializes
   * the component state.
   */
  ngOnInit() {
    // Load all available widgets from the factory
    this.loadWidgetPalette();

    // Load dashboards from API
    this.loadDashboardsFromAPI();

    // Subscribe to dashboard state changes
    this.subscription.add(
      this.dashboardState.items$.subscribe(items => {
        this.items = items;
        // Track changes for unsaved changes detection
        if (this.items.length > 0) {
          this.onItemsChanged();
        }
      })
    );
    
    // Subscribe to data source changes
    this.subscription.add(
      this.dataSources.dataSources$.subscribe(sources => {
        this.availableDataSources = sources;
      })
    );

    // Subscribe to binding changes to automatically update widget data
    this.subscription.add(
      this.widgetDataBindingService.bindings$.subscribe(bindings => {
        // Update widget data when bindings change
        this.updateWidgetDataFromBindings(bindings);
      })
    );

    // Load data bindings from localStorage
    this.loadDataBindingsFromState();
    
    // Refresh all widgets with their data bindings after a short delay
    setTimeout(() => {
      this.refreshAllWidgetsWithBindings();
    }, 1000);
  }

  /**
   * Loads data bindings from localStorage and applies them to widgets
   */
  private loadDataBindingsFromState(): void {
    // Load data bindings from each widget
    this.items.forEach(widget => {
      const dataBinding = (widget as any).dataBinding;
      if (dataBinding && dataBinding.isActive) {
        // Create binding in the widget data binding service
        this.widgetDataBindingService.createBinding(
          (widget as any).id,
          dataBinding.dataSourceType as 'api' | 'database' | 'file' | 'computed',
          dataBinding.dataSourceId,
          dataBinding.bindingConfig
        );
        
        // Update widget data with the binding
        this.updateWidgetDataFromBinding(dataBinding.id, dataBinding.bindingConfig?.dataMapping?.isMultiSeries || false, widget);
        
        console.log('Loaded data binding from widget:', dataBinding.id, 'for widget:', (widget as any).id);
      }
    });
  }

  /**
   * Refreshes all widgets with their data bindings
   * This ensures that all widgets have their live data applied
   */
  private refreshAllWidgetsWithBindings(): void {
    console.log('Refreshing all widgets with data bindings...');
    
    this.items.forEach(widget => {
      const dataBinding = (widget as any).dataBinding;
      
      if (dataBinding && dataBinding.isActive) {
        console.log('Refreshing widget with data binding:', (widget as any).id);
        this.updateWidgetDataFromBinding(dataBinding.id, dataBinding.bindingConfig?.dataMapping?.isMultiSeries || false, widget);
      }
    });
    
    console.log('All widgets refreshed with data bindings');
  }

  /**
   * Manually refresh a specific widget's data binding
   * This method can be called from the browser console for testing
   */
  refreshWidgetDataBinding(widgetId: string): void {
    const widget = this.items.find(item => (item as any).id === widgetId);
    if (!widget) {
      console.error('Widget not found:', widgetId);
      return;
    }

    const dataBinding = (widget as any).dataBinding;
    if (!dataBinding || !dataBinding.isActive) {
      console.error('No active data binding found for widget:', widgetId);
      return;
    }

    console.log('Refreshing data binding for widget:', widgetId);
    this.updateWidgetDataFromBinding(dataBinding.id, dataBinding.bindingConfig?.dataMapping?.isMultiSeries || false, widget);
  }

  /**
   * Test method to verify data binding persistence
   * This method can be called from the browser console for testing
   */
  testDataBindingPersistence(): void {
    console.log('=== Data Binding Persistence Test ===');
    
    // Test 1: Check current data bindings in widgets
    const currentBindings = this.dashboardState.getAllDataBindings();
    console.log('Current data bindings in widgets:', currentBindings);
    
    // Test 2: Check localStorage directly
    const rawData = localStorage.getItem('dashboard_state_v1');
    if (rawData) {
      const parsed = JSON.parse(rawData);
      console.log('Raw localStorage data:', parsed);
      console.log('Items with data bindings:', parsed.items.filter((item: any) => item.dataBinding));
    }
    
    // Test 3: Check widget data binding service
    const serviceBindings = this.widgetDataBindingService.getAllBindings();
    console.log('Widget data binding service bindings:', serviceBindings);
    
    // Test 4: Check if widgets have binding data
    this.items.forEach(item => {
      if ((item as any).dataBinding) {
        console.log(`Widget ${(item as any).id} has data binding:`, (item as any).dataBinding);
      }
      if ((item as any).bindingData) {
        console.log(`Widget ${(item as any).id} has binding data:`, (item as any).bindingData);
      }
    });
    
    console.log('=== End Test ===');
  }

  /**
   * Loads the widget palette with all available widgets
   * 
   * Retrieves widgets from the widget factory and formats them for display
   * in the palette. Each widget includes type, label, and icon information.
   */
  private loadWidgetPalette(): void {
    // Get all widgets from the factory and format them for the palette
    const allWidgets = this.widgetFactory.getAllWidgets();
    this.widgetPalette = allWidgets.map(widget => ({
      type: widget.type,
      label: widget.label,
      icon: widget.icon
    }));
  }

  /**
   * Load dashboards from API
   */
  private loadDashboardsFromAPI(): void {
    this.dashboardService.getDashboards({ limit: 100 }).subscribe({
      next: (response) => {
        if (response.success) {
          this.availableDashboards = response.data;
          console.log('Loaded dashboards from API:', this.availableDashboards.length);
        }
      },
      error: (error) => {
        console.error('Error loading dashboards from API:', error);
        this.showNotification('Failed to load dashboards', 'error');
      }
    });
  }

  // Dashboard Management Methods
  
  /**
   * Saves the current dashboard to local storage
   * 
   * Creates a dashboard data object with current items, data sources,
   * and metadata. Ensures the dashboard has a valid name and saves
   * the state for persistence.
   */
  saveDashboard() {
    if (this.dashboardName.trim() === '') {
      this.dashboardName = 'Untitled Dashboard';
    }
    
    const dashboardData = {
      name: this.dashboardName,
      description: `Dashboard created on ${new Date().toLocaleDateString()}`,
      layoutConfig: this.items,
      widgetsConfig: this.items.map(item => ({
        id: (item as any).id,
        type: (item as any).type,
        label: (item as any).label,
        data: (item as any).data
      })),
      dataBindings: this.dashboardState.getAllDataBindings(),
      themeConfig: {
        selectedColorIndex: this.selectedColorIndex,
        // Add other theme settings as needed
      },
      isPublic: false,
      isTemplate: false
    };

    if (this.currentDashboard) {
      // Update existing dashboard
      this.dashboardService.updateDashboard(this.currentDashboard.id, dashboardData).subscribe({
        next: (response) => {
          if (response.success) {
            this.currentDashboard = response.data;
            this.hasUnsavedChanges = false;
            this.showNotification('Dashboard updated successfully!', 'success');
            this.loadDashboardsFromAPI(); // Refresh the list
          } else {
            this.showNotification('Failed to update dashboard', 'error');
          }
        },
        error: (error) => {
          console.error('Error updating dashboard:', error);
          this.showNotification('Failed to update dashboard', 'error');
        }
      });
    } else {
      // Create new dashboard
      this.dashboardService.createDashboard(dashboardData).subscribe({
        next: (response) => {
          if (response.success) {
            this.currentDashboard = response.data;
            this.hasUnsavedChanges = false;
            this.showNotification('Dashboard saved successfully!', 'success');
            this.loadDashboardsFromAPI(); // Refresh the list
          } else {
            this.showNotification('Failed to save dashboard', 'error');
          }
        },
        error: (error) => {
          console.error('Error creating dashboard:', error);
          this.showNotification('Failed to save dashboard', 'error');
        }
      });
    }
  }

  newDashboard() {
    if (this.hasUnsavedChanges) {
      const confirmed = confirm('You have unsaved changes. Are you sure you want to create a new dashboard? All unsaved changes will be lost.');
      if (!confirmed) {
        return;
      }
    }
    
    this.createNewDashboard();
  }

  private createNewDashboard() {
    // Reset everything
    this.items = [];
    this.selectedItem = null;
    this.dashboardName = 'Untitled Dashboard';
    this.hasUnsavedChanges = false;
    this.currentDashboard = null;
    
    // Clear dashboard state
    this.dashboardState.clearItems();
    
    // Show notification
    this.showNotification('New dashboard created!', 'info');
  }

  loadDashboard(dashboardId: string | number) {
    if (this.hasUnsavedChanges) {
      const confirmed = confirm('You have unsaved changes. Are you sure you want to load another dashboard? All unsaved changes will be lost.');
      if (!confirmed) {
        return;
      }
    }
    
    const id = typeof dashboardId === 'string' ? parseInt(dashboardId) : dashboardId;
    
    this.dashboardService.getDashboard(id).subscribe({
      next: (response) => {
        if (response.success) {
          const dashboard = response.data;
          this.currentDashboard = dashboard;
          this.dashboardName = dashboard.name;
          
          // Load layout configuration
          if (dashboard.layoutConfig && Array.isArray(dashboard.layoutConfig)) {
            this.items = dashboard.layoutConfig;
          } else {
            this.items = [];
          }
          
          // Load data bindings - they should already be in the items from layoutConfig
          // The dataBindings from database are now stored inside each widget
          // No need to process them separately as they're already part of the widget structure
          
          // Load theme configuration
          if (dashboard.themeConfig && dashboard.themeConfig.selectedColorIndex !== undefined) {
            this.selectedColorIndex = dashboard.themeConfig.selectedColorIndex;
          }
          
          this.hasUnsavedChanges = false;
          
          // Update dashboard state
          this.dashboardState.setItems(this.items);
          
          this.showNotification(`Dashboard "${dashboard.name}" loaded successfully!`, 'success');
        } else {
          this.showNotification('Dashboard not found!', 'error');
        }
      },
      error: (error) => {
        console.error('Error loading dashboard:', error);
        this.showNotification('Failed to load dashboard', 'error');
      }
    });
  }


  /**
   * Gets a list of all saved dashboards with metadata
   * 
   * @returns Array of dashboard objects with id, name, timestamps, and item count
   */
  getDashboardList(): any[] {
    return this.availableDashboards.map((dashboard: Dashboard) => ({
      id: dashboard.id,
      name: dashboard.name,
      createdAt: dashboard.createdAt,
      updatedAt: dashboard.updatedAt,
      itemCount: dashboard.layoutConfig ? dashboard.layoutConfig.length : 0
    }));
  }

  /**
   * Deletes a specific dashboard by ID
   * 
   * Shows confirmation dialog and removes the dashboard from local storage
   * 
   * @param dashboardId - The ID of the dashboard to delete
   */
  deleteDashboard(dashboardId: string | number) {
    const confirmed = confirm('Are you sure you want to delete this dashboard? This action cannot be undone.');
    if (!confirmed) {
      return;
    }
    
    const id = typeof dashboardId === 'string' ? parseInt(dashboardId) : dashboardId;
    
    this.dashboardService.deleteDashboard(id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showNotification('Dashboard deleted successfully!', 'success');
          this.loadDashboardsFromAPI(); // Refresh the list
          
          // If this was the current dashboard, clear it
          if (this.currentDashboard && this.currentDashboard.id === id) {
            this.createNewDashboard();
          }
        } else {
          this.showNotification('Failed to delete dashboard', 'error');
        }
      },
      error: (error) => {
        console.error('Error deleting dashboard:', error);
        this.showNotification('Failed to delete dashboard', 'error');
      }
    });
  }

  /**
   * Deletes the currently active dashboard
   * 
   * Shows detailed confirmation dialog with dashboard information.
   * If the dashboard is saved, removes it from storage.
   * Always creates a new empty dashboard after deletion.
   */
  deleteCurrentDashboard() {
    // Show confirmation dialog
    const dashboardInfo = this.dashboardName === 'Untitled Dashboard' ? 
      'this dashboard' : `"${this.dashboardName}"`;
    
    const confirmed = confirm(
      `Are you sure you want to delete ${dashboardInfo}?\n\n` +
      `This will permanently remove:\n` +
      `• ${this.items.length} widget(s)\n` +
      `• All configurations and settings\n\n` +
      `This action cannot be undone.`
    );
    
    if (!confirmed) {
      return;
    }
    
    if (this.currentDashboard) {
      // Delete from API
      this.dashboardService.deleteDashboard(this.currentDashboard.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.showNotification('Current dashboard deleted successfully!', 'success');
            this.loadDashboardsFromAPI(); // Refresh the list
          } else {
            this.showNotification('Failed to delete dashboard', 'error');
          }
        },
        error: (error) => {
          console.error('Error deleting dashboard:', error);
          this.showNotification('Failed to delete dashboard', 'error');
        }
      });
    } else {
      // Just clear current dashboard
      this.showNotification('Current dashboard cleared!', 'info');
    }
    
    // Create new empty dashboard
    this.createNewDashboard();
  }


  /**
   * Shows a notification message to the user
   * 
   * Creates a Bootstrap alert element and displays it in the top-right corner.
   * Auto-removes after 5 seconds.
   * 
   * @param message - The message to display
   * @param type - The type of notification (success, error, info, warning)
   */
  private showNotification(message: string, type: 'success' | 'error' | 'info' | 'warning') {
    // Create a simple notification element
    const notification = document.createElement('div');
    notification.className = `alert alert-${type === 'error' ? 'danger' : type} alert-dismissible fade show position-fixed`;
    notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    notification.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 5000);
  }

  /**
   * Tracks changes to detect unsaved modifications
   * 
   * Called when dashboard items are modified to set the unsaved changes flag.
   */
  onItemsChanged() {
    this.hasUnsavedChanges = true;
  }

  /**
   * Toggles the visibility of the properties panel
   * 
   * Switches between showing and hiding the properties panel for widget configuration.
   */
  togglePropertiesPanel() {
    this.propertiesPanelVisible = !this.propertiesPanelVisible;
  }

  /**
   * Closes the properties panel and clears selection
   * 
   * Hides the properties panel and resets the selected item to null.
   */
  closePropertiesPanel() {
    this.propertiesPanelVisible = false;
    this.selectedItem = null;
  }

  /**
   * Opens a color picker for a specific color index
   * 
   * Creates a color input element and triggers it to allow color selection.
   * Updates the selected item's colors when a new color is chosen.
   * 
   * @param index - The index of the color to modify
   */
  openColorPicker(index: number) {
    // Create a color input element and trigger it
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = this.selectedItem?.['colors']?.[index] || '#000000';
    colorInput.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement;
      if (this.selectedItem && this.selectedItem['colors']) {
        this.selectedItem['colors'][index] = target.value;
        this.updateChartColors(this.selectedItem);
      }
    });
    colorInput.click();
  }

  /**
   * Adds a new color to the selected item's color palette
   * 
   * Initializes the colors array if it doesn't exist and adds a new color.
   * Updates the chart colors after adding the new color.
   */
  addColor() {
    if (this.selectedItem) {
      if (!this.selectedItem['colors']) {
        this.selectedItem['colors'] = [...this.getDefaultColors()];
      }
      this.selectedItem['colors'].push('#000000');
      this.updateChartColors(this.selectedItem);
    }
  }

  /**
   * Removes a color from the selected item's color palette
   * 
   * Removes the color at the specified index, ensuring at least one color remains.
   * Updates the chart colors after removal.
   * 
   * @param index - The index of the color to remove
   */
  removeColor(index: number) {
    if (this.selectedItem && this.selectedItem['colors'] && this.selectedItem['colors'].length > 1) {
      this.selectedItem['colors'].splice(index, 1);
      this.updateChartColors(this.selectedItem);
    }
  }

  /**
   * Gets the default series colors for charts
   * 
   * @returns Array of default color values for chart series
   */
  getDefaultSeriesColors(): string[] {
    return ['#5470c6']; // Start with only one color
  }

  /**
   * Updates the color of a specific series in the selected item
   * 
   * Modifies the series color at the specified index and updates the chart.
   * Saves the changes to the dashboard state and closes the color picker.
   * 
   * @param index - The index of the series color to update
   * @param color - The new color value
   */
  updateSeriesColor(index: number, color: string) {
    if (this.selectedItem) {
      if (!this.selectedItem['seriesColors']) {
        this.selectedItem['seriesColors'] = [...this.getDefaultSeriesColors()];
      }
      this.selectedItem['seriesColors'][index] = color;
      
      // Update the chart colors immediately
      this.updateChartColors(this.selectedItem);
      
      // Save to dashboard state
      this.dashboardState.updateItem(this.selectedItem);
      
      // Close the color picker after selection
      this.selectedColorIndex = null;
    }
  }

  /**
   * Adds a new color series to the selected item
   * 
   * Initializes the series colors array if needed and adds a new random color.
   * Updates the chart and saves the changes to the dashboard state.
   */
  addColorSeries() {
    if (this.selectedItem) {
      if (!this.selectedItem['seriesColors']) {
        this.selectedItem['seriesColors'] = [...this.getDefaultSeriesColors()];
      }
      
      // Add a new color (random or from default palette)
      const newColor = this.getRandomColor();
      this.selectedItem['seriesColors'].push(newColor);
      
      // Update the chart
      this.updateChartColors(this.selectedItem);
      
      // Save to dashboard state
      this.dashboardState.updateItem(this.selectedItem);
    }
  }

  /**
   * Removes a series color from the selected item
   * 
   * Removes the series color at the specified index, ensuring at least one color remains.
   * Updates the chart and saves the changes to the dashboard state.
   * 
   * @param index - The index of the series color to remove
   */
  removeSeriesColor(index: number) {
    if (this.selectedItem && this.selectedItem['seriesColors'] && this.selectedItem['seriesColors'].length > 1) {
      this.selectedItem['seriesColors'].splice(index, 1);
      
      // Update the chart
      this.updateChartColors(this.selectedItem);
      
      // Save to dashboard state
      this.dashboardState.updateItem(this.selectedItem);
    }
  }

  /**
   * Resets the selected item's colors to default series colors
   * 
   * Replaces the current series colors with the default color palette.
   * Updates the chart display and saves the changes to the dashboard state.
   */
  resetToDefaultColors() {
    if (this.selectedItem) {
      this.selectedItem['seriesColors'] = [...this.getDefaultSeriesColors()];
      
      // Update the chart
      this.updateChartColors(this.selectedItem);
      
      // Save to dashboard state
      this.dashboardState.updateItem(this.selectedItem);
    }
  }

  /**
   * Applies a predefined chart theme to the selected item
   * 
   * Sets series colors based on the selected theme (dark, light, colorful, professional).
   * For single-series charts, only uses the first color from the theme.
   * Updates the chart display and saves the changes.
   */
  applyChartTheme() {
    if (this.selectedItem && this.selectedItem['chartTheme']) {
      const theme = this.selectedItem['chartTheme'];
      let colors: string[] = [];
      
      switch (theme) {
        case 'dark':
          colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f'];
          break;
        case 'light':
          colors = ['#f7fbff', '#deebf7', '#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#08519c'];
          break;
        case 'colorful':
          colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57', '#ff9ff3', '#54a0ff', '#5f27cd'];
          break;
        case 'professional':
          colors = ['#2ecc71', '#3498db', '#9b59b6', '#e74c3c', '#f39c12', '#1abc9c', '#34495e', '#95a5a6'];
          break;
        default:
          colors = this.getDefaultSeriesColors();
      }
      
      // For single-series charts, only use the first color
      if (this.selectedItem['type'] === 'bar' || this.selectedItem['type'] === 'line' || 
          this.selectedItem['type'] === 'area' || this.selectedItem['type'] === 'scatter') {
        colors = [colors[0]]; // Only first color for single-series charts
      }
      
      this.selectedItem['seriesColors'] = colors;
      this.updateChartColors(this.selectedItem);
      this.dashboardState.updateItem(this.selectedItem);
    }
  }

  /**
   * Updates the chart colors for a given item
   * 
   * Sets the item's colors array based on available series colors, primary color,
   * or default colors. This method ensures consistent color management across
   * different chart types and configurations.
   * 
   * @param item - The gridster item to update colors for
   */
  updateChartColors(item: any) {
    if (item['seriesColors'] && item['seriesColors'].length > 0) {
      // Use series colors if available
      item['colors'] = [...item['seriesColors']];
    } else if (item['primaryColor']) {
      // Fallback to primary color
      item['colors'] = [item['primaryColor']];
    } else {
      // Default to single color
      item['colors'] = this.getDefaultSeriesColors();
    }
  }

  /**
   * Handles color input events from color picker inputs
   * 
   * Processes color changes from HTML color inputs and updates the corresponding
   * series color or chart colors. Supports both indexed and general color updates.
   * 
   * @param event - The color input change event
   * @param index - Optional index for updating specific series colors
   */
  onColorInput(event: Event, index?: number) {
    const target = event.target as HTMLInputElement;
    if (target && target.value) {
      if (index !== undefined) {
        this.updateSeriesColor(index, target.value);
      } else {
        this.updateChartColors(this.selectedItem);
      }
    }
  }

  /**
   * Handles property changes for the selected item
   * 
   * Preserves critical gridster position properties (x, y, cols, rows) when updating
   * the item in the dashboard state. Refreshes table columns for table widgets
   * and ensures proper state management.
   */
  onPropertyChange() {
    if (this.selectedItem) {
      // Preserve the critical gridster position properties
      const preservedProps = {
        x: this.selectedItem.x,
        y: this.selectedItem.y,
        cols: this.selectedItem.cols,
        rows: this.selectedItem.rows
      };
      
      // Update the item in the dashboard state without creating a new reference
      this.dashboardState.updateItem(this.selectedItem);
      
      // Ensure gridster position properties are maintained
      this.selectedItem.x = preservedProps.x;
      this.selectedItem.y = preservedProps.y;
      this.selectedItem.cols = preservedProps.cols;
      this.selectedItem.rows = preservedProps.rows;
      
      // Refresh table columns if this is a table widget
      if (this.selectedItem['type'] === 'table') {
        //this.refreshTableColumns();
      }
      
      // Mark as having unsaved changes
      this.hasUnsavedChanges = true;
    }
  }

  /**
   * Refreshes the table columns cache to force regeneration
   * 
   * Clears the cached table columns array to trigger regeneration
   * when getTableColumns() is called next.
   */
  private refreshTableColumns(): void {
    // Clear the cached columns to force regeneration
    this._tableColumns = [];
    // This will trigger getTableColumns() to regenerate the array
  }

  // Table Column Management Methods
  /** Cached table columns to avoid regeneration on every call */
  private _tableColumns: any[] = [];
  
  /**
   * Gets the table columns configuration for the selected table widget
   * 
   * Generates column configuration from actual data or sample data if no data exists.
   * Each column includes key, label, type, visibility, order, alignment, and sortability.
   * 
   * @returns Array of column configuration objects
   */
  getTableColumns(): any[] {
    if (this.selectedItem && this.selectedItem['type'] === 'table') {
      // First try to get columns from the actual data
      if (this.selectedItem['data'] && this.selectedItem['data'].length > 0) {
        const firstRow = this.selectedItem['data'][0];
        if (firstRow) {
          this._tableColumns = Object.keys(firstRow).map((key, index) => ({
            key: key,
            label: this.formatColumnLabel(key),
            type: this.detectColumnType(key, firstRow[key]),
            visible: this.getColumnVisibility(key),
            order: this.getColumnOrder(key, index),
            align: this.getColumnAlignment(key, firstRow[key]),
            sortable: true
          }));
        }
      } else {
        // If no data yet, generate sample data to get columns
        const sampleData = this.widgetFactory.getSampleData('table');
        if (sampleData && sampleData.length > 0) {
          const firstRow = sampleData[0];
          this._tableColumns = Object.keys(firstRow).map((key, index) => ({
            key: key,
            label: this.formatColumnLabel(key),
            type: this.detectColumnType(key, firstRow[key]),
            visible: this.getColumnVisibility(key),
            order: this.getColumnOrder(key, index),
            align: this.getColumnAlignment(key, firstRow[key]),
            sortable: true
          }));
        }
      }
    }
    return this._tableColumns;
  }

  /**
   * Gets the visibility state of a table column
   * 
   * @param key - The column key to check
   * @returns True if the column should be visible, false otherwise
   */
  private getColumnVisibility(key: string): boolean {
    if (this.selectedItem && this.selectedItem['columnVisibility']) {
      return this.selectedItem['columnVisibility'][key] !== false;
    }
    return true; // Default to visible
  }

  /**
   * Gets the display order of a table column
   * 
   * @param key - The column key to check
   * @param defaultIndex - The default index if no custom order is set
   * @returns The display order index of the column
   */
  private getColumnOrder(key: string, defaultIndex: number): number {
    if (this.selectedItem && this.selectedItem['columnOrder']) {
      const orderIndex = this.selectedItem['columnOrder'].indexOf(key);
      return orderIndex !== -1 ? orderIndex : defaultIndex;
    }
    return defaultIndex;
  }

  /**
   * Gets the count of visible table columns
   * 
   * @returns Number of columns that are currently visible
   */
  getVisibleColumnsCount(): number {
    return this.getTableColumns().filter(col => col.visible).length;
  }

  /**
   * Gets the total count of table columns
   * 
   * @returns Total number of columns regardless of visibility
   */
  getTotalColumnsCount(): number {
    return this.getTableColumns().length;
  }

  /**
   * Track function for table column ngFor loops
   * 
   * @param index - The index of the column
   * @param column - The column object
   * @returns The column key for tracking
   */
  trackByTableColumn(index: number, column: any): string {
    return column.key;
  }

  /**
   * Handles drag and drop reordering of table columns
   * 
   * Updates both the local column array and the selected item's column order
   * when columns are reordered via drag and drop.
   * 
   * @param event - The drag and drop event containing previous and current indices
   */
  onTableColumnDrop(event: CdkDragDrop<any[]>): void {
    if (this.selectedItem && this.selectedItem['type'] === 'table') {
      // Move the item in the local array first
      moveItemInArray(this._tableColumns, event.previousIndex, event.currentIndex);
      
      // Update the order in the selected item
      if (!this.selectedItem['columnOrder']) {
        this.selectedItem['columnOrder'] = this._tableColumns.map(col => col.key);
      } else {
        // Reorder the column order array
        const columnOrder = [...this.selectedItem['columnOrder']];
        const movedColumn = columnOrder[event.previousIndex];
        columnOrder.splice(event.previousIndex, 1);
        columnOrder.splice(event.currentIndex, 0, movedColumn);
        this.selectedItem['columnOrder'] = columnOrder;
      }
      
      // Update order property in the local array
      this._tableColumns.forEach((col, index) => {
        col.order = index;
      });
      
      this.onPropertyChange();
    }
  }

  /**
   * Handles changes to table column visibility
   * 
   * Updates the column visibility configuration in the selected item
   * and triggers a table refresh to apply the changes.
   */
  onTableColumnVisibilityChange(col:any=true): void {
    if (this.selectedItem && this.selectedItem['type'] === 'table') {
      // Update the column visibility in the selected item
      if (!this.selectedItem['columnVisibility']) {
        this.selectedItem['columnVisibility'] = {};
      }
      
      this.selectedItem!['columnVisibility'][col.key] = col.visible;
      //console.log('columns', columns);
      
      // Force change detection and update
      this.onPropertyChange();
      
      // Force refresh of the table widget
      //this.forceTableRefresh();
    }
  }

  /**
   * Forces a refresh of the table widget without affecting position
   * 
   * Creates a new reference for the selected item to trigger change detection
   * while preserving the gridster position properties.
   */
  private forceTableRefresh(): void {
    // Force change detection without affecting position
    if (this.selectedItem) {
      // Preserve position properties
      const preservedProps = {
        x: this.selectedItem.x,
        y: this.selectedItem.y,
        cols: this.selectedItem.cols,
        rows: this.selectedItem.rows
      };
      
      // Create new reference for change detection
      this.selectedItem = { ...this.selectedItem };
      
      // Restore position properties
      this.selectedItem.x = preservedProps.x;
      this.selectedItem.y = preservedProps.y;
      this.selectedItem.cols = preservedProps.cols;
      this.selectedItem.rows = preservedProps.rows;
    }
  }

  /**
   * Toggles the visibility of a specific table column
   * 
   * @param column - The column object to toggle visibility for
   */
  toggleTableColumnVisibility(column: any): void {
    column.visible = !column.visible;
    this.onTableColumnVisibilityChange();
  }

  /**
   * Resets table column configuration to defaults
   * 
   * Removes custom column order, visibility, and color settings,
   * returning the table to its default state.
   */
  resetTableColumns(): void {
    if (this.selectedItem && this.selectedItem['type'] === 'table') {
      // Reset column order, visibility, and colors
      delete this.selectedItem['columnOrder'];
      delete this.selectedItem['columnVisibility'];
      delete this.selectedItem['columnColors'];
      this.onPropertyChange();
    }
  }

  // Column Color Management Methods
  
  /**
   * Gets the text color for a specific table column
   * 
   * @param columnKey - The key of the column to get the color for
   * @returns The text color for the column, or default if not set
   */
  getColumnTextColor(columnKey: string): string {
    if (this.selectedItem && this.selectedItem['columnColors'] && this.selectedItem['columnColors'][columnKey]) {
      return this.selectedItem['columnColors'][columnKey].textColor || '#333333';
    }
    return '#333333'; // Default text color
  }

  /**
   * Gets the background color for a specific table column
   * 
   * @param columnKey - The key of the column to get the background color for
   * @returns The background color for the column, or default if not set
   */
  getColumnBackgroundColor(columnKey: string): string {
    if (this.selectedItem && this.selectedItem['columnColors'] && this.selectedItem['columnColors'][columnKey]) {
      return this.selectedItem['columnColors'][columnKey].backgroundColor || '#ffffff';
    }
    return '#ffffff'; // Default background color
  }

  /**
   * Handles changes to column text color
   * 
   * Updates the text color for a specific column when the color input changes.
   * Initializes the column colors structure if it doesn't exist.
   * 
   * @param columnKey - The key of the column to update
   * @param event - The color input change event
   */
  onColumnTextColorChange(columnKey: string, event: Event): void {
    const target = event.target as HTMLInputElement;
    const color = target.value;
    
    if (this.selectedItem && this.selectedItem['type'] === 'table') {
      if (!this.selectedItem['columnColors']) {
        this.selectedItem['columnColors'] = {};
      }
      if (!this.selectedItem['columnColors'][columnKey]) {
        this.selectedItem['columnColors'][columnKey] = {};
      }
      
      this.selectedItem['columnColors'][columnKey].textColor = color;
      this.onPropertyChange();
    }
  }

  /**
   * Handles changes to column background color
   * 
   * Updates the background color for a specific column when the color input changes.
   * Initializes the column colors structure if it doesn't exist.
   * 
   * @param columnKey - The key of the column to update
   * @param event - The color input change event
   */
  onColumnBackgroundColorChange(columnKey: string, event: Event): void {
    const target = event.target as HTMLInputElement;
    const color = target.value;
    
    if (this.selectedItem && this.selectedItem['type'] === 'table') {
      if (!this.selectedItem['columnColors']) {
        this.selectedItem['columnColors'] = {};
      }
      if (!this.selectedItem['columnColors'][columnKey]) {
        this.selectedItem['columnColors'][columnKey] = {};
      }
      
      this.selectedItem['columnColors'][columnKey].backgroundColor = color;
      this.onPropertyChange();
    }
  }

  /**
   * Resets the colors for a specific column to defaults
   * 
   * Removes custom text and background colors for the specified column.
   * Cleans up empty columnColors objects to maintain clean state.
   * 
   * @param columnKey - The key of the column to reset colors for
   */
  resetColumnColors(columnKey: string): void {
    if (this.selectedItem && this.selectedItem['columnColors'] && this.selectedItem['columnColors'][columnKey]) {
      delete this.selectedItem['columnColors'][columnKey];
      
      // Clean up empty columnColors object
      if (Object.keys(this.selectedItem['columnColors']).length === 0) {
        delete this.selectedItem['columnColors'];
      }
      
      this.onPropertyChange();
    }
  }

  // Helper methods for column management
  
  /**
   * Formats a column key into a readable label
   * 
   * Converts camelCase or snake_case keys into Title Case labels
   * by adding spaces before capital letters and capitalizing the first letter.
   * 
   * @param key - The column key to format
   * @returns A formatted, human-readable column label
   */
  private formatColumnLabel(key: string): string {
    return key.replace(/([A-Z])/g, ' $1')
              .replace(/^./, str => str.toUpperCase())
              .trim();
  }

  /**
   * Detects the data type of a column based on its value
   * 
   * Analyzes the value to determine if it's a number, boolean, date, email, URL, or text.
   * Uses pattern matching for date strings and common formats.
   * 
   * @param key - The column key (for context)
   * @param value - The value to analyze
   * @returns The detected data type as a string
   */
  private detectColumnType(key: string, value: any): string {
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (value instanceof Date) return 'date';
    if (typeof value === 'string') {
      // Check if it's a date string
      if (value.match(/^\d{4}-\d{2}-\d{2}/)) return 'date';
      // Check if it's an email
      if (value.includes('@')) return 'email';
      // Check if it's a URL
      if (value.startsWith('http')) return 'url';
      return 'text';
    }
    return 'text';
  }

  /**
   * Determines the appropriate text alignment for a column based on its data type
   * 
   * Numbers are right-aligned, booleans and dates are center-aligned,
   * and text is left-aligned for optimal readability.
   * 
   * @param key - The column key (for context)
   * @param value - The value to determine alignment for
   * @returns The CSS text-align value ('left', 'center', or 'right')
   */
  private getColumnAlignment(key: string, value: any): string {
    if (typeof value === 'number') return 'right';
    if (typeof value === 'boolean') return 'center';
    if (value instanceof Date) return 'center';
    return 'left';
  }

  /**
   * Selects a color series for editing
   * 
   * Sets the selectedColorIndex to allow editing of a specific color
   * in the series color palette.
   * 
   * @param index - The index of the color series to select
   */
  selectColorSeries(index: number) {
    this.selectedColorIndex = index;
  }

  /**
   * Gets the available color palette options
   * 
   * Returns a comprehensive array of colors organized by category:
   * blues, reds, purples, pinks, greens, oranges, dark colors, bright colors,
   * and professional colors for chart theming.
   * 
   * @returns Array of hex color values for the color palette
   */
  getColorPalette(): string[] {
    return [
      // Blues
      '#1f77b4', '#aec7e8', '#2ca02c', '#98df8a',
      // Reds
      '#d62728', '#ff9896', '#ff7f0e', '#ffbb78',
      // Purples
      '#9467bd', '#c5b0d5', '#8c564b', '#c49c94',
      // Pinks/Magentas
      '#e377c2', '#f7b6d3', '#7f7f7f', '#c7c7c7',
      // Greens
      '#17becf', '#9edae5', '#2ecc71', '#58d68d',
      // Oranges
      '#f39c12', '#f8c471', '#e74c3c', '#ec7063',
      // Dark colors
      '#34495e', '#566573', '#2c3e50', '#45516b',
      // Bright colors
      '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4',
      '#feca57', '#ff9ff3', '#54a0ff', '#5f27cd',
      // Professional colors
      '#6c5ce7', '#74b9ff', '#00b894', '#fdcb6e',
      '#e84393', '#636e72', '#00cec9', '#a29bfe'
    ];
  }

  /**
   * Tests the query configuration for the selected item
   * 
   * Validates that the selected item has both a query and data source configured.
   * Currently shows a mock success message, but in a real implementation
   * would execute the query against the data source.
   */
  testQuery() {
    if (!this.selectedItem || !this.selectedItem['query'] || !this.selectedItem['dataSource']) {
      return;
    }
    
    // For now, just show a success message
    // In a real implementation, this would execute the query against the data source
    console.log('Testing query:', this.selectedItem['query']);
    alert('Query test successful! (This is a mock implementation)');
  }

  /**
   * Loads data for the selected item based on its configuration
   * 
   * Checks if the selected item has a valid query and data source.
   * Loads sample data based on the chart type and updates the dashboard state.
   * In a real implementation, this would execute the query and load real data.
   */
  loadData() {
    if (!this.selectedItem || !this.selectedItem['query'] || !this.selectedItem['dataSource']) {
      return;
    }
    
    // For now, load sample data based on chart type
    // In a real implementation, this would execute the query and load real data
    /* if (this.selectedItem['type']) {
      this.selectedItem['data'] = this.widgetFactory.getSampleData(this.selectedItem['type']);
      this.dashboardState.updateItem(this.selectedItem);
      console.log('Data loaded for chart type:', this.selectedItem['type']);
    } */
  }

  /**
   * Lifecycle hook that is called when the component is destroyed
   * 
   * Unsubscribes from all subscriptions to prevent memory leaks
   * and ensure proper cleanup of resources.
   */
  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  /**
   * Handles drag and drop events from the widget palette to the gridster
   * 
   * Processes widget drops by calculating the optimal grid position,
   * creating a new widget instance, and adding it to the dashboard.
   * Includes intelligent positioning to avoid overlaps and ensure
   * widgets are placed in valid grid locations.
   * 
   * @param event - The drag and drop event containing drop coordinates and widget type
   */
  handleDrop(event: CdkDragDrop<any>) {
    // Only process drops from widget palette to gridster
    if (event.previousContainer === event.container) {
      return; // Same container, ignore
    }

    const widgetType = event.item.data.type;
    
    // Get the gridster element and calculate drop position
    const gridsterElement = document.querySelector('gridster') as HTMLElement;
    if (!gridsterElement) {
      return;
    }

    // Get the drop coordinates relative to the gridster container
    const gridsterRect = gridsterElement.getBoundingClientRect();
    const dropX = event.dropPoint.x - gridsterRect.left;
    const dropY = event.dropPoint.y - gridsterRect.top;
    
    // Debug logging
    console.log('Drop event:', {
      dropPoint: event.dropPoint,
      gridsterRect: gridsterRect,
      relativeDrop: { x: dropX, y: dropY }
    });

    // Calculate grid position based on gridster's cell size and margins
    const cellWidth = 100; // Approximate cell width including margin
    const cellHeight = 100; // Approximate cell height including margin
    
    // Convert to grid coordinates
    let x = Math.floor(dropX / cellWidth);
    let y = Math.floor(dropY / cellHeight);
    
    // Get widget dimensions from factory
    const widgetConfig = this.widgetFactory.getWidgetConfig(widgetType);
    const widgetCols = widgetConfig?.defaultCols || 4;
    const widgetRows = widgetConfig?.defaultRows || 3;
    
    // Ensure coordinates are within bounds
    x = Math.max(0, Math.min(x, 24 - widgetCols)); // maxCols - widget cols
    y = Math.max(0, Math.min(y, 500 - widgetRows)); // maxRows - widget rows

    // Find the best available position if the calculated position is occupied
    const finalPosition = this.findBestPosition(x, y, widgetCols, widgetRows);
    
    // Debug logging for position calculation
    console.log('Position calculation:', {
      calculated: { x, y },
      final: finalPosition,
      cellSize: { width: cellWidth, height: cellHeight }
    });

    // Use the widget factory to create a new widget instance
    const newWidget = this.widgetFactory.createWidget(widgetType, finalPosition);
    
    // Update the position to the calculated final position
    newWidget.x = finalPosition.x;
    newWidget.y = finalPosition.y;

    //add the new widget to the dashboard state, it will store also in localStorage
    this.dashboardState.addItem(newWidget);
    this.selectedItem = newWidget;
  }

  /**
   * Finds the best available position for a widget with given dimensions
   * 
   * First tries the desired position, then searches in expanding circles
   * to find the nearest available position that can accommodate the widget.
   * Uses distance calculation to minimize widget displacement.
   * 
   * @param desiredX - The desired X coordinate
   * @param desiredY - The desired Y coordinate
   * @param cols - The number of columns the widget requires
   * @param rows - The number of rows the widget requires
   * @returns The best available position coordinates
   */
  private findBestPosition(desiredX: number, desiredY: number, cols: number, rows: number): { x: number, y: number } {
    // First try the desired position
    if (this.isPositionAvailable(desiredX, desiredY, cols, rows)) {
      return { x: desiredX, y: desiredY };
    }

    // If desired position is occupied, find the nearest available position
    let bestX = desiredX;
    let bestY = desiredY;
    let minDistance = Infinity;

    // Search in expanding circles around the desired position
    for (let radius = 1; radius <= 5; radius++) {
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
          const testX = desiredX + dx;
          const testY = desiredY + dy;
          
          // Check bounds
          if (testX < 0 || testX + cols > 24 || testY < 0 || testY + rows > 500) {
            continue;
          }

          // Check if position is available
          if (this.isPositionAvailable(testX, testY, cols, rows)) {
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < minDistance) {
              minDistance = distance;
              bestX = testX;
              bestY = testY;
            }
          }
        }
      }
      
      // If we found a position, use it
      if (minDistance < Infinity) {
        break;
      }
    }

    // If no position found, use the top-left corner
    if (minDistance === Infinity) {
      return { x: 0, y: 0 };
    }

    return { x: bestX, y: bestY };
  }

  /**
   * Checks if a position is available for a widget with given dimensions
   * 
   * Iterates through all grid cells that the widget would occupy and checks
   * if any existing items overlap with those positions. Returns false if
   * any overlap is detected, true if the position is completely free.
   * 
   * @param x - The X coordinate to check
   * @param y - The Y coordinate to check
   * @param cols - The number of columns the widget requires
   * @param rows - The number of rows the widget requires
   * @returns True if the position is available, false if occupied
   */
  private isPositionAvailable(x: number, y: number, cols: number, rows: number): boolean {
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const testX = x + i;
        const testY = y + j;
        
        // Check if any existing item occupies this position
        for (const item of this.items) {
          if (testX >= item.x && testX < item.x + item.cols &&
              testY >= item.y && testY < item.y + item.rows) {
            return false;
          }
        }
      }
    }
    return true;
  }

  /**
   * Gets the title for the properties panel based on the selected item type
   * 
   * Returns a descriptive title that indicates what type of properties
   * are being displayed (Chart Properties, Table Properties, etc.).
   * 
   * @returns The title string for the properties panel
   */
  getPropertiesTitle(): string {
    if (!this.selectedItem) return 'Properties';
    
    const type = this.selectedItem['type'];
    switch (type) {
      case 'bar':
      case 'line':
      case 'pie':
      case 'donut':
      case 'area':
      case 'scatter':
      case 'stacked':
        return 'Chart Properties';
      case 'table':
        return 'Table Properties';
      case 'kpi':
        return 'KPI Properties';
      default:
        return 'Widget Properties';
    }
  }

  /**
   * Checks if an item is a chart widget
   * 
   * @param item - The item to check
   * @returns True if the item is a chart widget, false otherwise
   */
  isChartWidget(item: any): boolean {
    return ['bar', 'line', 'pie', 'donut', 'area', 'scatter', 'stacked'].includes(item['type']);
  }

  /**
   * Gets the primary color for an item
   * 
   * @param item - The item to get the color for
   * @returns The primary color or a default color if none is set
   */
  getPrimaryColor(item: any): string {
    return item['primaryColor'] || '#5470c6';
  }

  /**
   * Generates a random color from a predefined palette
   * 
   * @returns A random hex color value
   */
  getRandomColor(): string {
    const colors = ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  /**
   * Gets the default color palette for charts
   * 
   * @returns Array of default hex color values
   */
  getDefaultColors(): string[] {
    return ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272', '#fc8452', '#9a60b4'];
  }

  /**
   * Removes an item from the dashboard
   * 
   * Removes the specified item from the dashboard state and clears
   * the selection if the removed item was selected.
   * 
   * @param item - The item to remove
   */
  removeItem(item: any) {
    // Remove data binding for this widget
    this.dashboardState.removeDataBindingFromWidget(item.id);
    
    this.dashboardState.removeItemById(item.id);
    if (this.selectedItem === item) {
      this.selectedItem = null;
    }
  }

  /**
   * Handles filter changes from filter widgets
   * 
   * Currently logs filter events. In a full implementation, this would
   * implement cross-widget filtering logic to update data in other widgets
   * based on the filter selection.
   * 
   * @param filterEvent - The filter change event object
   */
  onFilterChange(filterEvent: any) {
    console.log('Filter changed:', filterEvent);
    // TODO: Implement cross-widget filtering logic
    // This could update data in other widgets based on the filter
  }

  /**
   * Handles data binding creation events
   * 
   * Currently logs binding creation events. In a full implementation,
   * this would set up the data flow between data sources and widgets.
   * 
   * @param binding - The binding object that was created
   */
  onBindingCreated(binding: any) {
    console.log('Data binding created:', binding);
    // TODO: Implement binding logic
  }

  /**
   * Handles data binding removal events
   * 
   * Currently logs binding removal events. In a full implementation,
   * this would clean up data connections and update affected widgets.
   * 
   * @param bindingId - The ID of the binding that was removed
   */
  onBindingRemoved(bindingId: string) {
    console.log('Data binding removed:', bindingId);
    // TODO: Implement binding removal logic
  }

  /**
   * Opens the template library modal
   * 
   * Uses the Bootstrap modal API to display the template library modal,
   * allowing users to browse and import dashboard templates.
   */
  openTemplateLibrary() {
    // Use Bootstrap modal API to open the template library
    const modal = document.getElementById('templateLibraryModal');
    if (modal) {
      const bootstrapModal = new (window as any).bootstrap.Modal(modal);
      bootstrapModal.show();
    }
  }

  /**
   * Opens the AI assistant modal
   * 
   * Uses the Bootstrap modal API to display the AI assistant modal,
   * providing intelligent help and suggestions for dashboard creation.
   */
  openAIAssistant() {
    // Use Bootstrap modal API to open the AI assistant
    const modal = document.getElementById('aiAssistantModal');
    if (modal) {
      const bootstrapModal = new (window as any).bootstrap.Modal(modal);
      bootstrapModal.show();
    }
  }

  /**
   * Opens the data management modal
   * 
   * Uses the Bootstrap modal API to display the data management modal,
   * allowing users to configure data sources and manage data bindings.
   */
  openDataManagement() {
    // Use Bootstrap modal API to open the data management
    const modal = document.getElementById('dataManagementModal');
    if (modal) {
      const bootstrapModal = new (window as any).bootstrap.Modal(modal);
      bootstrapModal.show();
    }
  }

  /**
   * Gets available API endpoints for data binding
   * 
   * Retrieves real API endpoints from the API service for use in
   * data binding configuration. Returns an empty array if the service
   * is not available.
   * 
   * @returns Array of available API endpoints
   */
  getAvailableApiEndpoints(): any[] {
    // Get real API endpoints from the API service
    try {
      return this.apiService.getEndpoints();
    } catch (error) {
      console.error('Failed to get API endpoints:', error);
      return [];
    }
  }

  /**
   * Gets available database connections for data binding
   * 
   * Retrieves real database connections from the database service for use in
   * data binding configuration. Maps connection objects to a simplified format
   * suitable for the UI.
   * 
   * @returns Array of available database connections with id, name, and type
   */
  getAvailableConnections(): any[] {
    try {
      // This method needs to be updated to handle Observable
      // For now, return empty array and let the component handle it
      return [];
    } catch (error) {
      console.error('Failed to get database connections:', error);
      return [];
    }
  }

  /**
   * Gets available files for data binding
   * 
   * Retrieves uploaded files from the file upload service for use in
   * data binding configuration. Maps file objects to a simplified format
   * with id, name, and type information.
   * 
   * @returns Array of available files with id, name, and type
   */
  getAvailableFiles(): any[] {
    // Get real files from the file upload service
    try {
      // Get files from the file upload service
      const files = this.fileUploadService.getUploadHistory();
      return files.map((file: any) => ({
        id: file.fileName, // Use fileName as ID since FileUploadResult doesn't have an id
        name: file.fileName,
        type: file.fileName.split('.').pop()?.toUpperCase() || 'Unknown'
      }));
    } catch (error) {
      console.error('Failed to get files:', error);
      return [];
    }
  }

  // Data Binding Management Methods
  
  /**
   * Gets all data bindings for a specific widget
   * 
   * @param widgetId - The ID of the widget to get bindings for
   * @returns Array of data binding objects for the widget
   */
  getWidgetBindings(widgetId: string): WidgetDataBinding[] {
    return this.widgetDataBindingService.getWidgetBindings(widgetId);
  }

  /**
   * Creates a new data binding between a widget and a data source
   * 
   * Creates a binding using the widget data binding service and logs
   * the creation. Throws an error if the binding creation fails.
   * 
   * @param widgetId - The ID of the widget to bind
   * @param dataSourceType - The type of data source (api, database, file, computed)
   * @param dataSourceId - The ID of the data source
   * @param bindingConfig - Configuration options for the binding
   * @returns The ID of the created binding
   * @throws Error if binding creation fails
   */
  createDataBinding(widgetId: string, dataSourceType: string, dataSourceId: string, bindingConfig: any): string {
    try {
      const bindingId = this.widgetDataBindingService.createBinding(
        widgetId,
        dataSourceType as 'api' | 'database' | 'file' | 'computed',
        dataSourceId,
        bindingConfig
      );
      console.log('Data binding created:', bindingId);
      return bindingId;
    } catch (error) {
      console.error('Failed to create data binding:', error);
      throw error;
    }
  }

  /**
   * Updates an existing data binding with new configuration
   * 
   * Updates a binding using the widget data binding service and logs
   * the update. Throws an error if the binding update fails.
   * 
   * @param bindingId - The ID of the binding to update
   * @param updates - Partial binding configuration to apply
   * @throws Error if binding update fails
   */
  updateDataBinding(bindingId: string, updates: Partial<WidgetDataBinding>): void {
    try {
      this.widgetDataBindingService.updateBinding(bindingId, updates);
      console.log('Data binding updated:', bindingId);
    } catch (error) {
      console.error('Failed to update data binding:', error);
      throw error;
    }
  }

  /**
   * Deletes a data binding
   * 
   * Removes a binding using the widget data binding service and logs
   * the deletion. Throws an error if the binding deletion fails.
   * 
   * @param bindingId - The ID of the binding to delete
   * @throws Error if binding deletion fails
   */
  deleteDataBinding(bindingId: string): void {
    try {
      this.widgetDataBindingService.deleteBinding(bindingId);
      console.log('Data binding deleted:', bindingId);
    } catch (error) {
      console.error('Failed to delete data binding:', error);
      throw error;
    }
  }

  /**
   * Toggles the active state of a data binding
   * 
   * Enables or disables a binding using the widget data binding service
   * and logs the state change. Throws an error if the operation fails.
   * 
   * @param bindingId - The ID of the binding to toggle
   * @param isActive - Whether the binding should be active
   * @throws Error if binding state change fails
   */
  toggleBindingActive(bindingId: string, isActive: boolean): void {
    try {
      this.widgetDataBindingService.setBindingActive(bindingId, isActive);
      console.log('Binding active state changed:', bindingId, isActive);
    } catch (error) {
      console.error('Failed to toggle binding active state:', error);
      throw error;
    }
  }

  /**
   * Helper method to safely get widget bindings
   * 
   * Returns an empty array if the widget ID is undefined, preventing
   * errors when trying to get bindings for invalid widgets.
   * 
   * @param widgetId - The widget ID to get bindings for, may be undefined
   * @returns Array of data binding objects or empty array if no valid ID
   */
  getWidgetBindingsSafely(widgetId: string | undefined): WidgetDataBinding[] {
    if (!widgetId) return [];
    return this.getWidgetBindings(widgetId);
  }

  /**
   * Helper method to check if a widget has bindings
   * 
   * Returns false if the widget ID is undefined, preventing errors
   * when checking bindings for invalid widgets.
   * 
   * @param widgetId - The widget ID to check, may be undefined
   * @returns True if the widget has bindings, false otherwise
   */
  hasWidgetBindings(widgetId: string | undefined): boolean {
    if (!widgetId) return false;
    const bindings = this.getWidgetBindings(widgetId);
    return bindings && bindings.length > 0;
  }

  /**
   * Helper method to get widget ID safely
   * 
   * Extracts the widget ID from an item object, checking multiple
   * possible properties to handle different object structures.
   * 
   * @param item - The item object to extract the widget ID from
   * @returns The widget ID if found, undefined otherwise
   */
  getWidgetId(item: any): string | undefined {
    return item?.id || item?.widgetId || undefined;
  }

  /**
   * Helper method to check if an item is a valid widget
   * 
   * Validates that an item exists and has a valid widget ID.
   * 
   * @param item - The item to validate
   * @returns True if the item is a valid widget, false otherwise
   */
  isValidWidget(item: any): boolean {
    return item && this.getWidgetId(item);
  }

  /**
   * Creates a new data binding for the selected item
   * 
   * Creates a comprehensive data binding configuration including data mapping,
   * real-time settings, and data transformation options. Now supports multiple
   * Y-axis fields and series grouping for multi-series charts. Fetches real data
   * and updates the widget after successful binding creation.
   * 
   * @param dataSourceType - The type of data source (api, database, file, computed)
   * @param dataSourceId - The ID of the data source
   * @param xAxisField - The field to use for the X-axis
   * @param yAxisField - The field(s) to use for the Y-axis (comma-separated for multiple)
   * @param enableRealTime - Whether to enable real-time data updates
   */
  createNewBinding(dataSourceType: string, dataSourceId: string, xAxisField: string, yAxisField: string, enableRealTime: boolean): void {
    if (!this.selectedItem || !dataSourceId) {
      console.error('Missing required fields for data binding');
      return;
    }

    try {
      const widgetType = this.selectedItem['type'];
      
      // Prepare data source configuration
      let dataSourceConfig: any = {
        type: dataSourceType,
        id: dataSourceId
      };

      // Add stored query information if it's a database connection with stored query
      if (dataSourceType === 'database' && this.selectedStoredQuery) {
        dataSourceConfig.storedQueryId = this.selectedStoredQuery;
        dataSourceConfig.queryType = 'stored';
      } else if (dataSourceType === 'database') {
        dataSourceConfig.queryType = 'executed';
      }
      
      // Create widget-specific binding configuration
      const bindingConfig = this.createWidgetSpecificBindingConfig(
        widgetType, 
        xAxisField, 
        yAxisField
      );


      const bindingId = this.createDataBinding(
        this.selectedItem['id'],
        dataSourceType,
        dataSourceId,
        {
          ...bindingConfig,
          dataSource: dataSourceConfig
        }
      );

      // Save data binding inside the widget object
      const dataBinding: any = {
        id: bindingId,
        dataSourceType: dataSourceType,
        dataSourceId: dataSourceId,
        bindingConfig: {
          ...bindingConfig,
          dataSource: dataSourceConfig
        },
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      // Store data binding inside the widget
      this.selectedItem['dataBinding'] = dataBinding;
      
      // Update the widget in dashboard state
      this.dashboardState.updateItem(this.selectedItem);

      console.log('New data binding created and saved to localStorage:', bindingId);
      console.log('Binding configuration:', bindingConfig);
      
      // Fetch real data and update the widget
      //this.updateWidgetDataFromBinding(bindingId, isMultiSeries);


      /* update data key with current data single records in dashboard state */
      this.updateDataKeyWithCurrentData();
      
      // Clear the form after successful binding
      this.clearBindingForm();
      
    } catch (error) {
      console.error('Failed to create new data binding:', error);
      this.showBindingErrorMessage(error);
    }
  }


  /* update data key with current data single records in dashboard state */
  private updateDataKeyWithCurrentData(): void {
    const dashboardState = localStorage.getItem('dashboard_state_v1');
    const arrItems = JSON.parse(dashboardState || '{}');
    console.log('arrItems', arrItems);
    const index = arrItems['items'].findIndex((i: any) => (i as any).id === (this.selectedItem as any).id);
    if (index !== -1) {
      arrItems['items'][index]['data'] = [this.dataSourcePreview.sampleData[0]];
      if(this.selectedItem){
        this.selectedItem['data'] = [this.dataSourcePreview.sampleData[0]];
      }
    }
    console.log('arrItems', index, arrItems);
    localStorage.setItem('dashboard_state_v1', JSON.stringify({item: arrItems['items']}));
  }
  

  /**
   * Creates widget-specific binding configuration
   * @param widgetType - The type of widget
   * @param xAxisField - The X-axis field
   * @param yAxisField - The Y-axis field
   * @param yAxisFields - Parsed Y-axis fields array
   * @param isMultiSeries - Whether this is multi-series
   * @returns Widget-specific binding configuration
   */
  private createWidgetSpecificBindingConfig(
    widgetType: string, 
    xAxisField: string, 
    yAxisField: string,
  ): any {
    const baseConfig = {
      realTime: {
        enabled: this.newBindingUpdateFrequency !== 'manual',
        type: 'polling' as 'websocket' | 'sse' | 'polling',
        config: {}
      },
      transformation: {
        type: 'none' as 'none' | 'filter' | 'map' | 'aggregate' | 'custom',
        config: {}
      }
    };

    switch (widgetType) {
      case 'bar':
      case 'line':
      case 'area':
      case 'scatter':
      case 'stacked':
      case 'pie':
      case 'donut':
        return {
          ...baseConfig,
          dataMapping: {
            xAxis: xAxisField,
            yAxis: yAxisField,
            chartType: widgetType
          },
          chartOptions: {
            stackSeries: widgetType === 'stacked' || widgetType === 'area',
            enableDataLabels: false,
            enableTooltips: true,
            enableZoom: ['line', 'area', 'scatter'].includes(widgetType),
            enableDrillDown: false
          }
        };

      case 'kpi':
      case 'gauge':
      case 'progress':
        return {
          ...baseConfig,
          dataMapping: {
            value: yAxisField,
            valueField: yAxisField,
            displayField: yAxisField,
            columns: [yAxisField],
            widgetType: widgetType
          }
        };

      case 'table':
        return {
          ...baseConfig,
          dataMapping: {
            columns: this.selectedTableFields,
            displayFields: this.selectedTableFields,
            tableFields: this.selectedTableFields,
            widgetType: widgetType
          }
        };

      case 'filter':
        return {
          ...baseConfig,
          dataMapping: {
            filterField: xAxisField,
            filterColumn: xAxisField,
            filterValue: xAxisField,
            columns: [xAxisField],
            widgetType: widgetType
          }
        };

      default:
        return {
          ...baseConfig,
          dataMapping: {
            columns: [],
            widgetType: widgetType
          }
        };
    }
  }

  /**
   * Clears dummy/sample data from a widget before applying live data
   * 
   * @param widget - The widget to clear dummy data from
   */
  private clearDummyDataFromWidget(widget: any): void {
    if (!widget) return;
    
    console.log('Clearing dummy data from widget:', widget['id']);
    
    // Clear any existing sample/dummy data
    if (widget['data']) {
      // Check if this is sample data (has sampleData property or is from widget factory)
      if (widget['data'].isSampleData || widget['data'].isDummyData) {
        console.log('Removing sample data from widget');
        widget['data'] = null;
      }
    }
    
    // Clear any cached sample data
    if (widget['sampleData']) {
      delete widget['sampleData'];
    }
    
    // Clear any dummy binding data
    if (widget['bindingData'] && !widget['bindingData'].isLiveData) {
      delete widget['bindingData'];
    }
    
    console.log('Dummy data cleared from widget');
  }

  /**
   * Updates widget data from a data binding
   * 
   * Fetches data based on the binding configuration, transforms it for the widget type,
   * and updates the widget with real data. Forces re-rendering and change detection.
   * 
   * @param bindingId - The ID of the binding to fetch data from
   * @param isMultiSeries - Whether this is a multi-series binding
   */
  private updateWidgetDataFromBinding(bindingId: string, isMultiSeries: boolean, targetWidget?: any): void {
    try {
      const binding = this.widgetDataBindingService.getBinding(bindingId);
      if (!binding || !binding.isActive) {
        console.log('Binding not found or inactive:', bindingId);
        return;
      }

      // Use target widget or selected item
      const widget = targetWidget || this.selectedItem;
      if (!widget) {
        console.log('No widget available to update');
        return;
      }

      // Fetch data based on the binding type
      this.fetchDataForBinding(binding).then(data => {
        if (data && widget) {
          console.log('Fetched live data for binding:', data);
          
          // Clear any existing dummy/sample data
          this.clearDummyDataFromWidget(widget);
          
          // Transform data based on widget type and binding configuration
          const transformedData = this.transformDataForWidget(data, binding, widget['type']);
          
          // Update the widget with live data
          widget['data'] = transformedData;
          widget['bindingData'] = {
            bindingId: bindingId,
            lastUpdate: new Date(),
            dataSource: binding.dataSourceType,
            dataSourceId: binding.dataSourceId,
            dataMapping: binding.bindingConfig.dataMapping,
            isMultiSeries: isMultiSeries,
            isLiveData: true // Mark as live data
          };
          
          // Update data binding in widget
          this.dashboardState.updateDataBindingInWidget(widget['id'], {
            bindingConfig: binding.bindingConfig,
            updatedAt: new Date()
          });
          
          // Force widget to re-render by updating the dashboard state
          this.dashboardState.updateItem(widget);
          
          // Trigger change detection and force re-render
          this.forceWidgetRerender();
          
          console.log('Widget data updated with live data:', transformedData);
          console.log('Dummy data cleared, live data applied for widget:', widget['id']);
        }
      }).catch(error => {
        console.error('Failed to fetch live data for binding:', error);
        // Show error message to user
        this.showBindingErrorMessage(error);
      });
      
    } catch (error) {
      console.error('Failed to update widget data from binding:', error);
    }
  }

  /**
   * Transforms data for specific widget types with performance optimizations
   * 
   * Applies data transformations based on widget type and binding configuration.
   * Includes performance optimizations for large datasets and fallback to sample data
   * if transformation fails. Now supports multi-series charts with multiple Y-axis values.
   * 
   * @param data - The raw data to transform
   * @param binding - The data binding configuration
   * @param widgetType - The type of widget to transform data for
   * @returns Transformed data suitable for the widget type
   */
  private transformDataForWidget(data: any[], binding: WidgetDataBinding, widgetType: string): any {
    try {
      console.log('Transforming data for widget type:', widgetType, 'Data length:', data?.length);
      
      if (!data || !Array.isArray(data) || data.length === 0) {
        console.warn('No data to transform');
        return this.getSampleDataForWidget(widgetType);
      }

      // Performance optimization: Limit data for charts to prevent slowdown
      const MAX_CHART_RECORDS = 50; // Limit charts to 50 records max
      const MAX_TABLE_RECORDS = 100; // Limit tables to 100 records max
      
      let processedData = [...data];
      
      // Apply data limiting based on widget type
      if (widgetType === 'table' && processedData.length > MAX_TABLE_RECORDS) {
        console.warn(`Limiting table data from ${processedData.length} to ${MAX_TABLE_RECORDS} records for performance`);
        processedData = processedData.slice(0, MAX_TABLE_RECORDS);
      } else if (['bar', 'line', 'area', 'pie', 'donut', 'scatter', 'stacked'].includes(widgetType) && processedData.length > MAX_CHART_RECORDS) {
        console.warn(`Limiting chart data from ${processedData.length} to ${MAX_CHART_RECORDS} records for performance`);
        processedData = this.aggregateChartData(processedData, MAX_CHART_RECORDS, binding);
      }

      const xAxisField = binding.bindingConfig.dataMapping?.xAxis?.split(',')[0] || '';
      const yAxisFields = binding.bindingConfig.dataMapping?.yAxis?.split(',').filter(f => f.trim()) || [];
      const seriesField = binding.bindingConfig.dataMapping?.series?.split(',')[0] || '';

      console.log('Mapping fields:', { xAxisField, yAxisFields, seriesField });

      switch (widgetType) {
        case 'bar':
        case 'line':
        case 'area':
          return this.transformMultiSeriesChartData(processedData, xAxisField, yAxisFields, seriesField, widgetType);

        case 'scatter':
          return this.transformScatterChartData(processedData, xAxisField, yAxisFields, seriesField);

        case 'stacked':
          return this.transformStackedChartData(processedData, xAxisField, yAxisFields, seriesField);

        case 'pie':
        case 'donut':
          // For pie/donut charts, create array of objects with name and value
          if (xAxisField && yAxisFields.length > 0) {
            const chartData = processedData.map(item => ({
              name: String(item[xAxisField] || 'Unknown'),
              value: typeof item[yAxisFields[0]] === 'number' ? item[yAxisFields[0]] : parseFloat(item[yAxisFields[0]]) || 0
            }));
            
            console.log('Transformed pie chart data:', chartData.length, 'records');
            return chartData;
          }
          break;

        case 'table':
          // For table widgets, return the data as-is with columns
          if (processedData.length > 0) {
            const columns = Object.keys(processedData[0]);
            const tableData = {
              columns: columns,
              data: processedData,
              totalRecords: data.length, // Show total count
              displayedRecords: processedData.length, // Show displayed count
              hasMoreData: data.length > processedData.length
            };
            
            console.log('Transformed table data:', tableData.displayedRecords, 'of', tableData.totalRecords, 'records');
            return tableData;
          }
          break;

        case 'kpi':
          // For KPI widgets, calculate a single value (sum, average, etc.)
          if (yAxisFields.length > 0) {
            const values = data.map(item => {
              const value = item[yAxisFields[0]];
              return typeof value === 'number' ? value : parseFloat(value) || 0;
            });
            
            const kpiValue = values.reduce((sum, val) => sum + val, 0);
            const kpiData = {
              value: kpiValue,
              label: yAxisFields[0],
              total: values.length,
              average: kpiValue / values.length
            };
            
            console.log('Transformed KPI data:', kpiData);
            return kpiData;
          }
          break;

        default:
          console.log('No specific transformation for widget type:', widgetType);
          // For unknown widget types, try to create a basic name-value format
          if (xAxisField && yAxisFields.length > 0) {
            const chartData = processedData.map(item => ({
              name: String(item[xAxisField] || 'Unknown'),
              value: typeof item[yAxisFields[0]] === 'number' ? item[yAxisFields[0]] : parseFloat(item[yAxisFields[0]]) || 0
            }));
            return chartData;
          }
          return processedData;
      }

      // Fallback to original data if transformation fails
      console.log('Using fallback data');
      return this.getSampleDataForWidget(widgetType);
      
    } catch (error) {
      console.error('Error transforming data for widget:', error);
      return this.getSampleDataForWidget(widgetType);
    }
  }

  /**
   * Transforms data for multi-series charts (bar, line, area)
   * 
   * Creates chart data structure that supports multiple Y-axis values
   * and series grouping for rich chart visualizations.
   * 
   * @param data - The processed data array
   * @param xAxisField - The X-axis field name
   * @param yAxisFields - Array of Y-axis field names
   * @param seriesField - The series grouping field
   * @param chartType - The type of chart being created
   * @returns Transformed data suitable for multi-series charts
   */
  private transformMultiSeriesChartData(data: any[], xAxisField: string, yAxisFields: string[], seriesField: string, chartType: string): any {
    if (!xAxisField || yAxisFields.length === 0) {
      return this.getSampleDataForWidget(chartType);
    }

    // If we have a series field, group by series
    if (seriesField) {
      const seriesGroups = new Map<string, any[]>();
      
      data.forEach(item => {
        const seriesValue = String(item[seriesField] || 'Default');
        if (!seriesGroups.has(seriesValue)) {
          seriesGroups.set(seriesValue, []);
        }
        seriesGroups.get(seriesValue)!.push(item);
      });

      // Create series data structure
      const seriesData = Array.from(seriesGroups.entries()).map(([seriesName, seriesItems]) => {
        const seriesData = seriesItems.map(item => ({
          name: String(item[xAxisField] || 'Unknown'),
          value: typeof item[yAxisFields[0]] === 'number' ? item[yAxisFields[0]] : parseFloat(item[yAxisFields[0]]) || 0
        }));

        return {
          name: seriesName,
          type: chartType,
          data: seriesData
        };
      });

      console.log(`Transformed multi-series ${chartType} data:`, seriesData.length, 'series');
      return seriesData;
    }

    // Multiple Y-axis fields without series grouping
    if (yAxisFields.length > 1) {
      const chartData = data.map(item => {
        const dataPoint: any = {
          name: String(item[xAxisField] || 'Unknown')
        };
        
        // Add each Y-axis field as a separate value
        yAxisFields.forEach((yField, index) => {
          const value = typeof item[yField] === 'number' ? item[yField] : parseFloat(item[yAxisFields[0]]) || 0;
          dataPoint[`value${index + 1}`] = value;
          dataPoint[yField] = value; // Also add with field name for flexibility
        });
        
        return dataPoint;
      });

      console.log(`Transformed multi-value ${chartType} data:`, chartData.length, 'records with', yAxisFields.length, 'values');
      return chartData;
    }

    // Single Y-axis field (fallback to simple format)
    const chartData = data.map(item => ({
      name: String(item[xAxisField] || 'Unknown'),
      value: typeof item[yAxisFields[0]] === 'number' ? item[yAxisFields[0]] : parseFloat(item[yAxisFields[0]]) || 0
    }));
    
    console.log(`Transformed single-value ${chartType} data:`, chartData.length, 'records');
    return chartData;
  }

  /**
   * Transforms data for scatter charts
   * 
   * Creates scatter plot data structure that supports multiple Y-axis values
   * and series grouping for multi-dimensional analysis.
   * 
   * @param data - The processed data array
   * @param xAxisField - The X-axis field name
   * @param yAxisFields - Array of Y-axis field names
   * @param seriesField - The series grouping field
   * @returns Transformed data suitable for scatter charts
   */
  private transformScatterChartData(data: any[], xAxisField: string, yAxisFields: string[], seriesField: string): any {
    if (!xAxisField || yAxisFields.length === 0) {
      return this.getSampleDataForWidget('scatter');
    }

    // If we have a series field, group by series
    if (seriesField) {
      const seriesGroups = new Map<string, any[]>();
      
      data.forEach(item => {
        const seriesValue = String(item[seriesField] || 'Default');
        if (!seriesGroups.has(seriesValue)) {
          seriesGroups.set(seriesValue, []);
        }
        seriesGroups.get(seriesValue)!.push(item);
      });

      // Create series data structure for scatter
      const seriesData = Array.from(seriesGroups.entries()).map(([seriesName, seriesItems]) => {
        const seriesData = seriesItems.map(item => ({
          x: typeof item[xAxisField] === 'number' ? item[xAxisField] : parseFloat(item[xAxisField]) || 0,
          y: typeof item[yAxisFields[0]] === 'number' ? item[yAxisFields[0]] : parseFloat(item[yAxisFields[0]]) || 0,
          name: String(item[xAxisField] || 'Unknown')
        }));

        return {
          name: seriesName,
          type: 'scatter',
          data: seriesData
        };
      });

      console.log('Transformed multi-series scatter data:', seriesData.length, 'series');
      return seriesData;
    }

    // Multiple Y-axis fields for scatter
    if (yAxisFields.length > 1) {
      const scatterData = data.map(item => {
        const dataPoint: any = {
          x: typeof item[xAxisField] === 'number' ? item[xAxisField] : parseFloat(item[xAxisField]) || 0,
          name: String(item[xAxisField] || 'Unknown')
        };
        
        // Add each Y-axis field as a separate Y value
        yAxisFields.forEach((yField, index) => {
          const yValue = typeof item[yField] === 'number' ? item[yField] : parseFloat(item[yAxisFields[0]]) || 0;
          dataPoint[`y${index + 1}`] = yValue;
          dataPoint[yField] = yValue;
        });
        
        return dataPoint;
      });

      console.log('Transformed multi-value scatter data:', scatterData.length, 'records with', yAxisFields.length, 'Y values');
      return scatterData;
    }

    // Single Y-axis field (fallback to simple format)
    const scatterData = data.map(item => ({
      x: typeof item[xAxisField] === 'number' ? item[xAxisField] : parseFloat(item[xAxisField]) || 0,
      y: typeof item[yAxisFields[0]] === 'number' ? item[yAxisFields[0]] : parseFloat(item[yAxisFields[0]]) || 0,
      name: String(item[xAxisField] || 'Unknown')
    }));
    
    console.log('Transformed single-value scatter data:', scatterData.length, 'records');
    return scatterData;
  }

  /**
   * Transforms data for stacked charts
   * 
   * Creates stacked chart data structure that supports multiple Y-axis values
   * and proper stacking for cumulative visualizations.
   * 
   * @param data - The processed data array
   * @param xAxisField - The X-axis field name
   * @param yAxisFields - Array of Y-axis field names
   * @param seriesField - The series grouping field
   * @returns Transformed data suitable for stacked charts
   */
  private transformStackedChartData(data: any[], xAxisField: string, yAxisFields: string[], seriesField: string): any {
    if (!xAxisField || yAxisFields.length === 0) {
      return this.getSampleDataForWidget('stacked');
    }

    // For stacked charts, we need to create a structure where each Y-axis field becomes a series
    const chartData = data.map(item => {
      const dataPoint: any = {
        name: String(item[xAxisField] || 'Unknown')
      };
      
      // Add each Y-axis field as a separate value for stacking
      yAxisFields.forEach((yField, index) => {
        const value = typeof item[yField] === 'number' ? item[yField] : parseFloat(item[yField]) || 0;
        dataPoint[yField] = value;
        dataPoint[`value${index + 1}`] = value;
      });
      
      return dataPoint;
    });

    // Create series structure for stacked chart
    const seriesData = yAxisFields.map((yField, index) => ({
      name: yField,
      type: 'bar',
      stack: 'total',
      data: chartData.map(item => ({
        name: item.name,
        value: item[yField] || 0
      }))
    }));

    console.log('Transformed stacked chart data:', seriesData.length, 'series with', chartData.length, 'records');
    return {
      series: seriesData,
      xAxis: chartData.map(item => item.name)
    };
  }

  /**
   * Aggregates large datasets for better chart performance
   * 
   * Groups data by X-axis values and aggregates Y-axis values to reduce
   * the number of data points while preserving the overall data trends.
   * This improves chart rendering performance for large datasets.
   * 
   * @param data - The original dataset to aggregate
   * @param maxRecords - Maximum number of records to return
   * @param binding - The data binding configuration for field mapping
   * @returns Aggregated data array with reduced record count
   */
  private aggregateChartData(data: any[], maxRecords: number, binding: WidgetDataBinding): any[] {
    try {
      const xAxisField = binding.bindingConfig.dataMapping?.xAxis?.split(',')[0] || '';
      const yAxisField = binding.bindingConfig.dataMapping?.yAxis?.split(',')[0] || '';
      console.log('xAxisField', xAxisField);
      console.log('yAxisField', yAxisField);
      if (!xAxisField || !yAxisField) {
        return data.slice(0, maxRecords);
      }

      // Group data by x-axis values and aggregate y-axis values
      const groupedData = new Map<string, { count: number; sum: number; values: number[] }>();
      
      data.forEach(item => {
        const xValue = String(item[xAxisField] || 'Unknown');
        const yValue = typeof item[yAxisField] === 'number' ? item[yAxisField] : parseFloat(item[yAxisField]) || 0;
        
        if (groupedData.has(xValue)) {
          const existing = groupedData.get(xValue)!;
          existing.count++;
          existing.sum += yValue;
          existing.values.push(yValue);
        } else {
          groupedData.set(xValue, { count: 1, sum: yValue, values: [yValue] });
        }
      });

      // Convert grouped data to array and sort by value
      const aggregatedData = Array.from(groupedData.entries()).map(([xValue, stats]) => ({
        [xAxisField]: xValue,
        [yAxisField]: stats.sum, // Use sum for aggregation
        count: stats.count,
        average: stats.sum / stats.count
      }));

      // Sort by y-axis value (descending) and limit
      aggregatedData.sort((a, b) => {
        const aValue = (a as any)[yAxisField] || 0;
        const bValue = (b as any)[yAxisField] || 0;
        return bValue - aValue;
      });
      
      return aggregatedData.slice(0, maxRecords);
      
    } catch (error) {
      console.error('Error aggregating chart data:', error);
      return data.slice(0, maxRecords);
    }
  }

  /**
   * Updates widget data from all active bindings
   * 
   * Iterates through all bindings and updates widget data for each active binding.
   * This method is called when the bindings change to ensure all widgets
   * have up-to-date data.
   * 
   * @param bindings - Array of all data bindings to process
   */
  private updateWidgetDataFromBindings(bindings: WidgetDataBinding[]): void {
    bindings.forEach(binding => {
      if (binding.isActive) {
        this.updateWidgetDataFromBinding(binding.id, binding.bindingConfig?.dataMapping.isMultiSeries || false) //binding.bindingConfig?.dataMapping?.isMultiSeries || false);
      }
    });
  }

  /**
   * Fetches data for a specific binding
   * 
   * Retrieves data from the appropriate data source based on the binding type.
   * Supports API endpoints, database connections, uploaded files, and computed data.
   * Falls back to sample data if the data source is unavailable.
   * 
   * @param binding - The data binding to fetch data for
   * @returns Promise that resolves to the fetched data
   */
  private async fetchDataForBinding(binding: WidgetDataBinding): Promise<any> {
    try {
      switch (binding.dataSourceType) {
        case 'api':
          // Fetch data from API endpoint
          const endpoint = this.apiService.getEndpoint(binding.dataSourceId);
          if (endpoint) {
            console.log('Fetching data from API endpoint:', endpoint.name);
            
            // Make actual HTTP request to get real data
            try {
              // This is a simplified example - in a real implementation, you'd want to use HttpClient
              // For now, we'll simulate fetching real data
              const realData = await this.fetchApiData(endpoint);
              if (realData) {
                return realData;
              }
            } catch (error) {
              console.error('Failed to fetch API data:', error);
            }
          }
          break;
          
        case 'database':
          // Fetch data from database
          console.log('Fetching data from database:', binding.dataSourceId);
          return await this.fetchRealDatabaseData(binding);
          
        case 'file':
          // Get data from uploaded file
          const files = this.fileUploadService.getUploadHistory();
          const file = files.find(f => f.fileName === binding.dataSourceId);
          if (file && file.data) {
            console.log('Using data from uploaded file:', file.fileName);
            return file.data;
          }
          break;
          
        case 'computed':
          // Handle computed data
          console.log('Computing data for binding:', binding.id);
          return this.getSampleDataForWidget(this.selectedItem?.['type'] || 'bar');
          
        default:
          console.warn('Unknown data source type:', binding.dataSourceType);
          return this.getSampleDataForWidget(this.selectedItem?.['type'] || 'bar');
      }
    } catch (error) {
      console.error('Error fetching data for binding:', error);
      throw error;
    }
    
    // Fallback to sample data
    return this.getSampleDataForWidget(this.selectedItem?.['type'] || 'bar');
  }

  /**
   * Gets sample data for a specific widget type as a fallback
   * 
   * @param widgetType - The widget type to get sample data for
   * @returns Sample data appropriate for the widget type
   */
  private getSampleDataForWidget(widgetType: string): any {
    const sampleData = this.widgetFactory.getSampleData(widgetType);
    
    // Mark sample data so we can identify it later
    if (sampleData && typeof sampleData === 'object') {
      sampleData.isSampleData = true;
      sampleData.isDummyData = true;
    }
    
    return sampleData;
  }

  /**
   * Fetches real data from a database binding
   * 
   * Executes the actual database query based on the binding configuration
   * and returns live data from the database connection.
   * 
   * @param binding - The data binding containing database connection and query info
   * @returns Promise that resolves to live data from the database
   */
  private async fetchRealDatabaseData(binding: WidgetDataBinding): Promise<any> {
    try {
      console.log('Fetching real database data for binding:', binding.id);
      
      // Get the database connection
      const connections = await this.databaseService.getConnections().toPromise();
      const connection = connections?.find(conn => conn.id === binding.dataSourceId);
      
      if (!connection) {
        console.error('Database connection not found:', binding.dataSourceId);
        throw new Error('Database connection not found');
      }

      // Determine the query to execute based on binding configuration
      let query: string;
      
      // Check if this binding has stored query information
      const storedQueryId = (binding as any).storedQueryId || (binding as any).dataSource?.storedQueryId;
      
      if (storedQueryId) {
        // Use stored query
        const storedQueries = await this.databaseService.getExecutedQueries(connection.id).toPromise();
        const storedQuery = storedQueries?.find(q => q.id === storedQueryId);
        
        if (!storedQuery) {
          console.error('Stored query not found:', storedQueryId);
          throw new Error('Stored query not found');
        }
        
        query = storedQuery.query;
        console.log('Using stored query:', storedQuery.name);
      } else {
        // Use executed query or create a basic query
        const executedQueries = await this.databaseService.getExecutedQueries(connection.id).toPromise();
        const executedQuery = executedQueries?.find(q => q.id === binding.dataSourceId);
        
        if (executedQuery) {
          query = executedQuery.query;
          console.log('Using executed query:', executedQuery.name);
        } else {
          // Fallback to a basic SELECT query
          query = 'SELECT * FROM (SELECT 1 as id, \'Sample Data\' as name, 100 as value) as sample_table LIMIT 100';
          console.log('Using fallback query');
        }
      }

      // Execute the query
      if (!connection.id) {
        throw new Error('Database connection ID is missing');
      }
      const result = await this.databaseService.executeQuery(connection.id, query).toPromise();
      
      if (result?.success && result.data) {
        console.log('Successfully fetched live database data:', result.data.length, 'records');
        return result.data;
      } else {
        console.error('Failed to execute database query:', result?.error);
        throw new Error(result?.error || 'Failed to execute database query');
      }
      
    } catch (error) {
      console.error('Error fetching real database data:', error);
      // Fallback to sample data if database fetch fails
      console.log('Falling back to sample data due to database error');
      return this.getSampleDataForWidget(this.selectedItem?.['type'] || 'bar');
    }
  }

  /**
   * Fetches real data from a database connection
   * 
   * Simulates fetching data from different database types (PostgreSQL, MySQL, MongoDB).
   * In a real implementation, this would execute actual SQL queries or database operations.
   * 
   * @param connection - The database connection object
   * @returns Promise that resolves to sample data for the database type
   */
  private async fetchDatabaseData(connection: any): Promise<any> {
    try {
      console.log('Fetching data from database:', connection.name);
      
      // In a real implementation, you'd execute a query
      // For now, return sample data based on connection type
      if (connection.type === 'postgresql' || connection.type === 'mysql') {
        return [
          { id: 1, name: "Product A", price: 99.99, category: "Electronics" },
          { id: 2, name: "Product B", price: 149.99, category: "Electronics" },
          { id: 3, name: "Product C", price: 79.99, category: "Clothing" }
        ];
      } else if (connection.type === 'mongodb') {
        return [
          { _id: "1", name: "Document A", value: 100, tags: ["tag1", "tag2"] },
          { _id: "2", name: "Document B", value: 200, tags: ["tag2", "tag3"] },
          { _id: "3", name: "Document C", value: 150, tags: ["tag1", "tag3"] }
        ];
      } else {
        return [
          { id: 1, name: "Record 1", value: 100 },
          { id: 2, name: "Record 2", value: 200 },
          { id: 3, name: "Record 3", value: 300 }
        ];
      }
    } catch (error) {
      console.error('Error fetching database data:', error);
      throw error;
    }
  }

  /**
   * Views the data structure and sample data from a data source
   * 
   * Fetches and displays preview data from the selected data source,
   * including column information and sample records. Updates the UI
   * to show the data preview section and available fields for binding.
   * 
   * @param dataSourceType - The type of data source (api, database, file)
   * @param dataSourceId - The ID of the data source to preview
   */
  async viewDataSourceData(dataSourceType: string, dataSourceId: string): Promise<void> {
    if (!dataSourceId) {
      console.error('No data source selected');
      return;
    }

    try {
      // Set the selected data source for binding
      this.newBindingSource = dataSourceId;
      this.newBindingType = dataSourceType;
      
      this.showDataPreviewSection = true;
      this.dataSourcePreview = null;

      let data: any = null;
      let columns: any[] = [];

      if (dataSourceType === 'api') {
        const endpoint = this.apiService.getEndpoints().find(ep => ep.id === dataSourceId);
        if (endpoint) {
          data = await this.fetchApiData(endpoint);
          columns = this.extractColumnsFromData(data);
        }
      } else if (dataSourceType === 'database') {
        // Use Observable-based method
        this.databaseService.getConnections().subscribe(connections => {
          const connection = connections.find(conn => conn.id === dataSourceId);
          if (connection && connection.id) {
            // For database, we'd typically execute a query to get sample data
                          this.fetchDatabaseData(connection).then(dbData => {
                data = dbData;
                columns = this.extractColumnsFromData(data);
                // Update the preview data
                if (data && columns.length > 0) {
                  this.dataSourcePreview = {
                    type: Array.isArray(data) ? 'array' : typeof data,
                    totalRows: Array.isArray(data) ? data.length : 1,
                    columns: columns,
                    sampleData: Array.isArray(data) ? data.slice(0, 3) : [data]
                  };
                  this.updateAvailableFields();
                }
              });
          }
        });
      } else if (dataSourceType === 'file') {
        const file = this.fileUploadService.getUploadHistory().find(f => f.fileName === dataSourceId);
        if (file) {
          data = file.data;
          columns = this.extractColumnsFromData(data);
        }
      }

      if (data && columns.length > 0) {
        this.dataSourcePreview = {
          type: Array.isArray(data) ? 'array' : typeof data,
          totalRows: Array.isArray(data) ? data.length : 1,
          columns: columns,
          sampleData: Array.isArray(data) ? data.slice(0, 3) : [data]
        };
        
        // Update available fields for dropdowns
        this.updateAvailableFields();
      } else {
        this.dataSourcePreview = {
          type: 'unknown',
          totalRows: 0,
          columns: [],
          sampleData: []
        };
      }
    } catch (error: any) {
      console.error('Error viewing data source data:', error);
      this.dataSourcePreview = {
        type: 'error',
        totalRows: 0,
        columns: [],
        sampleData: [],
        error: error.message || 'Unknown error'
      };
    }
  }

  /**
   * Gets a data preview for a data source
   * 
   * Retrieves sample data from the specified data source for preview purposes.
   * This method is used to show users what data is available before creating bindings.
   * 
   * @param dataSourceType - The type of data source
   * @param dataSourceId - The ID of the data source
   * @returns Promise that resolves to preview data
   */
  private async getDataSourcePreview(dataSourceType: string, dataSourceId: string): Promise<any> {
    try {
      switch (dataSourceType) {
        case 'api':
          const endpoint = this.apiService.getEndpoint(dataSourceId);
          if (endpoint) {
            // Get sample data from the endpoint
            return await this.fetchApiData(endpoint);
          }
          break;
          
        case 'database':
          // Get sample data from database connection
          console.log('Getting database preview for:', dataSourceId);
          // This would need to be implemented in the database service
          return this.getSampleDataForWidget('bar'); // Fallback to sample data
          
        case 'file':
          // Get data from uploaded file
          const files = this.fileUploadService.getUploadHistory();
          const file = files.find(f => f.fileName === dataSourceId);
          if (file && file.data) {
            return file.data;
          }
          break;
          
        case 'computed':
          // Show computed data structure
          return this.getSampleDataForWidget('bar');
          
        default:
          console.warn('Unknown data source type for preview:', dataSourceType);
          return this.getSampleDataForWidget('bar');
      }
    } catch (error) {
      console.error('Error getting data preview:', error);
      throw error;
    }
    
    return null;
  }

  // Show data preview to user
  private showDataPreview(data: any, dataSourceType: string, dataSourceId: string): void {
    try {
      // Extract column information from the data
      const columns = this.extractColumnsFromData(data);
      const sampleRows = this.getSampleRows(data, 5); // Show first 5 rows
      
      // Create preview object
      const preview = {
        dataSourceType,
        dataSourceId,
        columns,
        sampleRows,
        totalRows: Array.isArray(data) ? data.length : 1,
        dataStructure: this.analyzeDataStructure(data)
      };
      
      // Store preview data for the template to display
      this.dataSourcePreview = preview;
      
      // Show preview section
      this.showDataPreviewSection = true;
      
      console.log('Data preview ready:', preview);
      
    } catch (error) {
      console.error('Error showing data preview:', error);
    }
  }

  // Extract column information from data
  private extractColumnsFromData(data: any): any[] {
    if (!data || !Array.isArray(data) || data.length === 0) {
      return [];
    }
    
    const firstRow = data[0];
    if (typeof firstRow === 'object' && firstRow !== null) {
      return Object.keys(firstRow).map(key => ({
        name: key,
        type: this.getDataType(firstRow[key]),
        sampleValue: firstRow[key],
        hasData: true
      }));
    }
    
    return [];
  }

  // Get sample rows from data
  private getSampleRows(data: any, maxRows: number): any[] {
    if (!Array.isArray(data)) {
      return [data];
    }
    
    return data.slice(0, Math.min(maxRows, data.length));
  }

  // Analyze data structure
  private analyzeDataStructure(data: any): any {
    if (!data) return { type: 'empty' };
    
    if (Array.isArray(data)) {
      return {
        type: 'array',
        length: data.length,
        itemType: data.length > 0 ? typeof data[0] : 'unknown'
      };
    }
    
    if (typeof data === 'object') {
      return {
        type: 'object',
        keys: Object.keys(data),
        keyCount: Object.keys(data).length
      };
    }
    
    return {
      type: typeof data,
      value: data
    };
  }

  // Get data type for a value
  private getDataType(value: any): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'string') return 'string';
    if (typeof value === 'boolean') return 'boolean';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    if (typeof value === 'function') return 'function';
    if (typeof value === 'symbol') return 'symbol';
    if (typeof value === 'bigint') return 'bigint';
    return 'unknown';
  }

  // Safely convert value to string for display
  public safeToString(value: any): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return value.toString();
    if (typeof value === 'boolean') return value.toString();
    if (Array.isArray(value)) return JSON.stringify(value);
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  // Fetch real data from API endpoint
  private async fetchApiData(endpoint: any): Promise<any> {
    try {
      console.log('Fetching real data from:', endpoint.url);
      
      // Make real HTTP request to the API endpoint
      if (endpoint.url && endpoint.url.startsWith('http')) {
        try {
          // Make actual HTTP request
          const response = await this.http.get(endpoint.url).toPromise();
          console.log('Real API response:', response);
          return response;
        } catch (httpError) {
          console.error('HTTP request failed:', httpError);
          // Fallback to sample data if HTTP request fails
        }
      }
      
      // If no real HTTP request was made or it failed, return sample data
      // based on the endpoint type
      if (endpoint.url.includes('products') || endpoint.url.includes('items')) {
        return [
          {
            "id": "1",
            "name": "Samsung Galaxy S21, 128GB, Phantom Black",
            "data": "Smartphone data"
          },
          {
            "id": "2", 
            "name": "Apple iPhone 12 Mini, 256GB, Blue",
            "data": null
          },
          {
            "id": "3",
            "name": "Google Pixel 5, 128GB, Just Black",
            "data": "Android phone data"
          }
        ];
      } else if (endpoint.url.includes('users') || endpoint.url.includes('user')) {
        return [
          { id: "1", name: "John Doe", email: "john@example.com", role: "Admin" },
          { id: "2", name: "Jane Smith", email: "jane@example.com", role: "User" },
          { id: "3", name: "Bob Johnson", email: "bob@example.com", role: "Manager" }
        ];
      } else if (endpoint.url.includes('sales') || endpoint.url.includes('revenue')) {
        return [
          { id: "1", name: "Q1", value: 125000, target: 100000 },
          { id: "2", name: "Q2", value: 158000, target: 120000 },
          { id: "3", name: "Q3", value: 182000, target: 140000 }
        ];
      } else {
        // Generic data structure based on your example
        return [
          {
            "id": "1",
            "name": "Sample Item 1",
            "data": "Sample data value"
          },
          {
            "id": "2",
            "name": "Sample Item 2", 
            "data": null
          },
          {
            "id": "3",
            "name": "Sample Item 3",
            "data": "Another data value"
          }
        ];
      }
    } catch (error) {
      console.error('Error fetching API data:', error);
      throw error;
    }
  }

  // Enhanced widget selection with state management
  selectWidget(widget: any): void {
    console.log('Selecting widget:', widget);
    
    // Save state of previously selected widget
    if (this.selectedItem && this.selectedItem['id']) {
      this.saveWidgetBindingState(this.selectedItem['id']);
    }
    
    // Update selected item
    this.selectedItem = widget;
    
    // Restore binding state for newly selected widget
    if (widget && widget['id']) {
      this.restoreWidgetBindingState(widget['id']);
    }
    
    // Clear data preview if no widget selected
    if (!widget) {
      this.showDataPreviewSection = false;
      this.dataSourcePreview = null;
    }
  }

  selectItem(item: any) {
    this.selectedItem = item;
    //bring the value of yAxisField to selectedYAxisFields
    this.loadSelectedItemYAxisFields();
  }

  /* when select item assign the value to selectedYAxisFields */
  loadSelectedItemYAxisFields(): void {
    this.selectedYAxisFields = [];
    if(this.selectedItem!['properties']['yAxisField'] && this.selectedItem!['properties']['yAxisField'].includes(', ')){
      this.selectedYAxisFields = this.selectedItem!['properties']['yAxisField'].split(', ');
    }
  }

  // Load preview data into items that are charts
  loadPreview(): void {
    if (!this.selectedDs) return;
    if (!this.selectedItem) return;
    this.dataFetch.fetchPreview(this.selectedDs).subscribe(data => {
      (this.selectedItem as any).data = data;
      this.dashboardState.updateItem(this.selectedItem!);
    });
  }


  /**
   * Validates the multi-series binding form
   * 
   * Checks if the form has valid selections for multi-series charts
   * and provides detailed error messages.
   * 
   * @returns Object with validation status and error messages
   */
  validateMultiSeriesBindingForm(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    // Check data source type
    if (!this.newBindingType) {
      errors.push('Data source type is required');
    }
    
    // Check data source
    if (!this.newBindingSource) {
      errors.push('Data source is required');
    }

    
    // Check Y-axis fields
    if (this.selectedYAxisFields.length === 0) {
      errors.push('At least one Y-axis field is required');
    }
    
    // Check chart type compatibility for multi-series
    const chartType = this.selectedItem?.['type'];
    if (chartType && this.selectedYAxisFields.length > 1) {
      const supportsMultiSeries = ['bar', 'line', 'area', 'scatter', 'stacked'].includes(chartType);
      if (!supportsMultiSeries) {
        errors.push(`Chart type '${chartType}' does not support multi-series data`);
      }
    }
    
    // Check field limits
    if (this.selectedYAxisFields.length > this.maxYAxisFields) {
      errors.push(`Maximum ${this.maxYAxisFields} Y-axis fields allowed`);
    }
    
    const isValid = errors.length === 0;
    
    return { isValid, errors };
  }

  /**
   * Gets validation status for the binding form
   * 
   * @returns True if the form is valid, false otherwise
   */
  isBindingFormValid(): boolean {
    const validation = this.validateMultiSeriesBindingForm();
    return validation.isValid;
  }


  /**
   * Shows an error message when data binding creation fails
   * 
   * @param error - The error that occurred
   */
  private showBindingErrorMessage(error: any): void {
    const message = `Failed to create data binding: ${error?.message || error}`;
    console.error('❌ ' + message);
    
    // In a real implementation, you'd show this to the user via a toast notification
    // For now, we'll just log it to the console
  }

  /**
   * Forces the selected widget to re-render with new data
   * 
   * Triggers change detection and forces the widget to update its display
   * with the newly bound data.
   */
  private forceWidgetRerender(): void {
    if (!this.selectedItem) return;
    
    try {
      // Force change detection by updating the dashboard state multiple times
      this.dashboardState.updateItem(this.selectedItem);
      
      // Use setTimeout to ensure the update is processed
      setTimeout(() => {
        this.dashboardState.updateItem(this.selectedItem!);
        
        // Trigger another update to ensure re-rendering
        setTimeout(() => {
          this.dashboardState.updateItem(this.selectedItem!);
          console.log('Widget re-render triggered successfully');
        }, 50);
      }, 50);
      
      // Mark dashboard as having unsaved changes
      this.hasUnsavedChanges = true;
      
    } catch (error) {
      console.error('Failed to force widget re-render:', error);
    }
  }


  /* X-Axis field management */
  getColumns(): any[] {
    const firstRow = this.selectedItem!['data'][0];
    return Object.keys(firstRow).map(key => key);
  }

  /* String columns */
  getStringColumns(): any[] {
    const firstRow = this.selectedItem!['data'][0];
    return Object.keys(firstRow).map(key => key).filter(key => typeof firstRow[key] === 'string');
  }

  /* Number columns */
  getNumberColumns(): any[] {
    const firstRow = this.selectedItem!['data'][0];
    return Object.keys(firstRow).map(key => key).filter(key => typeof firstRow[key] === 'number');
  }



  /**
   * Adds a Y-Axis field to the selected fields list
   * 
   * Adds the currently selected Y-axis field to the selectedYAxisFields array
   * and clears the dropdown selection. Enforces maximum limit.
   */
  yAxisField: string = '';
  addYAxisField(): void {
    const field = this.newBindingYAxis;
    if (!field || field.trim() === '') return;
    
    const trimmedField = field.trim();
    
    // Check if field is already selected
    if (this.selectedYAxisFields.includes(trimmedField)) {
      console.warn('Y-Axis field already selected:', trimmedField);
      return;
    }
    
    // Check maximum limit
    if (this.selectedYAxisFields.length >= this.maxYAxisFields) {
      console.warn(`Maximum ${this.maxYAxisFields} Y-axis fields allowed`);
      return;
    }
    
    // Add field to selected array
    this.selectedYAxisFields.push(trimmedField);
    
    // Clear the dropdown selection
    this.newBindingYAxis = '';
    
    this.selectedItem!['properties']['yAxisField'] = this.selectedYAxisFields.join(', ');

    console.log('Added Y-Axis field:', trimmedField, 'Total:', this.selectedYAxisFields.length, this.selectedYAxisFields);
    
    // Update the binding form
    this.updateYAxisFormFromSelectedFields();
  }

  /**
   * Removes a Y-Axis field from the selected fields list
   * 
   * @param index - The index of the field to remove
   */
  removeYAxisField(index: number): void {
    if (index < 0 || index >= this.selectedYAxisFields.length) return;
    
    const removedField = this.selectedYAxisFields.splice(index, 1)[0];
    console.log('Removed Y-Axis field:', removedField, 'Total:', this.selectedYAxisFields.length);


    this.updateYAxisFormFromSelectedFields();
  }

  /**
   * Checks if a Y-axis field is already selected
   * @param field - The field to check
   * @returns True if the field is already selected
   */
  isYAxisFieldSelected(field: string): boolean {
    if (!field) return false;
    
    const trimmedField = field.trim();
    return this.selectedYAxisFields.includes(trimmedField);
  }

  /* update Y-Axis fields when add Y Axis Field */
  updateYAxisFormFromSelectedFields(): void {
    this.selectedItem!['properties']['yAxisField'] = this.selectedYAxisFields.join(', ');
    this.dashboardState.updateItem(this.selectedItem!);
  }

  /* when KPI Widget Value Field is changed */
  addValueField(): void {
    this.selectedItem!['valueField'] = this.selectedItem!['valueField'];
    this.dashboardState.updateItem(this.selectedItem!);
  }

  /* when KPI Widget Diff Field is changed */
  arrFormulaType: string[] = ['sum', 'average', 'count', 'min', 'max'];
  addFormulaType(): void {
    this.selectedItem!['formulaType'] = this.selectedItem!['formulaType'];
    this.dashboardState.updateItem(this.selectedItem!);
  }
  

  addLegendField(field: string): void {
    if (field && !this.selectedLegendFields.includes(field)) {
      this.selectedLegendFields.push(field);
    }
  }

  removeLegendField(index: number): void {
    this.selectedLegendFields.splice(index, 1);
  }




  
  

  /**
   * Checks if a field can be added as a Y-axis field
   * 
   * Validates that the field is not already selected and the maximum limit
   * has not been reached.
   * 
   * @param field - The field name to check
   * @returns True if the field can be added, false otherwise
   */
  canAddYAxisField(field: string): boolean {
    if (!field || field.trim() === '') return false;
    
    const trimmedField = field.trim();
    
    // Check if field is already selected
    if (this.selectedYAxisFields.includes(trimmedField)) return false;
    
    // Check maximum limit
    if (this.selectedYAxisFields.length >= this.maxYAxisFields) return false;
    
    return true;
  }

  /**
   * Gets the count of selected Y-axis fields
   * 
   * @returns The number of currently selected Y-axis fields
   */
  getSelectedYAxisFieldsCount(): number {
    return this.selectedYAxisFields.length;
  }



  /**
   * Gets available fields that can be added as Y-axis fields
   * 
   * Filters the available fields to show only those that haven't been
   * selected yet and are within the maximum limit.
   * 
   * @returns Array of available fields that can be added
   */
  getAvailableYAxisFields(): string[] {
    return this.availableFields.filter(field => this.canAddYAxisField(field));
  }

  

  // Create new binding with selected fields
  createNewBindingWithFields(): void {

    // Prepare X-axis fields (join multiple fields with comma)
    const xAxisFields = this.selectedItem!['xAxisField'] || '';
    
    // Prepare Y-axis fields (join multiple fields with comma)
    const yAxisFields = this.selectedYAxisFields.join(', ');
    
    console.log('Creating new binding with multiple fields:', {
      type: this.newBindingType,
      source: this.newBindingSource,
      yAxisFields: this.selectedYAxisFields,
      xAxis: xAxisFields,
      yAxis: yAxisFields,
      updateFrequency: this.newBindingUpdateFrequency,
      dataLimit: this.newBindingDataLimit,
      isMultiSeries: this.selectedYAxisFields.length > 1
    });
    
    // Create the binding with multiple fields
    this.createNewBinding(
      this.newBindingType,
      this.newBindingSource,
      xAxisFields,
      yAxisFields,
      this.newBindingUpdateFrequency !== 'manual'
    );
    
    // Clear the form after successful binding creation
    this.clearBindingForm();
    
    // Show success message
    console.log('Multi-series binding created successfully!');
  }

  /**
   * Clears the binding form after successful creation
   * 
   * Resets all form fields and selected field arrays
   */
  private clearBindingForm(): void {
    // Clear selected field arrays
    this.selectedYAxisFields = [];
    
    // Clear dropdown selections
    this.newBindingXAxis = '';
    this.newBindingYAxis = '';
    
    // Reset other form fields
    this.newBindingType = '';
    this.newBindingSource = '';
    this.newBindingUpdateFrequency = 'manual';
    this.newBindingDataLimit = '100';
    
    // Reset multi-series mode
    this.enableMultiSeriesMode = false;
    
    console.log('Binding form cleared');
  }

  // Immediately fetch and apply live data after binding creation
  private async immediatelyApplyLiveData(bindingId: string): Promise<void> {
    try {
      console.log('Immediately applying live data for binding:', bindingId);
      
      // Get the binding
      const binding = this.widgetDataBindingService.getBinding(bindingId);
      if (!binding) {
        console.error('Binding not found:', bindingId);
        return;
      }

      // Show loading state
      this.isDataLoading = true;
      
      // Fetch live data based on binding type
      let liveData: any[] = [];
      
      switch (binding.dataSourceType) {
        case 'api':
          const endpoint = this.apiService.getEndpoint(binding.dataSourceId);
          if (endpoint) {
            console.log('Fetching live data from API endpoint:', endpoint.name);
            liveData = await this.fetchApiData(endpoint);
          }
          break;
          
        case 'database':
          // Use Observable-based method
          this.databaseService.getConnections().subscribe(connections => {
            const connection = connections.find(conn => conn.id === binding.dataSourceId);
            if (connection) {
              console.log('Fetching live data from database:', connection.name);
              this.fetchDatabaseData(connection).then(dbData => {
                liveData = dbData;
                if (liveData && liveData.length > 0) {
                  console.log('Live data fetched successfully:', liveData.length, 'records');
                  this.processDataInChunks(liveData, binding);
                } else {
                  console.warn('No live data fetched for binding');
                  this.showDataBindingError('No data available from the selected source');
                }
              });
            }
          });
          break;
          
        case 'file':
          const files = this.fileUploadService.getUploadHistory();
          const file = files.find(f => f.fileName === binding.dataSourceId);
          if (file && file.data) {
            console.log('Using live data from file:', file.fileName);
            liveData = file.data;
          }
          break;
          
        default:
          console.warn('Unknown data source type:', binding.dataSourceType);
          this.isDataLoading = false;
          return;
      }

      if (liveData && liveData.length > 0) {
        console.log('Live data fetched successfully:', liveData.length, 'records');
        
        // Process data in chunks to prevent UI blocking
        await this.processDataInChunks(liveData, binding);
        
      } else {
        console.warn('No live data fetched for binding');
        this.showDataBindingError('No data available from the selected source');
      }
      
    } catch (error) {
      console.error('Failed to apply live data:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.showDataBindingError('Failed to fetch live data: ' + errorMessage);
    } finally {
      this.isDataLoading = false;
    }
  }

  // Process data in chunks to prevent UI blocking
  private async processDataInChunks(data: any[], binding: any): Promise<void> {
    const CHUNK_SIZE = 100; // Process 100 records at a time
    const totalChunks = Math.ceil(data.length / CHUNK_SIZE);
    
    console.log(`Processing ${data.length} records in ${totalChunks} chunks`);
    
    for (let i = 0; i < data.length; i += CHUNK_SIZE) {
      const chunk = data.slice(i, i + CHUNK_SIZE);
      const chunkIndex = Math.floor(i / CHUNK_SIZE) + 1;
      
      console.log(`Processing chunk ${chunkIndex}/${totalChunks}: ${chunk.length} records`);
      
      // Process chunk
      await this.processDataChunk(chunk, binding, chunkIndex, totalChunks);
      
      // Small delay to prevent UI blocking
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    // Final update with all processed data
    await this.finalizeDataBinding(data, binding);
  }

  // Process individual data chunk
  private async processDataChunk(chunk: any[], binding: any, chunkIndex: number, totalChunks: number): Promise<void> {
    try {
      // Update progress
      this.loadedDataPercentage = Math.round((chunkIndex / totalChunks) * 100);
      
      // Transform chunk data
      const transformedChunk = this.transformDataForWidget(chunk, binding, this.selectedItem!['type']);
      
      // Store chunk for final assembly
      if (!this.selectedItem!['processedChunks']) {
        this.selectedItem!['processedChunks'] = [];
      }
      this.selectedItem!['processedChunks'][chunkIndex - 1] = transformedChunk;
      
    } catch (error) {
      console.error(`Error processing chunk ${chunkIndex}:`, error);
    }
  }

  // Finalize data binding with all processed data
  private async finalizeDataBinding(allData: any[], binding: any): Promise<void> {
    try {
      console.log('Finalizing data binding with all processed data');
      
      // Transform all data for the widget
      const transformedData = this.transformDataForWidget(allData, binding, this.selectedItem!['type']);
      console.log('Final transformed data:', transformedData);
      
      // Apply data directly to widget
      this.selectedItem!['data'] = transformedData;
      
      // Clear processed chunks
      delete this.selectedItem!['processedChunks'];
      
      // Update dashboard state to trigger re-render
      this.dashboardState.updateItem(this.selectedItem!);
      
      // Force chart refresh with optimized update
      this.optimizedChartRefresh(this.selectedItem!);
      
      console.log('Live data applied successfully to widget');
      this.showDataBindingSuccess();
      
    } catch (error) {
      console.error('Error finalizing data binding:', error);
      this.showDataBindingError('Failed to finalize data binding');
    }
  }

  // Optimized chart refresh to prevent performance issues
  private optimizedChartRefresh(widget: any): void {
    try {
      console.log('Performing optimized chart refresh for widget:', widget['id']);
      
      // Use requestAnimationFrame for smooth updates
      requestAnimationFrame(() => {
        // Update widget data
        widget['lastUpdate'] = Date.now();
        
        // Force change detection
        this.dashboardState.updateItem(widget);
        
        // Additional refresh after a small delay
        setTimeout(() => {
          if (this.dashboardState.items) {
            const currentItems = [...this.dashboardState.items];
            this.dashboardState.setItems(currentItems);
          }
        }, 100);
        
        console.log('Chart refresh completed');
      });
      
    } catch (error) {
      console.error('Error during optimized chart refresh:', error);
    }
  }

  // Show data binding success message
  private showDataBindingSuccess(): void {
    // You can implement a toast notification here
    console.log('✅ Data binding successful! Live data applied to widget.');
  }

  // Show data binding error message
  private showDataBindingError(message: string): void {
    // You can implement a toast notification here
    console.error('❌ Data binding failed:', message);
  }

  // Reset binding form
  resetBindingForm(): void {
    this.selectedYAxisFields = [];
    this.selectedLegendFields = [];
    this.selectedMultiplesFields = [];
    this.selectedTooltipFields = [];
    this.newBindingXAxis = '';
    this.newBindingYAxis = '';
    this.newBindingUpdateFrequency = 'manual';
    this.newBindingDataLimit = '100';
  }

  // Update available fields when data source changes
  updateAvailableFields(): void {
    if (this.newBindingSource && this.dataSourcePreview) {
      const allFields = this.dataSourcePreview.columns?.map((col: any) => col.name) || [];
      // Filter fields based on selected widget type
      this.availableFields = allFields;
      console.log('Updated available fields for widget type:', this.selectedItem?.['type'], this.availableFields);
    } else {
      this.availableFields = [];
      console.log('No data source or preview, cleared available fields');
    }
  }



  /**
   * Filter fields that are likely numerical
   * @param fields - Array of field names
   * @returns Fields that appear to be numerical
   */
  private filterNumericalFields(fields: string[]): string[] {
    const numericalKeywords = [
      'count', 'sum', 'total', 'amount', 'value', 'price', 'cost', 'revenue',
      'sales', 'profit', 'loss', 'score', 'rating', 'percentage', 'percent',
      'rate', 'ratio', 'number', 'quantity', 'qty', 'volume', 'weight',
      'size', 'length', 'width', 'height', 'age', 'year', 'month', 'day',
      'hour', 'minute', 'second', 'duration', 'time', 'distance', 'speed'
    ];

    return fields.filter(field => {
      const lowerField = field.toLowerCase();
      return numericalKeywords.some(keyword => lowerField.includes(keyword)) ||
             /^\d/.test(field) || // Starts with number
             /_id$/.test(lowerField) || // Ends with _id
             /^id$/.test(lowerField); // Just "id"
    });
  }

  /**
   * Filter fields that are likely categorical
   * @param fields - Array of field names
   * @returns Fields that appear to be categorical
   */
  private filterCategoricalFields(fields: string[]): string[] {
    const categoricalKeywords = [
      'name', 'title', 'label', 'category', 'type', 'status', 'state',
      'region', 'country', 'city', 'department', 'team', 'group',
      'class', 'level', 'grade', 'rank', 'priority', 'severity',
      'color', 'size', 'brand', 'model', 'version', 'language',
      'gender', 'age_group', 'segment', 'channel', 'source'
    ];

    return fields.filter(field => {
      const lowerField = field.toLowerCase();
      return categoricalKeywords.some(keyword => lowerField.includes(keyword)) ||
             /^[a-zA-Z]/.test(field); // Starts with letter
    });
  }

  /**
   * Get display name for widget type
   * @param widgetType - The widget type
   * @returns Human-readable widget type name
   */
  getWidgetTypeDisplayName(widgetType: string): string {
    const typeNames: { [key: string]: string } = {
      'bar': 'Bar Chart',
      'line': 'Line Chart',
      'pie': 'Pie Chart',
      'donut': 'Donut Chart',
      'area': 'Area Chart',
      'scatter': 'Scatter Plot',
      'stacked': 'Stacked Chart',
      'kpi': 'KPI Widget',
      'table': 'Table Widget',
      'gauge': 'Gauge Widget',
      'progress': 'Progress Widget',
      'heatmap': 'Heatmap Widget',
      'filter': 'Filter Widget'
    };
    return typeNames[widgetType] || widgetType.toUpperCase();
  }

  /**
   * Get field description for widget type
   * @param widgetType - The widget type
   * @returns Description of what fields work best for this widget
   */
  getWidgetFieldDescription(widgetType: string): string {
    const descriptions: { [key: string]: string } = {
      'kpi': 'Numerical fields work best for displaying key metrics.',
      'gauge': 'Numerical fields are ideal for gauge measurements.',
      'progress': 'Numerical fields (0-100) work best for progress indicators.',
      'filter': 'Categorical fields are perfect for filter options.',
      'table': 'All field types can be displayed in tables.',
      'bar': 'Any field type can be used for bar charts.',
      'line': 'Any field type can be used for line charts.',
      'pie': 'Categorical fields for labels, numerical for values.',
      'donut': 'Categorical fields for labels, numerical for values.',
      'area': 'Any field type can be used for area charts.',
      'scatter': 'Any field type can be used for scatter plots.',
      'stacked': 'Any field type can be used for stacked charts.',
      'heatmap': 'Any field type can be used for heatmaps.'
    };
    return descriptions[widgetType] || '';
  }

  /**
   * Handle executed query selection change
   */
  onExecutedQueryChange(): void {
    if (this.selectedExecutedQuery) {
      const query = this.availableExecutedQueries.find(q => q.id === this.selectedExecutedQuery);
      if (query) {
        this.useExecutedQuery(query);
      }
    }
  }

  /**
   * Toggle table field selection
   * @param field - The field to toggle
   * @param event - The checkbox change event
   */
  toggleTableField(field: string, event: any): void {
    if (!this.selectedTableFields) {
      this.selectedTableFields = [];
    }
    
    if (event.target.checked) {
      if (!this.selectedTableFields.includes(field)) {
        this.selectedTableFields.push(field);
      }
    } else {
      const index = this.selectedTableFields.indexOf(field);
      if (index > -1) {
        this.selectedTableFields.splice(index, 1);
      }
    }
    
    this.validateBindingForm();
  }

  // Power BI Style Methods
  
  // Advanced data sampling with multiple strategies
  private applyPowerBISampling(data: any[], strategy: string, maxSize: number): any[] {
    if (data.length <= maxSize) return data;
    
    console.log(`Applying ${strategy} sampling: ${data.length} → ${maxSize} records`);
    
    switch (strategy) {
      case 'random':
        return this.randomSampling(data, maxSize);
      case 'systematic':
        return this.systematicSampling(data, maxSize);
      case 'stratified':
        return this.stratifiedSampling(data, maxSize);
      default:
        return this.stratifiedSampling(data, maxSize);
    }
  }
  
  // Random sampling (Power BI default)
  private randomSampling(data: any[], maxSize: number): any[] {
    const shuffled = [...data].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, maxSize);
  }
  
  // Systematic sampling (every nth record)
  private systematicSampling(data: any[], maxSize: number): any[] {
    const step = Math.floor(data.length / maxSize);
    const sampled = [];
    for (let i = 0; i < data.length && sampled.length < maxSize; i += step) {
      sampled.push(data[i]);
    }
    return sampled;
  }
  
  // Stratified sampling (maintains data distribution)
  private stratifiedSampling(data: any[], maxSize: number): any[] {
    // Group data by categories and sample proportionally
    const groups = new Map<string, any[]>();
    
    // Simple grouping by first field value
    data.forEach(item => {
      const key = String(Object.values(item)[0]).substring(0, 3); // First 3 chars
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(item);
    });
    
    const sampled: any[] = [];
    const samplesPerGroup = Math.ceil(maxSize / groups.size);
    
    groups.forEach(groupData => {
      const groupSample = this.randomSampling(groupData, samplesPerGroup);
      sampled.push(...groupSample);
    });
    
    return sampled.slice(0, maxSize);
  }
  
  // Progressive data loading (Power BI style)
  async loadDataProgressively(data: any[], chunkSize: number = 100): Promise<void> {
    this.isProgressiveLoading = true;
    this.totalDataChunks = Math.ceil(data.length / chunkSize);
    this.currentDataChunk = 0;
    this.loadedDataPercentage = 0;
    
    console.log(`Starting progressive loading: ${data.length} records in ${this.totalDataChunks} chunks`);
    
    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      this.currentDataChunk++;
      this.loadedDataPercentage = Math.round((this.currentDataChunk / this.totalDataChunks) * 100);
      
      // Process chunk
      await this.processDataChunk(chunk, null, this.currentDataChunk, this.totalDataChunks);
      
      // Small delay to show progress
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    this.isProgressiveLoading = false;
    console.log('Progressive loading completed');
  }
  

  
  // Drill-down functionality (Power BI style)
  enableDrillDownForWidget(widgetId: string, hierarchy: string[]): void {
    console.log(`Enabling drill-down for widget ${widgetId} with hierarchy:`, hierarchy);
    
    // Find the widget and enable drill-down
    const widget = this.items.find(item => item['id'] === widgetId);
    if (widget) {
      widget['drillDownEnabled'] = true;
      widget['drillDownHierarchy'] = hierarchy;
      widget['drillDownLevel'] = 0;
      
      // Update dashboard state
      this.dashboardState.updateItem(widget);
    }
  }
  
  // Execute drill-down
  executeDrillDown(widgetId: string, drillTo: string): void {
    const widget = this.items.find(item => item['id'] === widgetId);
    if (widget && widget['drillDownEnabled']) {
      console.log(`Drilling down in widget ${widgetId} to: ${drillTo}`);
      
      // Increase drill-down level
      widget['drillDownLevel'] = (widget['drillDownLevel'] || 0) + 1;
      
      // Update widget data based on drill-down
      this.updateWidgetDataForDrillDown(widget, drillTo);
      
      // Update dashboard state
      this.dashboardState.updateItem(widget);
    }
  }
  
  // Update widget data for drill-down
  private updateWidgetDataForDrillDown(widget: any, drillTo: string): void {
    // This would fetch more detailed data based on the drill-down selection
    console.log(`Updating widget data for drill-down to: ${drillTo}`);
    
    // For now, simulate getting more detailed data
    const detailedData = this.getDetailedDataForDrillDown(drillTo);
    if (detailedData) {
      widget.data = detailedData;
    }
  }
  
  // Get detailed data for drill-down
  private getDetailedDataForDrillDown(drillTo: string): any[] {
    // This would typically query the data source for more detailed information
    // For now, return sample detailed data
    return [
      { category: drillTo, subcategory: 'Detail 1', value: Math.random() * 100 },
      { category: drillTo, subcategory: 'Detail 2', value: Math.random() * 100 },
      { category: drillTo, subcategory: 'Detail 3', value: Math.random() * 100 }
    ];
  }
  
  // Cross-filtering (Power BI style)
  applyCrossFilter(filterField: string, filterValues: any[]): void {
    console.log(`Applying cross-filter: ${filterField} =`, filterValues);
    
    this.activeFilters.set(filterField, filterValues);
    
    // Apply filter to all widgets
    this.items.forEach(widget => {
      if (widget['dataBinding']) {
        this.applyFilterToWidget(widget, filterField, filterValues);
      }
    });
    
    // Update dashboard state - update each item individually
    this.items.forEach(widget => {
      this.dashboardState.updateItem(widget);
    });
  }
  
  // Apply filter to specific widget
  private applyFilterToWidget(widget: any, filterField: string, filterValues: any[]): void {
    if (widget['data'] && Array.isArray(widget['data'])) {
      const filteredData = widget['data'].filter((item: any) => 
        filterValues.includes(item[filterField])
      );
      
      // Update widget with filtered data
      widget['filteredData'] = filteredData;
      widget['activeFilters'] = { [filterField]: filterValues };
    }
  }
  
  // Auto-refresh functionality (Power BI style)
  startAutoRefresh(): void {
    if (this.isAutoRefreshEnabled) {
      console.log('Auto-refresh already running');
      return;
    }
    
    this.isAutoRefreshEnabled = true;
    console.log(`Starting auto-refresh every ${this.autoRefreshInterval}ms`);
    
    const refreshInterval = setInterval(() => {
      if (!this.isAutoRefreshEnabled) {
        clearInterval(refreshInterval);
        return;
      }
      
      this.refreshAllData();
    }, this.autoRefreshInterval);
  }
  
  // Stop auto-refresh
  stopAutoRefresh(): void {
    this.isAutoRefreshEnabled = false;
    console.log('Auto-refresh stopped');
  }
  
  // Refresh all data sources
  private async refreshAllData(): Promise<void> {
    console.log('Refreshing all data sources...');
    this.lastRefreshTime = new Date();
    
    try {
      // Refresh all active bindings - get from the service
      const allBindings = this.widgetDataBindingService.getAllBindings();
      const activeBindings = allBindings.filter(binding => binding.isActive);
      
      for (const binding of activeBindings) {
        await this.refreshBindingData(binding);
      }
      
      // Record successful refresh
      this.refreshHistory.push({
        timestamp: this.lastRefreshTime,
        status: 'success',
        recordCount: this.getTotalRecordCount()
      });
      
      console.log('Data refresh completed successfully');
      
    } catch (error) {
      console.error('Data refresh failed:', error);
      
      // Record failed refresh
      this.refreshHistory.push({
        timestamp: this.lastRefreshTime,
        status: 'failed',
        recordCount: 0
      });
    }
  }
  
  // Refresh specific binding data
  private async refreshBindingData(binding: any): Promise<void> {
    try {
      const newData = await this.fetchDataForBinding(binding);
      if (newData) {
        // Update widget data
        this.updateWidgetDataFromBinding(binding['id'], binding.bindingConfig?.dataMapping.isMultiSeries || false);
      }
    } catch (error) {
      console.error(`Failed to refresh binding ${binding['id']}:`, error);
    }
  }
  
  // Get total record count across all widgets
  private getTotalRecordCount(): number {
    return this.items.reduce((total, widget) => {
      if (widget['data'] && Array.isArray(widget['data'])) {
        return total + widget['data'].length;
      }
      return total;
    }, 0);
  }
  
  // Export data (Power BI style)
  exportWidgetData(widgetId: string, format: string): void {
    const widget = this.items.find(item => item['id'] === widgetId);
    if (!widget) {
      console.error('Widget not found for export');
      return;
    }
    
    console.log(`Exporting widget ${widgetId} data as ${format}`);
    
    switch (format) {
      case 'csv':
        this.exportAsCSV(widget);
        break;
      case 'excel':
        this.exportAsExcel(widget);
        break;
      case 'pdf':
        this.exportAsPDF(widget);
        break;
      case 'image':
        this.exportAsImage(widget);
        break;
      default:
        console.error('Unsupported export format:', format);
    }
  }
  
  // Export as CSV
  private exportAsCSV(widget: any): void {
    if (!widget['data'] || !Array.isArray(widget['data'])) {
      console.error('No data to export');
      return;
    }
    
    const headers = Object.keys(widget['data'][0]);
    const csvContent = [
      headers.join(','),
      ...widget['data'].map((row: any) => 
        headers.map(header => 
          JSON.stringify(row[header] || '')
        ).join(',')
      )
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${widget['title'] || 'widget'}_data.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    console.log('CSV export completed');
  }
  
  // Export as Excel (simplified)
  private exportAsExcel(widget: any): void {
    console.log('Excel export not implemented yet - would use a library like SheetJS');
    // In a real implementation, you'd use SheetJS or similar library
  }
  
  // Export as PDF (simplified)
  private exportAsPDF(widget: any): void {
    console.log('PDF export not implemented yet - would use a library like jsPDF');
    // In a real implementation, you'd use jsPDF or similar library
  }
  
  // Export as Image (simplified)
  private exportAsImage(widget: any): void {
    console.log('Image export not implemented yet - would use html2canvas');
    // In a real implementation, you'd use html2canvas or similar library
  }

  // Restore widget binding state when re-selecting
  private restoreWidgetBindingState(widgetId: string): void {
    console.log('Restoring binding state for widget:', widgetId);
    
    // Get the widget
    const widget = this.items.find(item => item['id'] === widgetId);
    if (!widget) {
      console.warn('Widget not found for binding restoration:', widgetId);
      return;
    }

    // Restore binding configuration
    const savedBindings = this.selectedWidgetBindings.get(widgetId);
    if (savedBindings) {
      console.log('Restoring saved bindings:', savedBindings);
      
      // Restore binding form values
      this.newBindingType = savedBindings.type || 'api';
      this.newBindingSource = savedBindings.source || '';
      this.newBindingXAxis = savedBindings.xAxis || '';
      this.newBindingYAxis = savedBindings.yAxis || '';
      this.newBindingUpdateFrequency = savedBindings.updateFrequency || 'manual';
      this.newBindingDataLimit = savedBindings.dataLimit || '100';
      
      // Restore selected fields
      this.selectedYAxisFields = savedBindings.selectedYAxis || [];
      this.selectedLegendFields = savedBindings.selectedLegend || [];
      this.selectedMultiplesFields = savedBindings.selectedMultiples || [];
      this.selectedTooltipFields = savedBindings.selectedTooltips || [];
      
      // Restore available fields
      this.availableFields = savedBindings.availableFields || [];
      
      // Show data preview if we have data
      if (savedBindings.data) {
        this.dataSourcePreview = savedBindings.data;
        this.showDataPreviewSection = true;
      }
    }

    // Restore widget data
    const savedData = this.selectedWidgetData.get(widgetId);
    if (savedData) {
      console.log('Restoring saved widget data:', savedData);
      widget['data'] = savedData;
      
      // Update dashboard state to trigger re-render
      this.dashboardState.updateItem(widget);
    }

    // Get current bindings for the widget and update data
    const currentBindings = this.getWidgetBindings(widgetId);
    if (currentBindings && currentBindings.length > 0) {
      console.log('Found active bindings for widget:', currentBindings);
      
      // Update widget data from active bindings
      this.updateWidgetDataFromBindings(currentBindings);
    } else if (savedData) {
      // If no active bindings but we have saved data, ensure it's applied
      console.log('No active bindings found, applying saved data directly');
      this.applyDataToWidget(widget, savedData);
    }
  }

  // Force chart widget to refresh and render data
  private refreshChartWidget(widget: any): void {
    try {
      console.log('Refreshing chart widget:', widget['id']);
      
      // Trigger change detection for the widget
      if (widget['data']) {
        // Force a data change to trigger ngOnChanges
        const currentData = widget['data'];
        widget['data'] = null;
        
        setTimeout(() => {
          widget['data'] = currentData;
          this.dashboardState.updateItem(widget);
          console.log('Chart widget data refreshed');
        }, 50);
      }
      
    } catch (error) {
      console.error('Error refreshing chart widget:', error);
    }
  }

  // Apply data directly to widget and trigger change detection
  private applyDataToWidget(widget: any, data: any): void {
    try {
      console.log('Applying data directly to widget:', widget['id'], 'Data:', data);
      
      // Update widget data
      widget['data'] = data;
      
      // Force change detection by updating the dashboard state
      this.dashboardState.updateItem(widget);
      
      // Also trigger a manual change detection cycle
      setTimeout(() => {
        if (this.dashboardState.items) {
          const currentItems = [...this.dashboardState.items];
          this.dashboardState.setItems(currentItems);
        }
      }, 100);
      
      // Refresh chart widget specifically
      this.refreshChartWidget(widget);
      
      console.log('Data applied successfully to widget');
      
    } catch (error) {
      console.error('Error applying data to widget:', error);
    }
  }

  // Save widget binding state when leaving
  private saveWidgetBindingState(widgetId: string): void {
    if (!widgetId) return;
    
    console.log('Saving binding state for widget:', widgetId);
    
    // Save current binding form state
    const bindingState = {
      type: this.newBindingType,
      source: this.newBindingSource,
      xAxis: this.newBindingXAxis,
      yAxis: this.newBindingYAxis,
      updateFrequency: this.newBindingUpdateFrequency,
      dataLimit: this.newBindingDataLimit,
      selectedYAxis: this.selectedYAxisFields,
      selectedLegend: this.selectedLegendFields,
      selectedMultiples: this.selectedMultiplesFields,
      selectedTooltips: this.selectedTooltipFields,
      availableFields: this.availableFields,
      data: this.dataSourcePreview
    };
    
    this.selectedWidgetBindings.set(widgetId, bindingState);
    
    // Save current widget data
    const widget = this.items.find(item => item['id'] === widgetId);
    if (widget && widget['data']) {
      this.selectedWidgetData.set(widgetId, widget['data']);
    }
    
    console.log('Binding state saved for widget:', widgetId, bindingState);
  }

  // Data binding methods
  onBindingTypeChange(): void {
    this.newBindingSource = '';
    this.newBindingXAxis = '';
    this.newBindingYAxis = '';
    this.availableDataSources = [];
    this.availableFields = [];
    this.selectedStoredQuery = '';
    this.availableStoredQueries = [];
    this.availableExecutedQueries = [];
    
    if (this.newBindingType) {
      this.loadAvailableDataSources();
    }
  }

  /* 
  This method is called when the data source is changed.
  It resets the X-axis and Y-axis fields and loads the available fields.
   */
  onDataSourceChange(): void {
    this.newBindingXAxis = '';
    this.newBindingYAxis = '';
    this.availableFields = [];
    this.selectedStoredQuery = '';
    this.availableStoredQueries = [];
    
    // Clear dummy data from selected widget when switching to live data source
    if (this.selectedItem && this.newBindingType !== 'computed') {
      this.clearDummyDataFromWidget(this.selectedItem);
      console.log('Cleared dummy data when switching to live data source');
    }
    
    if (this.newBindingSource) {
      this.loadAvailableFields();
      
      // If it's a database connection, also load executed queries and stored queries
      if (this.newBindingType === 'database') {
        this.loadStoredQueries(this.newBindingSource);
      }
    }
  }

  onChartTypeChange(): void {
    // Handle chart type change
    console.log('Chart type changed to:', this.selectedItem?.['chartType']);
  }


  /**
   * Load stored queries for the selected database connection
   * @param connectionId - The database connection ID
   */
  loadStoredQueries(connectionId: string): void {
    try {
      if (this.newBindingType === 'database' && connectionId) {
        // Use the existing getExecutedQueries method that matches your backend API
        this.databaseService.getExecutedQueries(connectionId).subscribe({
          next: (queries) => {
            this.availableStoredQueries = queries;
            console.log('Loaded stored queries:', queries);
          },
          error: (error) => {
            console.error('Error loading stored queries:', error);
            this.availableStoredQueries = [];
          }
        });
      }
    } catch (error) {
      console.error('Error loading stored queries:', error);
      this.availableStoredQueries = [];
    }
  }

  /**
   * Handle stored query selection change
   */
  onStoredQueryChange(): void {
    this.availableFields = [];
    console.log('Selected stored query:', this.selectedStoredQuery);
    if (this.selectedStoredQuery) {
      this.loadFieldsFromExecutedQuery();
    }
  }

  /**
   * Load fields from the selected stored query
   * @param queryId - The stored query ID
   */
  loadFieldsFromExecutedQuery(): void {
    try {
      const query = this.availableStoredQueries.find(q => q.id == this.selectedStoredQuery);
      if (this.selectedStoredQuery && this.newBindingSource) {
        // Execute the stored query to get field information using existing method
        this.databaseService.executeQuery(this.newBindingSource, query.query).subscribe({
          next: (result) => {
            if (result.success && result.data && result.data.length > 0) {
              // Extract column names from the first row and filter by widget type
              const allFields = Object.keys(result.data[0]);
              this.availableFields = allFields;
              console.log('Database connection ID:', this.newBindingSource);
              console.log('Loaded fields from stored query for widget type:', this.selectedItem?.['type'], this.availableFields);
              
              // Initialize dataSourcePreview if it's null
              if (!this.dataSourcePreview) {
                this.dataSourcePreview = {
                  type: 'database',
                  totalRows: result.data.length,
                  columns: this.availableFields.map(field => ({ name: field, type: 'string' })),
                  sampleData: []
                };
              }
              
              // Update preview data with live data
              this.dataSourcePreview.sampleData = result.data.slice(0, 5);
              this.dataSourcePreview.isLiveData = true; // Mark as live data
              this.showDataPreviewSection = true;
              
              // Clear any dummy data from the selected widget if it exists
              if (this.selectedItem) {
                this.clearDummyDataFromWidget(this.selectedItem);
                console.log('Cleared dummy data from widget when loading stored query');
              }
            }
          },
          error: (error) => {
            console.error('Error executing stored query:', error);
            this.availableFields = [];
          }
        });
      }
    } catch (error) {
      console.error('Error loading fields from stored query:', error);
      this.availableFields = [];
    }
  }

  /**
   * Use an executed query for data binding
   */
  useExecutedQuery(query: any): void {
    try {
      console.log('Using executed query:', query);
      
      // Set the query as the data source
      this.newBindingSource = query.connectionId;
      
      // Load the fields from the query results
      this.availableFields = query.resultColumns || [];
      
      // Auto-populate X and Y axis if possible
      if (this.availableFields.length >= 2) {
        // Try to find suitable fields for X and Y axis
        const numericFields = this.availableFields.filter(field => 
          query.resultColumns.includes(field) && 
          (field.toLowerCase().includes('count') || 
           field.toLowerCase().includes('sum') || 
           field.toLowerCase().includes('amount') ||
           field.toLowerCase().includes('value'))
        );
        
        const textFields = this.availableFields.filter(field => 
          query.resultColumns.includes(field) && 
          !numericFields.includes(field)
        );
        
        if (textFields.length > 0) {
          this.newBindingXAxis = textFields[0];
        }
        
        /* if (numericFields.length > 0) {
          this.newBindingYAxis = numericFields[0];
        } */
      }
      
      // Show success message
      this.showDataBindingSuccess();
      
    } catch (error: any) {
      console.error('Error using executed query:', error);
      this.showDataBindingError('Failed to use executed query: ' + error.message);
    }
  }

  /**
   * Preview the results of an executed query
   */
  previewExecutedQuery(query: any): void {
    try {
      console.log('Previewing executed query:', query);
      
      // Set up data preview
      this.dataSourcePreview = {
        dataSourceId: query.name,
        type: 'database',
        totalRows: query.resultRowCount,
        columns: query.resultColumns.map((col: string) => ({
          name: col,
          type: 'string', // Default type
          sampleValue: `Sample from ${query.name}`
        })),
        sampleData: [] // Will be populated when we execute the query
      };
      
      this.showDataPreviewSection = true;
      
      // Execute the query to get preview data
      this.databaseService.executeQuery(query.connectionId, query.query).subscribe({
        next: (result) => {
          if (result.success && result.data) {
            this.dataSourcePreview.sampleData = result.data.slice(0, 5); // Show first 5 rows
            console.log('Query preview data loaded:', this.dataSourcePreview.sampleData);
          }
        },
        error: (error) => {
          console.error('Error previewing query:', error);
          this.showDataBindingError('Failed to preview query: ' + error.message);
        }
      });
      
    } catch (error: any) {
      console.error('Error previewing executed query:', error);
      this.showDataBindingError('Failed to preview executed query: ' + error.message);
    }
  }

  loadAvailableDataSources(): void {
    switch (this.newBindingType) {
      case 'api':
        this.availableDataSources = this.apiService.getEndpoints().map(endpoint => ({
          id: endpoint.id,
          name: endpoint.name,
          kind: 'api' as DataSourceKind,
          config: endpoint
        }));
        break;
      case 'database':
        // Use Observable-based method
        this.databaseService.getConnections().subscribe(connections => {
          this.availableDataSources = connections
            .filter(conn => conn.id) // Only include connections with valid IDs
            .map(conn => ({
              id: conn.id!,
              name: conn.name,
              kind: 'postgres' as DataSourceKind,
              config: conn
            }));
        });
        break;
      case 'file':
        this.availableDataSources = this.fileUploadService.getUploadHistory().map(file => ({
          id: file.fileName,
          name: file.fileName,
          kind: 'api' as DataSourceKind,
          config: file
        }));
        break;
      default:
        this.availableDataSources = [];
    }
  }

  /**
   * Loads available fields from the selected data source
   * 
   * Dynamically extracts field names from the selected data source based on its type.
   * For API endpoints, fetches sample data to extract fields.
   * For database connections, gets schema information.
   * For uploaded files, reads the actual data structure.
   */
  loadAvailableFields(): void {
    if (!this.newBindingSource) return;
    
    // Clear previous fields
    this.availableFields = [];
    
    try {
      switch (this.newBindingType) {
        case 'api':
          // Get fields from API endpoint data
          const endpoint = this.apiService.getEndpoints().find(ep => ep.id === this.newBindingSource);
          if (endpoint) {
            this.fetchApiData(endpoint).then(data => {
              if (data && Array.isArray(data) && data.length > 0) {
                this.availableFields = Object.keys(data[0]);
                console.log('Loaded API fields:', this.availableFields);
              }
            }).catch(error => {
              console.error('Failed to fetch API data for fields:', error);
              // Fallback to empty array
              this.availableFields = [];
            });
          }
          break;
          
        case 'database':
          // Get fields from database connection schema
          this.databaseService.getConnections().subscribe(connections => {
            const connection = connections.find(conn => conn.id === this.newBindingSource);
            if (connection && connection.id) {
              // Try to get schema or sample data from database
              this.databaseService.getSchema(connection.id).subscribe({
                next: (schema) => {
                  if (schema && schema.tables && schema.tables.length > 0) {
                    // Extract column names from the first table
                    const columns = schema.tables[0].columns || [];
                    this.availableFields = columns.map((col: any) => col.name);
                    console.log('Loaded database fields:', this.availableFields);
                  } else {
                    // Fallback: try to get sample data
                    this.fetchDatabaseData(connection).then(data => {
                      if (data && Array.isArray(data) && data.length > 0) {
                        this.availableFields = Object.keys(data[0]);
                        console.log('Loaded database fields from sample data:', this.availableFields);
                      }
                    });
                  }
                },
                error: (error) => {
                  console.error('Failed to get database schema:', error);
                  // Fallback: try to get sample data
                  this.fetchDatabaseData(connection).then(data => {
                    if (data && Array.isArray(data) && data.length > 0) {
                      this.availableFields = Object.keys(data[0]);
                      console.log('Loaded database fields from sample data:', this.availableFields);
                    }
                  });
                }
              });
            }
          });
          break;
          
        case 'file':
          // Get fields from uploaded file data
          const files = this.fileUploadService.getUploadHistory();
          const file = files.find(f => f.fileName === this.newBindingSource);
          if (file && file.data) {
            if (Array.isArray(file.data) && file.data.length > 0) {
              this.availableFields = Object.keys(file.data[0]);
              console.log('Loaded file fields:', this.availableFields);
            } else if (file.columns && file.columns.length > 0) {
              // Use columns if available (from CSV/Excel files)
              this.availableFields = file.columns;
              console.log('Loaded file fields from columns:', this.availableFields);
            }
          }
          break;
          
        default:
          console.warn('Unknown data source type:', this.newBindingType);
          this.availableFields = [];
      }
    } catch (error) {
      console.error('Error loading available fields:', error);
      this.availableFields = [];
    }
    
    console.log('Final available fields:', this.availableFields);
  }

  validateBindingForm(): boolean {
    return true;
    // Validate the binding form
    /* const isValid = !!(this.newBindingType && this.newBindingSource && 
      (this.newBindingXAxis || this.newBindingYAxis || this.selectedTableFields.length > 0));
    
    console.log('Validating binding form:', {
      type: this.newBindingType,
      source: this.newBindingSource,
      xAxis: this.newBindingXAxis,
      yAxis: this.newBindingYAxis,
      tableFields: this.selectedTableFields,
      isValid: isValid
    });
    
    return isValid; */
  }


}
