import { Component, Input, OnInit, OnChanges, SimpleChanges, Renderer2, ElementRef, Inject, OnDestroy, ViewContainerRef, ComponentRef, TemplateRef, ViewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DatabaseService } from 'src/app/core/database.service';
import { ApiService } from 'src/app/core/api.service';

export interface TableColumn {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  visible?: boolean;
  order?: number;
  type?: 'text' | 'number' | 'email' | 'status' | 'date' | 'currency';
  align?: 'left' | 'center' | 'right';
  format?: string;
}

export interface TableRow {
  [key: string]: any;
}

@Component({
  selector: 'app-table-widget',
  templateUrl: './table-widget.component.html',
  styleUrls: ['./table-widget.component.css']
})
export class TableWidgetComponent implements OnInit, OnChanges, OnDestroy {
  @Input() title: string = 'Table Widget';
  @Input() data: any[] = [];
  @Input() widget?: any; // Full widget object for advanced properties

  // Table properties
  columns: TableColumn[] = [];
  rows: TableRow[] = [];
  showHeaders = true;
  enablePagination = true;
  rowsPerPage = 10;
  enableSorting = true;
  enableColumnSelection = true;
  enableColumnReorder = true;
  showColumnSettings = false;
  currentPage = 1;
  sortColumn = '';
  sortDirection: 'asc' | 'desc' = 'asc';
  
  // For modal column management
  modalColumns: TableColumn[] = [];
  
  // Modal management
  private modalComponentRef: ComponentRef<any> | null = null;

  // Pagination
  totalPages = 1;
  startIndex = 0;
  endIndex = 0;

  constructor(
    private renderer: Renderer2,
    private elementRef: ElementRef,
    @Inject(DOCUMENT) private document: Document,
    private viewContainerRef: ViewContainerRef,
    private databaseService: DatabaseService,
    private apiService: ApiService
  ) {}

  ngOnInit() {
    this.updateProperties();
    //this.processData();
  }

  ngOnChanges(changes: SimpleChanges) {
    console.log('Table widget ngOnChanges triggered:', Object.keys(changes));
    
    // Only process data if data binding configuration changed
    if (changes['data']) {
      console.log('Table widget: Data input changed, processing data');
      this.processData();
    }
    
    // Check if widget data binding configuration changed
    if (changes['widget']) {
      // Always update properties when widget changes
      this.updateProperties();
    }
  }

  /**
   * Check if only UI properties changed (not data binding related)
   */
  private onlyUIPropertiesChanged(previousWidget: any, currentWidget: any): boolean {
    if (!previousWidget || !currentWidget) {
      return false;
    }

    const prevProps = previousWidget.properties || {};
    const currProps = currentWidget.properties || {};

    // List of UI-only properties that don't require data processing
    const uiOnlyProperties = [
      'showHeaders',
      'enablePagination',
      'rowsPerPage',
      'enableSorting',
      'enableColumnSelection',
      'enableColumnReorder',
      'title',
      'columnVisibility',
      'columnOrder',
      'columnAlignment',
      'columnColors'
    ];

    // Check if only UI properties changed
    for (const prop of uiOnlyProperties) {
      if (JSON.stringify(prevProps[prop]) !== JSON.stringify(currProps[prop])) {
        // Check if data binding is the same
        const prevDataBinding = previousWidget.dataBinding;
        const currDataBinding = currentWidget.dataBinding;
        
        if (JSON.stringify(prevDataBinding) === JSON.stringify(currDataBinding)) {
          return true; // Only UI properties changed, data binding is the same
        }
      }
    }

    return false;
  }

  updateProperties() {
    if (this.widget) {
      this.showHeaders = this.widget.properties.showHeaders !== false;
      this.enablePagination = this.widget.properties.enablePagination !== false;
      this.rowsPerPage = this.widget.properties.rowsPerPage || 10;
      this.enableSorting = this.widget.properties.enableSorting !== false;
      this.enableColumnSelection = this.widget.properties.enableColumnSelection !== false;
      this.enableColumnReorder = this.widget.properties.enableColumnReorder !== false;
      
      // Update title if provided
      if (this.widget.title) {
        this.title = this.widget.title;
      }
      
      // Update pagination when properties change
      this.updatePagination();
    }
  }

