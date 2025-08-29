import { Component, OnInit, OnDestroy } from '@angular/core';
import { RealTimeDataService, RealTimeConnection, RealTimeConfig } from '../../../core/real-time-data.service';
import { WidgetDataBindingService, WidgetDataBinding } from '../../../core/widget-data-binding.service';
import { ApiService, ApiEndpoint } from '../../../core/api.service';
import { DashboardStateService } from '../../../core/dashboard-state.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-real-time-data',
  templateUrl: './real-time-data.component.html',
  styleUrls: ['./real-time-data.component.css']
})
export class RealTimeDataComponent implements OnInit, OnDestroy {
  // Real-time connections
  connections: RealTimeConnection[] = [];
  connectionStats: any = {};
  
  // Widget bindings
  bindings: WidgetDataBinding[] = [];
  bindingStats: any = {};
  
  // API endpoints
  apiEndpoints: ApiEndpoint[] = [];
  
  // UI state
  showNewConnectionForm = false;
  showNewBindingForm = false;
  showEditBindingForm = false;
  selectedConnection: RealTimeConnection | null = null;
  selectedBinding: WidgetDataBinding | null = null;
  
  // Form data
  newConnection = {
    endpointId: '',
    type: 'polling' as 'websocket' | 'sse' | 'polling',
    config: {
      pollingInterval: 5000,
      retryAttempts: 3,
      retryDelay: 1000,
      timeout: 30000,
      autoReconnect: true,
      maxReconnectAttempts: 5
    }
  };
  
  newBinding = {
    widgetId: '',
    dataSourceType: 'api' as 'api' | 'database' | 'file' | 'computed',
    dataSourceId: '',
    bindingConfig: {
      dataMapping: {
        xAxis: '',
        yAxis: '',
        series: '',
        labels: '',
        value: '',
        columns: [] as string[]
      },
      realTime: {
        enabled: false,
        type: 'polling' as 'websocket' | 'sse' | 'polling',
        config: {}
      },
      transformation: {
        type: 'none' as 'none' | 'filter' | 'map' | 'aggregate' | 'custom',
        config: {}
      }
    }
  };

  // Edit binding form (copy of newBinding for editing)
  editBinding = { ...this.newBinding };
  
  // Available widgets from current dashboard
  availableWidgets: any[] = [];
  
  private subscription = new Subscription();

  constructor(
    private realTimeDataService: RealTimeDataService,
    private widgetDataBindingService: WidgetDataBindingService,
    private apiService: ApiService,
    private dashboardStateService: DashboardStateService
  ) {}

