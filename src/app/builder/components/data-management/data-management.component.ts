import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiManagementComponent } from '../api-management/api-management.component';
import { DatabaseManagementComponent } from '../database-management/database-management.component';
import { FileUploadManagementComponent } from '../file-upload-management/file-upload-management.component';

/**
 * Data Management Component
 * 
 * This component provides comprehensive data management capabilities for the dashboard builder,
 * including file uploads, database connections, and API endpoint management.
 * It serves as a central hub for managing all data sources that can be used in dashboard widgets.
 * 
 * Features:
 * - File upload and processing (CSV, JSON, Excel)
 * - Database connection management (PostgreSQL, MySQL, MongoDB, SQL Server)
 * - API endpoint configuration and testing
 * - Tabbed interface for easy navigation
 */
@Component({
  selector: 'app-data-management',
  standalone: true,
  imports: [
    CommonModule,
    ApiManagementComponent,
    DatabaseManagementComponent,
    FileUploadManagementComponent
  ],
  templateUrl: './data-management.component.html',
  styleUrls: ['./data-management.component.css']
})
export class DataManagementComponent implements OnInit {
  // ===== TAB MANAGEMENT =====
  
  /** Currently active tab */
  activeTab: string = 'database';

  constructor() {}

  ngOnInit() {
    // Initialize component
  }

  /**
   * Set the active tab
   * @param tab - The tab to activate
   */
  setActiveTab(tab: string) {
    this.activeTab = tab;
  }
}