  processData() {
    console.log('Processing table widget data - API call may be triggered:', this.widget);
    
    if (this.widget && this.widget.dataBinding) {
      const dataBinding = this.widget.dataBinding;
      
      if (dataBinding.dataSourceType === 'database') {
        this.getDataFromDatabase();
        return; // Exit early, processData will be called again after data is fetched
      } else if (dataBinding.dataSourceType === 'api') {
        this.getDataFromApi();
        return; // Exit early, processData will be called again after data is fetched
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

    // Process the data (extract columns, update rows, pagination)
    this.processTableData();
  }

  processTableData() {
    // Extract columns from data
    if (this.data.length > 0) {
      const firstRow = this.data[0];
      this.columns = Object.keys(firstRow).map((key, index) => {
        const columnType = this.detectColumnType(key, firstRow[key]) || 'text';
        return {
          key,
          label: this.formatColumnLabel(key),
          sortable: this.enableSorting,
          width: this.getDefaultColumnWidth(columnType),
          visible: true,
          order: index,
          type: columnType,
          align: this.getColumnAlignment(key, firstRow[key]),
          format: this.getColumnFormat(key, firstRow[key])
        };
      });
    }
    console.log('columns', this.columns);
    console.log('processTableData', this.data);
    this.rows = [...this.data];
    this.updatePagination();
  }

  getDataFromDatabase() {
    if (!this.widget.dataBinding) return;
    
    console.log('Table widget: Making database API call');
    const dataBinding = this.widget.dataBinding;
    const queryId = dataBinding.bindingConfig.dataSource.storedQueryId;
    
    //this.databaseService.executeQuery(dataBinding.dataSourceId, query).subscribe({
    this.databaseService.executeQueryById(queryId).subscribe({
      next: (data) => {
        if (data && data.data.length > 0) {
          this.data = data.data;
          //console.log('getDataFromDatabase', this.data);
          this.processTableData(); // Call processTableData instead of processData
        } else {
          this.generateSampleData();
        }
      },
      error: (error) => {
        console.error('Error fetching table data from database:', error);
        this.generateSampleData();
      }
    });
  }

  getDataFromApi() {
    if (!this.widget.dataBinding) return;
    
    console.log('Table widget: Making API call');
    const dataBinding = this.widget.dataBinding;
    const endpointId = dataBinding.dataSourceId;
    
    this.apiService.executeRequest(endpointId).subscribe({
      next: (response: any) => {
        if (response.success && response.data && response.data.length > 0) {
          this.data = response.data;
          this.processTableData(); // Call processTableData instead of processData
        } else {
          this.generateSampleData();
        }
      },
      error: (error: any) => {
        console.error('Error fetching table data from API:', error);
        this.generateSampleData();
      }
    });
  }

  processFileData() {
    // Process file data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      this.processTableData(); // Call processTableData instead of processData
    } else {
      this.generateSampleData();
    }
  }

  processComputedData() {
    // Process computed data if available
    if (this.widget.data && this.widget.data.length > 0) {
      this.data = this.widget.data;
      this.processTableData(); // Call processTableData instead of processData
    } else {
      this.generateSampleData();
    }
  }

  generateSampleData() {
    this.data = [
      { id: 1, name: 'John Doe', email: 'john@example.com', role: 'Admin', status: 'Active' },
      { id: 2, name: 'Jane Smith', email: 'jane@example.com', role: 'User', status: 'Active' },
      { id: 3, name: 'Bob Johnson', email: 'bob@example.com', role: 'Manager', status: 'Inactive' },
      { id: 4, name: 'Alice Brown', email: 'alice@example.com', role: 'User', status: 'Active' },
      { id: 5, name: 'Charlie Wilson', email: 'charlie@example.com', role: 'Admin', status: 'Active' },
      { id: 6, name: 'Diana Davis', email: 'diana@example.com', role: 'User', status: 'Inactive' },
      { id: 7, name: 'Edward Miller', email: 'edward@example.com', role: 'Manager', status: 'Active' },
      { id: 8, name: 'Fiona Garcia', email: 'fiona@example.com', role: 'User', status: 'Active' },
      { id: 9, name: 'George Martinez', email: 'george@example.com', role: 'Admin', status: 'Active' },
      { id: 10, name: 'Helen Rodriguez', email: 'helen@example.com', role: 'User', status: 'Inactive' }
    ];
  }

  formatColumnLabel(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  updatePagination() {
    this.totalPages = Math.ceil(this.rows.length / this.rowsPerPage);
    this.currentPage = Math.min(this.currentPage, this.totalPages);
    this.currentPage = Math.max(1, this.currentPage);
    
    this.startIndex = (this.currentPage - 1) * this.rowsPerPage;
    this.endIndex = Math.min(this.startIndex + this.rowsPerPage, this.rows.length);
  }

  getCurrentPageRows(): TableRow[] {
    return this.rows.slice(this.startIndex, this.endIndex);
  }

  sortTable(column: TableColumn) {
    if (!this.enableSorting || !column.sortable) return;

    if (this.sortColumn === column.key) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column.key;
      this.sortDirection = 'asc';
    }

    this.rows.sort((a, b) => {
      const aVal = a[column.key];
      const bVal = b[column.key];
      
      if (aVal === bVal) return 0;
      
      const comparison = aVal < bVal ? -1 : 1;
      return this.sortDirection === 'asc' ? comparison : -comparison;
    });

    this.updatePagination();
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePagination();
    }
  }