  ngOnInit(): void {
    this.loadData();
    this.subscribeToServices();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  /**
   * Load initial data
   */
  private loadData(): void {
    this.apiEndpoints = this.apiService.getEndpoints();
    this.loadAvailableWidgets();
    this.updateConnectionStats();
    this.updateBindingStats();
  }

  /**
   * Load available widgets from current dashboard
   */
  private loadAvailableWidgets(): void {
    const dashboardItems = this.dashboardStateService.items;
    this.availableWidgets = dashboardItems
      .filter(item => item['id'] && item['label']) // Only items with ID and label
      .map(item => ({
        id: item['id'],
        name: item['label'] || `Widget ${item['id']}`,
        type: item['type'] || 'unknown',
        x: item.x,
        y: item.y,
        cols: item.cols,
        rows: item.rows
      }))
      .sort((a, b) => {
        // Sort by position: top to bottom, left to right
        if (a.y !== b.y) return a.y - b.y;
        return a.x - b.x;
      });
  }

  /**
   * Subscribe to service observables
   */
  private subscribeToServices(): void {
    this.subscription.add(
      this.realTimeDataService.connections$.subscribe(connections => {
        this.connections = connections;
        this.updateConnectionStats();
      })
    );

    this.subscription.add(
      this.widgetDataBindingService.bindings$.subscribe(bindings => {
        this.bindings = bindings;
        this.updateBindingStats();
      })
    );

    this.subscription.add(
      this.apiService.endpoints$.subscribe(endpoints => {
        this.apiEndpoints = endpoints;
      })
    );

    // Subscribe to dashboard changes to update available widgets
    this.subscription.add(
      this.dashboardStateService.items$.subscribe(() => {
        this.loadAvailableWidgets();
      })
    );
  }

  /**
   * Update connection statistics
   */
  private updateConnectionStats(): void {
    this.connectionStats = this.realTimeDataService.getConnectionStats();
  }

  /**
   * Update binding statistics
   */
  private updateBindingStats(): void {
    this.bindingStats = this.widgetDataBindingService.getBindingStats();
  }

  /**
   * Create new real-time connection
   */
  createConnection(): void {
    if (!this.newConnection.endpointId) {
      alert('Please select an API endpoint');
      return;
    }

    try {
      const connectionId = this.realTimeDataService.createConnection(
        this.newConnection.endpointId,
        this.newConnection.type,
        this.newConnection.config
      );

      console.log('Real-time connection created:', connectionId);
      this.showNewConnectionForm = false;
      this.resetNewConnectionForm();
    } catch (error) {
      console.error('Failed to create connection:', error);
      alert('Failed to create connection');
    }
  }

  /**
   * Create new widget binding
   */
  createBinding(): void {
    if (!this.newBinding.widgetId || !this.newBinding.dataSourceId) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      const bindingId = this.widgetDataBindingService.createBinding(
        this.newBinding.widgetId,
        this.newBinding.dataSourceType,
        this.newBinding.dataSourceId,
        this.newBinding.bindingConfig
      );

      console.log('Widget binding created:', bindingId);
      this.showNewBindingForm = false;
      this.resetNewBindingForm();
    } catch (error) {
      console.error('Failed to create binding:', error);
      alert('Failed to create binding');
    }
  }

  /**
   * Start editing a widget binding
   */
  startEditBinding(binding: WidgetDataBinding): void {
    this.editBinding = {
      widgetId: binding.widgetId,
      dataSourceType: binding.dataSourceType,
      dataSourceId: binding.dataSourceId,
      bindingConfig: {
        dataMapping: {
          xAxis: binding.bindingConfig.dataMapping?.xAxis || '',
          yAxis: binding.bindingConfig.dataMapping?.yAxis || '',
          series: binding.bindingConfig.dataMapping?.series || '',
          labels: binding.bindingConfig.dataMapping?.labels || '',
          value: binding.bindingConfig.dataMapping?.value || '',
          columns: binding.bindingConfig.dataMapping?.columns || []
        },
        realTime: {
          enabled: binding.bindingConfig.realTime?.enabled || false,
          type: binding.bindingConfig.realTime?.type || 'polling',
          config: binding.bindingConfig.realTime?.config || {}
        },
        transformation: {
          type: binding.bindingConfig.transformation?.type || 'none',
          config: binding.bindingConfig.transformation?.config || {}
        }
      }
    };
    this.showEditBindingForm = true;
    this.showNewBindingForm = false;
  }