  getSortIcon(column: TableColumn): string {
    if (this.sortColumn !== column.key) return 'fas fa-sort';
    return this.sortDirection === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }

  getSortClass(column: TableColumn): string {
    if (this.sortColumn !== column.key) return '';
    return this.sortDirection === 'asc' ? 'sort-asc' : 'sort-desc';
  }

  getPageNumbers(): (number | string)[] {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    
    if (this.totalPages <= maxVisible) {
      for (let i = 1; i <= this.totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (this.currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(this.totalPages);
      } else if (this.currentPage >= this.totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = this.totalPages - 3; i <= this.totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = this.currentPage - 1; i <= this.currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(this.totalPages);
      }
    }
    
    return pages;
  }

  trackByRow(index: number, row: TableRow): any {
    return row['id'] || index;
  }

  getCellClass(value: any): string {
    if (typeof value === 'string') {
      if (value.toLowerCase() === 'active') return 'text-success';
      if (value.toLowerCase() === 'inactive') return 'text-danger';
      if (value.toLowerCase() === 'admin') return 'text-primary fw-bold';
      if (value.toLowerCase() === 'manager') return 'text-warning fw-bold';
    }
    return '';
  }

  formatCellValue(value: any): string {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'string' && value.includes('@')) {
      // Email formatting
      return value;
    }
    return String(value);
  }

  isPageNumber(page: number | string): page is number {
    return typeof page === 'number';
  }

  goToPageSafe(page: number | string): void {
    if (this.isPageNumber(page)) {
      this.goToPage(page);
    }
  }

  // Column Management Methods
  detectColumnType(key: string, value: any): TableColumn['type'] {
    if (key.toLowerCase().includes('email')) return 'email';
    if (key.toLowerCase().includes('status')) return 'status';
    if (key.toLowerCase().includes('date') || key.toLowerCase().includes('created') || key.toLowerCase().includes('updated')) return 'date';
    if (key.toLowerCase().includes('price') || key.toLowerCase().includes('cost') || key.toLowerCase().includes('amount') || key.toLowerCase().includes('salary')) return 'currency';
    if (key.toLowerCase().includes('age') || key.toLowerCase().includes('count') || key.toLowerCase().includes('total') || key.toLowerCase().includes('number')) return 'number';
    if (typeof value === 'number') return 'number';
    return 'text';
  }

  getColumnAlignment(key: string, value: any): TableColumn['align'] {
    if (this.detectColumnType(key, value) === 'number' || this.detectColumnType(key, value) === 'currency') {
      return 'right';
    }
    if (this.detectColumnType(key, value) === 'status') {
      return 'center';
    }
    return 'left';
  }

  getColumnFormat(key: string, value: any): string {
    const type = this.detectColumnType(key, value);
    switch (type) {
      case 'currency': return 'currency';
      case 'date': return 'shortDate';
      case 'number': return 'number';
      default: return 'text';
    }
  }

  getDefaultColumnWidth(type: string): string {
    switch (type) {
      case 'email': return '200px';
      case 'status': return '120px';
      case 'date': return '140px';
      case 'currency': return '120px';
      case 'number': return '100px';
      default: return 'auto';
    }
  }

  getVisibleColumns(): TableColumn[] {
    let visibleColumns = this.columns;
    
    // Check if we have column visibility settings from properties
    if (this.widget && this.widget['columnVisibility']) {
      visibleColumns = this.columns.filter(col => this.widget['columnVisibility'][col.key] !== false);
    } else {
      visibleColumns = this.columns.filter(col => col.visible);
    }
    
    // Check if we have column order settings from properties
    if (this.widget && this.widget['columnOrder']) {
      // Sort by the custom order
      visibleColumns.sort((a, b) => {
        const orderA = this.widget['columnOrder'].indexOf(a.key);
        const orderB = this.widget['columnOrder'].indexOf(b.key);
        if (orderA === -1 && orderB === -1) return 0;
        if (orderA === -1) return 1;
        if (orderB === -1) return 0;
        return orderA - orderB;
      });
    } else {
      // Sort by default order
      visibleColumns.sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    
    return visibleColumns;
  }

  // Method to force refresh when widget properties change
  refreshTable() {
    this.updateProperties();
    // Don't call processData() here - it should only be called when data binding changes
    this.updatePagination();
  }

  toggleColumnVisibility(column: TableColumn): void {
    column.visible = !column.visible;
    this.updatePagination();
  }

  moveColumn(column: TableColumn, direction: 'up' | 'down'): void {
    const currentOrder = column.order || 0;
    const targetOrder = direction === 'up' ? currentOrder - 1 : currentOrder + 1;
    
    if (targetOrder >= 0 && targetOrder < this.columns.length) {
      const targetColumn = this.columns.find(col => col.order === targetOrder);
      if (targetColumn) {
        column.order = targetOrder;
        targetColumn.order = currentOrder;
        this.columns.sort((a, b) => (a.order || 0) - (b.order || 0));
      }
    }
  }

  setColumnWidth(column: TableColumn, event:any): void {
    const width = event.target.value;
    column.width = width;
  }

  toggleColumnSettings(): void {
    if (this.showColumnSettings) {
      this.closeModal();
    } else {
      this.openModal();
    }
  }

  private openModal(): void {
    this.showColumnSettings = true;
    // Copy columns for modal editing
    this.modalColumns = this.columns.map(col => ({ ...col }));
  }

  closeModal(): void {
    this.showColumnSettings = false;
  }

  // Angular CDK Modal Methods
  onModalColumnDrop(event: CdkDragDrop<TableColumn[]>): void {
    moveItemInArray(this.modalColumns, event.previousIndex, event.currentIndex);
    
    // Update order property
    this.modalColumns.forEach((col, index) => {
      col.order = index;
    });
  }

  trackByModalColumn(index: number, column: TableColumn): string {
    return column.key;
  }

  getVisibleModalColumns(): TableColumn[] {
    return this.modalColumns.filter(col => col.visible);
  }

  onModalColumnVisibilityChange(): void {
    // This method is called when checkbox changes
    // The ngModel automatically updates column.visible
  }

  toggleModalColumnVisibility(column: TableColumn): void {
    column.visible = !column.visible;
  }

  resetModalColumnSettings(): void {
    this.modalColumns.forEach((col, index) => {
      col.visible = true;
      col.order = index;
      col.width = this.getDefaultColumnWidth(col.type || 'text');
    });
  }

  applyModalColumnChanges(): void {
    // Apply changes from modal back to actual columns
    this.columns = this.modalColumns.map(col => ({ ...col }));
    this.updatePagination();
    this.closeModal();
  }



  resetColumnSettings(): void {
    this.columns.forEach((col, index) => {
      col.visible = true;
      col.order = index;
      col.width = this.getDefaultColumnWidth(col.type || 'text');
    });
    this.updatePagination();
  }

  getColumnWidthStyle(column: TableColumn): string {
    if (column.width && column.width !== 'auto') {
      return `width: ${column.width}; min-width: ${column.width};`;
    }
    return '';
  }

  getColumnCellStyle(column: TableColumn): any {
    const styles: any = {};
    
    // Apply width if specified
    if (column.width && column.width !== 'auto') {
      styles.width = column.width;
      styles.minWidth = column.width;
    }
    
    // Apply custom colors from widget properties
    if (this.widget && this.widget['columnColors'] && this.widget['columnColors'][column.key]) {
      const columnColors = this.widget['columnColors'][column.key];
      
      if (columnColors.textColor) {
        styles.color = columnColors.textColor;
      }
      
      if (columnColors.backgroundColor) {
        styles.backgroundColor = columnColors.backgroundColor;
      }
    }
    
    return styles;
  }

  ngOnDestroy(): void {
    // Cleanup if needed
  }
}