  /**
   * Update existing widget binding
   */
  updateBinding(): void {
    if (!this.editBinding.widgetId || !this.editBinding.dataSourceId) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      // Find the binding to update
      const bindingToUpdate = this.bindings.find(b => 
        b.widgetId === this.editBinding.widgetId && 
        b.dataSourceType === this.editBinding.dataSourceType &&
        b.dataSourceId === this.editBinding.dataSourceId
      );

      if (bindingToUpdate) {
        this.widgetDataBindingService.updateBinding(
          bindingToUpdate.id,
          { bindingConfig: this.editBinding.bindingConfig }
        );

        console.log('Widget binding updated:', bindingToUpdate.id);
        this.showEditBindingForm = false;
        this.resetEditBindingForm();
      } else {
        alert('Binding not found for update');
      }
    } catch (error) {
      console.error('Failed to update binding:', error);
      alert('Failed to update binding');
    }
  }

  /**
   * Cancel editing binding
   */
  cancelEditBinding(): void {
    this.showEditBindingForm = false;
    this.resetEditBindingForm();
  }

  /**
   * Disconnect a real-time connection
   */
  disconnectConnection(connectionId: string): void {
    if (confirm('Are you sure you want to disconnect this connection?')) {
      this.realTimeDataService.disconnect(connectionId);
    }
  }

  /**
   * Delete a widget binding
   */
  deleteBinding(bindingId: string): void {
    if (confirm('Are you sure you want to delete this binding?')) {
      this.widgetDataBindingService.deleteBinding(bindingId);
    }
  }

  /**
   * Toggle binding active state
   */
  toggleBindingActive(binding: WidgetDataBinding): void {
    this.widgetDataBindingService.setBindingActive(binding.id, !binding.isActive);
  }

  /**
   * Select connection for details
   */
  selectConnection(connection: RealTimeConnection): void {
    this.selectedConnection = connection;
    this.selectedBinding = null;
  }

  /**
   * Select binding for details
   */
  selectBinding(binding: WidgetDataBinding): void {
    this.selectedBinding = binding;
    this.selectedConnection = null;
  }

  /**
   * Get connection status badge class
   */
  getConnectionStatusClass(status: string): string {
    switch (status) {
      case 'connected': return 'bg-success';
      case 'connecting': return 'bg-warning';
      case 'disconnected': return 'bg-secondary';
      case 'error': return 'bg-danger';
      default: return 'bg-secondary';
    }
  }

  /**
   * Get binding status badge class
   */
  getBindingStatusClass(binding: WidgetDataBinding): string {
    if (binding.error) return 'bg-danger';
    if (binding.isActive) return 'bg-success';
    return 'bg-secondary';
  }

  /**
   * Get binding status text
   */
  getBindingStatusText(binding: WidgetDataBinding): string {
    if (binding.error) return 'Error';
    if (binding.isActive) return 'Active';
    return 'Inactive';
  }

  /**
   * Get endpoint name by ID
   */
  getEndpointName(endpointId: string): string {
    const endpoint = this.apiEndpoints.find(ep => ep.id === endpointId);
    return endpoint ? endpoint.name : 'Unknown Endpoint';
  }

  /**
   * Get widget name by ID
   */
  getWidgetName(widgetId: string): string {
    const widget = this.availableWidgets.find(w => w.id === widgetId);
    return widget ? widget.name : 'Unknown Widget';
  }

  /**
   * Reset new connection form
   */
  private resetNewConnectionForm(): void {
    this.newConnection = {
      endpointId: '',
      type: 'polling',
      config: {
        pollingInterval: 5000,
        retryAttempts: 3,
        retryDelay: 1000,
        timeout: 30000,
        autoReconnect: true,
        maxReconnectAttempts: 5
      }
    };
  }

  /**
   * Reset new binding form
   */
  private resetNewBindingForm(): void {
    this.newBinding = {
      widgetId: '',
      dataSourceType: 'api',
      dataSourceId: '',
      bindingConfig: {
        dataMapping: {
          xAxis: '',
          yAxis: '',
          series: '',
          labels: '',
          value: '',
          columns: [] as string[]
        },
        realTime: {
          enabled: false,
          type: 'polling',
          config: {}
        },
        transformation: {
          type: 'none',
          config: {}
        }
      }
    };
  }

  /**
   * Reset edit binding form
   */
  private resetEditBindingForm(): void {
    this.editBinding = { ...this.newBinding };
  }

  /**
   * Format timestamp
   */
  formatTimestamp(timestamp: Date): string {
    return new Date(timestamp).toLocaleString();
  }

  /**
   * Get data source type icon
   */
  getDataSourceTypeIcon(type: string): string {
    switch (type) {
      case 'api': return 'fas fa-globe';
      case 'database': return 'fas fa-database';
      case 'file': return 'fas fa-file';
      case 'computed': return 'fas fa-calculator';
      default: return 'fas fa-question';
    }
  }

  /**
   * Get connection type icon
   */
  getConnectionTypeIcon(type: string): string {
    switch (type) {
      case 'websocket': return 'fas fa-plug';
      case 'sse': return 'fas fa-stream';
      case 'polling': return 'fas fa-sync-alt';
      default: return 'fas fa-question';
    }
  }
}
