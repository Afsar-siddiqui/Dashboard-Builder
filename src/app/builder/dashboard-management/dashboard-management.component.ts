/**
 * Dashboard Management Component
 * 
 * Main component for managing user dashboards
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';

import { DashboardService } from '../../core/dashboard.service';
import { AuthService } from '../../core/auth.service';
import { PermissionService } from '../../core/permission.service';
import { UserService, User } from '../../core/user.service';

import { 
  DashboardListItem, 
  DashboardCard, 
  DashboardFilters, 
  ViewMode,
  DashboardAction,
  BulkAction 
} from './models/dashboard-management.interface';

@Component({
  selector: 'app-dashboard-management',
  templateUrl: './dashboard-management.component.html',
  styleUrls: ['./dashboard-management.component.css']
})
export class DashboardManagementComponent implements OnInit, OnDestroy {

  // Data properties
  dashboards: DashboardCard[] = [];
  filteredDashboards: DashboardCard[] = [];
  loading = false;
  error: string | null = null;
  dashboardSharingInfo: { [dashboardId: number]: any } = {};

  // UI state
  currentViewMode: ViewMode = { type: 'grid', icon: 'fas fa-th', label: 'Grid View' };
  selectedDashboards: Set<number> = new Set();
  selectedShares: Set<number> = new Set();
  showFilters = false;
  openDropdownId: number | null = null;
  
  // Share dialog state
  showShareDialog = false;
  selectedDashboardForShare: any = null;
  
  // Sharing details dialog state
  showSharingDetailsDialog = false;
  
  // Export dialog state
  showExportDialog = false;
  selectedDashboardForExport: any = null;

  // User Selection for Private Sharing
  availableUsers: User[] = [];
  selectedUsers: User[] = [];
  userSearchTerm = '';
  showUserDropdown = false;
  loadingUsers = false;

  // Form data
  shareData = {
    type: 'public',
    users: '',
    message: '',
    allowEdit: false
  };

  exportData = {
    format: 'pdf',
    quality: 'high',
    includeData: false,
    includeFilters: true,
    includeTitle: true
  };

  // View modes
  viewModes: ViewMode[] = [
    { type: 'grid', icon: 'fas fa-th', label: 'Grid View' },
    { type: 'list', icon: 'fas fa-list', label: 'List View' }
  ];

  // Filters
  filtersForm: FormGroup;
  searchQuery = '';

  // Pagination
  currentPage = 1;
  itemsPerPage = 12;
  totalItems = 0;
  totalPages = 0;

  // Permissions
  //canCreateDashboard$ = this.permissionService.canCreateDashboard();
  
  /** Observable for dashboard editing permission */
  //canEditDashboard$ = this.permissionService.canEditDashboard();
  
  /** Observable for dashboard deletion permission */
  //canDeleteDashboard$ = this.permissionService.canDeleteDashboard();
  
  /** Observable for dashboard sharing permission */
  //canShareDashboard$ = this.permissionService.canShareDashboard();
  canCreateDashboard = false;
  canManageDashboards = false;
  canShareDashboards = false;

  // Destroy subject
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private dashboardService: DashboardService,
    private authService: AuthService,
    private permissionService: PermissionService,
    private userService: UserService
  ) {
    this.filtersForm = this.createFiltersForm();
  }

  ngOnInit(): void {
    this.checkPermissions();
    this.setupSearchSubscription();
    this.loadDashboards();
    this.setupClickOutsideListener();
    this.setupKeyboardListener();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Create filters form
   */
  private createFiltersForm(): FormGroup {
    return this.fb.group({
      search: [''],
      status: ['all'],
      visibility: ['all'],
      tags: [[]],
      dateRange: this.fb.group({
        start: [null],
        end: [null]
      }),
      sortBy: ['updatedAt'],
      sortOrder: ['desc']
    });
  }

  /**
   * Check user permissions
   */
  private checkPermissions(): void {
    this.permissionService.hasPermission('dashboard.create').subscribe(canCreate => {
      this.canCreateDashboard = canCreate;
    });

    this.permissionService.hasPermission('dashboard.update').subscribe(canManage => {
      this.canManageDashboards = canManage;
    });

    this.permissionService.hasPermission('dashboard.share').subscribe(canShare => {
      this.canShareDashboards = canShare;
    });
  }

  /**
   * Setup search subscription with debounce
   */
  private setupSearchSubscription(): void {
    this.filtersForm.get('search')?.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(searchTerm => {
        this.searchQuery = searchTerm;
        this.applyFilters();
      });
  }

  /**
   * Load dashboards from API
   */
  loadDashboards(): void {
    this.loading = true;
    this.error = null;

    const filters = this.filtersForm.value;
    const params = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      search: filters.search,
      status: filters.status !== 'all' ? filters.status : undefined,
      visibility: filters.visibility !== 'all' ? filters.visibility : undefined,
      tags: filters.tags?.length ? filters.tags.join(',') : undefined,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder
    };

    this.dashboardService.getDashboards(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.dashboards = response.data.map((dashboard:any) => ({
              ...dashboard,
              widgetCount: this.getWidgetCount(dashboard),
              lastAccessedAt: dashboard.updatedAt // TODO: Get from analytics
            }));
            this.totalItems = response.pagination.total;
            this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
            this.applyFilters();
            
            // Fetch sharing information for each dashboard
            this.loadSharingInfoForDashboards();
          } else {
            this.error = 'Failed to load dashboards';
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading dashboards:', error);
          this.error = 'Failed to load dashboards';
          this.loading = false;
        }
      });
  }

  /**
   * Apply filters to dashboards
   */
  private applyFilters(): void {
    let filtered = [...this.dashboards];
    const filters = this.filtersForm.value;

    // Apply search filter
    if (this.searchQuery.trim()) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(dashboard => 
        dashboard.name.toLowerCase().includes(query) ||
        dashboard.description?.toLowerCase().includes(query) ||
        dashboard.tags?.some(tag => tag.toLowerCase().includes(query))
      );
    }

    // Apply status filter
    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter(dashboard => {
        const status = this.getDashboardStatus(dashboard);
        return status === filters.status;
      });
    }

    // Apply visibility filter
    if (filters.visibility && filters.visibility !== 'all') {
      filtered = filtered.filter(dashboard => {
        const visibility = this.getDashboardVisibility(dashboard);
        return visibility === filters.visibility;
      });
    }

    this.filteredDashboards = filtered;
  }

  /**
   * Get widget count from dashboard config
   */
  private getWidgetCount(dashboard: any): number {
    try {
      const widgets = dashboard.widgetsConfig || {};
      return Object.keys(widgets).length;
    } catch {
      return 0;
    }
  }

  /**
   * Load sharing information for all dashboards
   */
  private loadSharingInfoForDashboards(): void {
    this.dashboards.forEach(dashboard => {
      if(!dashboard?.isPublic){
        this.dashboardService.getDashboardSharingStatus(dashboard.id)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.dashboardSharingInfo[dashboard.id] = response.data;
            }
          },
          error: (error) => {
            console.error(`Error loading sharing info for dashboard ${dashboard.id}:`, error);
          }
        }); 
      }
    });
  }

  /**
   * Toggle view mode
   */
  toggleViewMode(mode: ViewMode): void {
    this.currentViewMode = mode;
  }

  /**
   * Toggle filters panel
   */
  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  /**
   * Clear all filters
   */
  clearFilters(): void {
    this.filtersForm.reset({
      search: '',
      status: 'all',
      visibility: 'all',
      tags: [],
      dateRange: { start: null, end: null },
      sortBy: 'updatedAt',
      sortOrder: 'desc'
    });
    this.searchQuery = '';
    this.applyFilters();
  }

  /**
   * Apply filters and reload data
   */
  applyFiltersAndReload(): void {
    this.currentPage = 1;
    this.loadDashboards();
  }

  /**
   * Toggle dropdown menu
   */
  toggleDropdown(dashboardId: number, event: Event): void {
    event.stopPropagation();
    this.openDropdownId = this.openDropdownId === dashboardId ? null : dashboardId;
  }

  /**
   * Close dropdown when clicking outside
   */
  closeDropdown(): void {
    this.openDropdownId = null;
  }

  /**
   * Setup click outside listener to close dropdowns
   */
  private setupClickOutsideListener(): void {
    document.addEventListener('click', (event) => {
      if (this.openDropdownId !== null) {
        this.closeDropdown();
      }
    });
  }

  /**
   * Setup keyboard listener for modal closing
   */
  private setupKeyboardListener(): void {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (this.showShareDialog) {
          this.closeShareDialog();
        } else if (this.showSharingDetailsDialog) {
          this.closeSharingDetailsDialog();
        } else if (this.showExportDialog) {
          this.closeExportDialog();
        }
      }
    });
  }

  /**
   * Handle dashboard action
   */
  onDashboardAction(action: DashboardAction): void {
    this.closeDropdown(); // Close dropdown after action
    switch (action.type) {
      case 'view':
        this.viewDashboard(action.dashboard);
        break;
      case 'edit':
        this.editDashboard(action.dashboard);
        break;
      case 'duplicate':
        this.duplicateDashboard(action.dashboard);
        break;
      case 'share':
        this.shareDashboard(action.dashboard);
        break;
      case 'sharing-details':
        this.viewSharingDetails(action.dashboard);
        break;
      case 'export':
        this.exportDashboard(action.dashboard);
        break;
      case 'delete':
        this.deleteDashboard(action.dashboard);
        break;
      case 'rename':
        this.renameDashboard(action.dashboard);
        break;
      case 'archive':
        this.archiveDashboard(action.dashboard);
        break;
      case 'restore':
        this.restoreDashboard(action.dashboard);
        break;
    }
  }

  /**
   * View dashboard
   */
  private viewDashboard(dashboard: DashboardListItem): void {
    this.router.navigate(['/viewer', dashboard.id]);
  }

  /**
   * Edit dashboard
   */
  private editDashboard(dashboard: DashboardListItem): void {
    this.router.navigate(['/builder'], { queryParams: { dashboardId: dashboard.id } });
  }

  /**
   * Duplicate dashboard
   */
  private duplicateDashboard(dashboard: DashboardListItem): void {
    this.loading = true;
    this.dashboardService.duplicateDashboard(dashboard.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            alert('Dashboard duplicated successfully');
            this.loadDashboards();
          } else {
            alert(response.message || 'Failed to duplicate dashboard');
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error duplicating dashboard:', error);
          alert('Failed to duplicate dashboard');
          this.loading = false;
        }
      });
  }

  /**
   * Share dashboard
   */
  shareDashboard(dashboard: DashboardListItem): void {
    this.selectedDashboardForShare = dashboard;
    this.showShareDialog = true;
  }

  /**
   * View sharing details
   */
  private viewSharingDetails(dashboard: DashboardListItem): void {
    this.selectedDashboardForShare = dashboard;
    this.showSharingDetailsDialog = true;
  }

  /**
   * Export dashboard
   */
  private exportDashboard(dashboard: DashboardListItem): void {
    this.selectedDashboardForExport = dashboard;
    this.showExportDialog = true;
  }

  /**
   * Close share dialog
   */
  closeShareDialog(): void {
    this.showShareDialog = false;
    this.selectedDashboardForShare = null;
    this.selectedUsers = [];
    this.userSearchTerm = '';
    this.showUserDropdown = false;
  }

  /**
   * Close sharing details dialog
   */
  closeSharingDetailsDialog(): void {
    this.showSharingDetailsDialog = false;
    this.selectedDashboardForShare = null;
  }

  /**
   * Close export dialog
   */
  closeExportDialog(): void {
    this.showExportDialog = false;
    this.selectedDashboardForExport = null;
  }

  /**
   * Handle share action
   */
  onShareAction(shareData: any): void {
    console.log('Sharing dashboard:', this.selectedDashboardForShare, 'with data:', shareData);
    
    if (!this.selectedDashboardForShare) {
      alert('No dashboard selected for sharing');
      return;
    }

    this.loading = true;

    // Prepare update data based on share type
    const updateData: any = {
      updatedBy: this.authService.getCurrentUser()?.id
    };

    // Set visibility based on share type
    switch (shareData.type) {
      case 'public':
        updateData.isPublic = true;
        updateData.isPrivate = false;
        break;
      case 'private':
        updateData.isPublic = false;
        updateData.isPrivate = true;
        break;
      case 'organization':
        updateData.isPublic = false;
        updateData.isPrivate = false;
        break;
    }

    // Add share message if provided
    if (shareData.message) {
      updateData.shareMessage = shareData.message;
    }

    // Add edit permissions
    updateData.allowEdit = shareData.allowEdit || false;

    // Handle different sharing types
    if (shareData.type === 'private' && this.selectedUsers.length > 0) {
      // Private sharing with specific users
      this.shareWithUsers(this.selectedUsers, shareData);
    } else {
      // Public or organization sharing - just update dashboard properties
      this.updateDashboardSharing(updateData, shareData);
    }
  }

  /**
   * Handle private sharing with specific users
   */
  private handlePrivateSharing(shareData: any, updateData: any): void {
    const userEmails = shareData.users.split(',').map((email: string) => email.trim()).filter((email: string) => email);
    
    if (userEmails.length === 0) {
      alert('Please enter at least one valid email address');
      this.loading = false;
      return;
    }

    // First update the dashboard properties
    this.dashboardService.updateDashboard(this.selectedDashboardForShare.id, updateData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            // Update local dashboard data
            const dashboardIndex = this.dashboards.findIndex(d => d.id === this.selectedDashboardForShare.id);
            if (dashboardIndex !== -1) {
              this.dashboards[dashboardIndex] = { ...this.dashboards[dashboardIndex], ...updateData };
            }
            
            // Now share with specific users
            this.shareWithUsers(userEmails, shareData);
          } else {
            this.loading = false;
            alert(response.message || 'Failed to update dashboard');
            this.closeShareDialog();
          }
        },
        error: (error) => {
          this.loading = false;
          console.error('Error updating dashboard:', error);
          alert('Failed to update dashboard. Please try again.');
          this.closeShareDialog();
        }
      });
  }

  /**
   * Search users for private sharing
   */
  searchUsers(): void {
    if (this.userSearchTerm.length < 2) {
      this.availableUsers = [];
      this.showUserDropdown = false;
      return;
    }

    this.loadingUsers = true;
    this.userService.searchUsers(this.userSearchTerm).subscribe({
      next: (users) => {
        this.availableUsers = users.filter(user => 
          user.isActive && 
          !this.selectedUsers.some(selected => selected.id === user.id)
        );
        this.showUserDropdown = true;
        this.loadingUsers = false;
      },
      error: (error) => {
        console.error('Error searching users:', error);
        this.loadingUsers = false;
      }
    });
  }

  /**
   * Select a user for private sharing
   */
  selectUser(user: User): void {
    if (!this.selectedUsers.some(selected => selected.id === user.id)) {
      this.selectedUsers.push(user);
    }
    this.userSearchTerm = '';
    this.showUserDropdown = false;
    this.availableUsers = [];
  }

  /**
   * Remove a selected user
   */
  removeSelectedUser(userId: number): void {
    this.selectedUsers = this.selectedUsers.filter(user => user.id !== userId);
  }

  /**
   * Toggle user dropdown
   */
  toggleUserDropdown(): void {
    this.showUserDropdown = !this.showUserDropdown;
    if (this.showUserDropdown && this.availableUsers.length === 0 && this.userSearchTerm.length >= 2) {
      this.searchUsers();
    }
  }

  /**
   * Share dashboard with specific users
   */
  private shareWithUsers(selectedUsers: User[], shareData: any): void {
    if (!this.selectedDashboardForShare) {
      this.loading = false;
      return;
    }

    // Prepare update data for private sharing with specific users
    const updateData: any = {
      updatedBy: this.authService.getCurrentUser()?.id,
      isPublic: false,
      isPrivate: true,
      shareMessage: shareData.message || '',
      allowEdit: shareData.allowEdit || false,
      selectedUsers: selectedUsers // Send selected users to backend
    };

    this.dashboardService.updateDashboard(this.selectedDashboardForShare.id, updateData).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          // Update local dashboard data
          const dashboardIndex = this.dashboards.findIndex(d => d.id === this.selectedDashboardForShare.id);
          if (dashboardIndex !== -1) {
            this.dashboards[dashboardIndex] = { ...this.dashboards[dashboardIndex], ...updateData };
          }
          
          alert(`Dashboard shared with ${selectedUsers.length} user(s) successfully!`);
          this.closeShareDialog();
        } else {
          alert('Failed to share dashboard. Please try again.');
        }
      },
      error: (error) => {
        console.error('Error sharing dashboard with users:', error);
        this.loading = false;
        alert('Error sharing dashboard. Please try again.');
      }
    });
  }

  /**
   * Update dashboard sharing properties
   */
  private updateDashboardSharing(updateData: any, shareData: any): void {
    this.dashboardService.updateDashboard(this.selectedDashboardForShare.id, updateData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.loading = false;
          if (response.success) {
            // Update the local dashboard data
            const dashboardIndex = this.dashboards.findIndex(d => d.id === this.selectedDashboardForShare.id);
            if (dashboardIndex !== -1) {
              this.dashboards[dashboardIndex] = { ...this.dashboards[dashboardIndex], ...updateData };
            }
            
            // Show success message
            const shareTypeText = shareData.type === 'public' ? 'public' : 
                                 shareData.type === 'private' ? 'private' : 'organization-wide';
            alert(`Dashboard shared successfully as ${shareTypeText}!`);
            
            // If public, show the share link
            if (shareData.type === 'public') {
              const shareLink = this.getShareLink(this.selectedDashboardForShare.id);
              alert(`Share link: ${shareLink}`);
            }
          } else {
            alert(response.message || 'Failed to share dashboard');
          }
          this.closeShareDialog();
        },
        error: (error) => {
          this.loading = false;
          console.error('Error sharing dashboard:', error);
          alert('Failed to share dashboard. Please try again.');
          this.closeShareDialog();
        }
      });
  }

  /**
   * Handle export action
   */
  onExportAction(exportData: any): void {
    console.log('Exporting dashboard:', this.selectedDashboardForExport, 'with data:', exportData);
    
    if (!this.selectedDashboardForExport) {
      alert('No dashboard selected for export');
      return;
    }

    this.loading = true;

    // For now, we'll implement a simple export that downloads the dashboard data as JSON
    // In a real implementation, this would call a backend API to generate the export file
    try {
      const exportPayload = {
        dashboard: this.selectedDashboardForExport,
        exportSettings: exportData,
        exportedAt: new Date().toISOString(),
        exportedBy: this.authService.getCurrentUser()?.id
      };

      // Create and download the file
      const dataStr = JSON.stringify(exportPayload, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `${this.selectedDashboardForExport.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_export.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      alert('Dashboard exported successfully!');
    } catch (error) {
      console.error('Error exporting dashboard:', error);
      alert('Failed to export dashboard. Please try again.');
    } finally {
      this.loading = false;
      this.closeExportDialog();
    }
  }

  /**
   * Archive dashboard
   */
  private archiveDashboard(dashboard: DashboardListItem): void {
    if (confirm(`Are you sure you want to archive "${dashboard.name}"?`)) {
      this.loading = true;
      this.dashboardService.updateDashboard(dashboard.id, { status: 'archived' })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              alert('Dashboard archived successfully');
              this.loadDashboards();
            } else {
              alert(response.message || 'Failed to archive dashboard');
            }
            this.loading = false;
          },
          error: (error) => {
            console.error('Error archiving dashboard:', error);
            alert('Failed to archive dashboard. Please try again.');
            this.loading = false;
          }
        });
    }
  }

  /**
   * Restore dashboard
   */
  private restoreDashboard(dashboard: DashboardListItem): void {
    this.loading = true;
    this.dashboardService.updateDashboard(dashboard.id, { status: 'published' })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            alert('Dashboard restored successfully');
            this.loadDashboards();
          } else {
            alert(response.message || 'Failed to restore dashboard');
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error restoring dashboard:', error);
          alert('Failed to restore dashboard. Please try again.');
          this.loading = false;
        }
      });
  }

  /**
   * Get share link for dashboard
   */
  getShareLink(dashboardId: number): string {
    const baseUrl = window.location.origin;
    return `${baseUrl}/viewer/${dashboardId}`;
  }

  /**
   * Copy share link to clipboard
   */
  copyShareLink(): void {
    const shareLink = this.getShareLink(this.selectedDashboardForShare.id);
    navigator.clipboard.writeText(shareLink).then(() => {
      alert('Share link copied to clipboard!');
    }).catch(() => {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = shareLink;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      alert('Share link copied to clipboard!');
    });
  }

  /**
   * Delete dashboard
   */
  private deleteDashboard(dashboard: DashboardListItem): void {
    if (confirm(`Are you sure you want to delete "${dashboard.name}"? This action cannot be undone.`)) {
      this.loading = true;
      this.dashboardService.deleteDashboard(dashboard.id)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              alert('Dashboard deleted successfully');
              this.loadDashboards();
            } else {
              alert(response.message || 'Failed to delete dashboard');
            }
            this.loading = false;
          },
          error: (error) => {
            console.error('Error deleting dashboard:', error);
            alert('Failed to delete dashboard');
            this.loading = false;
          }
        });
    }
  }

  /**
   * Rename dashboard
   */
  private renameDashboard(dashboard: DashboardListItem): void {
    const newName = prompt('Enter new name:', dashboard.name);
    if (newName && newName.trim() && newName !== dashboard.name) {
      this.loading = true;
      this.dashboardService.updateDashboard(dashboard.id, { name: newName.trim() })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              alert('Dashboard renamed successfully');
              this.loadDashboards();
            } else {
              alert(response.message || 'Failed to rename dashboard');
            }
            this.loading = false;
          },
          error: (error) => {
            console.error('Error renaming dashboard:', error);
            alert('Failed to rename dashboard');
            this.loading = false;
          }
        });
    }
  }


  /**
   * Create new dashboard
   */
  createNewDashboard(): void {
    this.router.navigate(['/builder']);
  }

  /**
   * Toggle dashboard selection
   */
  toggleDashboardSelection(dashboardId: number): void {
    if (this.selectedDashboards.has(dashboardId)) {
      this.selectedDashboards.delete(dashboardId);
    } else {
      this.selectedDashboards.add(dashboardId);
    }
  }

  /**
   * Select all dashboards
   */
  selectAllDashboards(): void {
    this.selectedDashboards.clear();
    this.filteredDashboards.forEach(dashboard => {
      this.selectedDashboards.add(dashboard.id);
    });
  }

  /**
   * Clear selection
   */
  clearSelection(): void {
    this.selectedDashboards.clear();
  }

  /**
   * Handle bulk action
   */
  onBulkAction(action: BulkAction): void {
    if (this.selectedDashboards.size === 0) {
      alert('Please select dashboards first');
      return;
    }

    const selectedIds = Array.from(this.selectedDashboards);
    const actionText = action.type === 'delete' ? 'delete' : 
                      action.type === 'archive' ? 'archive' : 
                      action.type === 'restore' ? 'restore' : 'update';

    if (confirm(`Are you sure you want to ${actionText} ${selectedIds.length} dashboard(s)?`)) {
      this.loading = true;
      
      // Process each dashboard
      const promises = selectedIds.map(id => {
        const dashboard = this.dashboards.find(d => d.id === id);
        if (!dashboard) return Promise.resolve();

        switch (action.type) {
          case 'delete':
            return this.dashboardService.deleteDashboard(id).toPromise();
          case 'archive':
            return this.dashboardService.updateDashboard(id, { isActive: false }).toPromise();
          case 'restore':
            return this.dashboardService.updateDashboard(id, { status: 'published' }).toPromise();
          case 'makePublic':
            return this.dashboardService.updateDashboard(id, { isPublic: true, isPrivate: false }).toPromise();
          case 'makePrivate':
            return this.dashboardService.updateDashboard(id, { isPublic: false, isPrivate: true }).toPromise();
          default:
            return Promise.resolve();
        }
      });

      Promise.all(promises)
        .then(() => {
          this.loading = false;
          this.selectedDashboards.clear();
          alert(`Successfully ${actionText}d ${selectedIds.length} dashboard(s)`);
          this.loadDashboards();
        })
        .catch(error => {
          this.loading = false;
          console.error('Error performing bulk action:', error);
          alert(`Failed to ${actionText} some dashboards. Please try again.`);
        });
    }
  }

  /**
   * Navigate to page
   */
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.loadDashboards();
    }
  }

  /**
   * Get dashboard status based on isActive field
   */
  getDashboardStatus(dashboard: any): string {
    if (!dashboard.isActive) {
      return 'archived';
    }
    return 'published';
  }

  /**
   * Get dashboard visibility based on isPublic and isTemplate fields
   */
  getDashboardVisibility(dashboard: any): string {
    if (dashboard.isTemplate) {
      return 'template';
    }
    if (dashboard.isPublic) {
      return 'public';
    }
    return 'private';
  }

  /**
   * Get status icon
   */
  getStatusIcon(status: string): string {
    const icons = {
      published: 'check-circle',
      archived: 'archive',
      draft: 'edit'
    };
    return icons[status as keyof typeof icons] || 'help';
  }

  /**
   * Get visibility icon
   */
  getVisibilityIcon(visibility: string): string {
    const icons = {
      private: 'lock',
      public: 'globe',
      template: 'file-alt',
      shared: 'share'
    };
    return icons[visibility as keyof typeof icons] || 'help';
  }

  /**
   * Get status color
   */
  getStatusColor(status: string): string {
    const colors = {
      published: 'success',
      archived: 'secondary',
      draft: 'warning'
    };
    return colors[status as keyof typeof colors] || 'primary';
  }

  /**
   * Get visibility color
   */
  getVisibilityColor(visibility: string): string {
    const colors = {
      private: 'secondary',
      public: 'primary',
      template: 'info',
      shared: 'warning'
    };
    return colors[visibility as keyof typeof colors] || 'primary';
  }

  /**
   * Get sharing information for dashboard
   */
  getDashboardSharingInfo(dashboard: any): any {
    return this.dashboardSharingInfo[dashboard.id] || null;
  }

  /**
   * Get user count for private dashboard
   */
  getPrivateUserCount(dashboard: any): number {
    const sharingInfo = this.getDashboardSharingInfo(dashboard);
    
    if (!sharingInfo || !sharingInfo.shares) return 0;
    return sharingInfo.shares.length;
  }

  /**
   * Get permission summary for private dashboard
   */
  getPrivatePermissionSummary(dashboard: any): string {
    const sharingInfo = this.getDashboardSharingInfo(dashboard);
    if (!sharingInfo || !sharingInfo.shares) return '';
    
    const activeShares = sharingInfo.shares.filter((share: any) => 
      share.userId && share.isActive
    );
    
    if (activeShares.length === 0) return '';
    
    const readCount = activeShares.filter((share: any) => share.permissionType === 'read').length;
    const writeCount = activeShares.filter((share: any) => share.permissionType === 'write').length;
    const adminCount = activeShares.filter((share: any) => share.permissionType === 'admin').length;
    
    const permissions = [];
    if (readCount > 0) permissions.push(`${readCount} read`);
    if (writeCount > 0) permissions.push(`${writeCount} write`);
    if (adminCount > 0) permissions.push(`${adminCount} admin`);
    
    return permissions.join(', ');
  }

  /* get username with roleDisplayName */
  getUsernameWithRoleDisplayName(dashboard: any): string {
    const sharingInfo = this.getDashboardSharingInfo(dashboard);
    if (!sharingInfo || !sharingInfo.shares) return '';
    
    return sharingInfo.shares.filter((share: any) => share.userId && share.isActive).map((share: any) => `${share.userName} (${share.roleDisplayName})`).join(', ');
  }

  /**
   * Get template usage count
   */
  getTemplateUsageCount(dashboard: any): number {
    // This would need to be implemented based on your template usage tracking
    // For now, return 0 as placeholder
    return 0;
  }

  /**
   * Track by function for ngFor
   */
  trackByDashboardId(index: number, dashboard: DashboardCard): number {
    return dashboard.id;
  }

  /**
   * Track by function for shares ngFor
   */
  trackByShareId(index: number, share: any): number {
    return share.id;
  }

  /**
   * Get page numbers for pagination
   */
  getPageNumbers(): number[] {
    const pages: number[] = [];
    const startPage = Math.max(1, this.currentPage - 2);
    const endPage = Math.min(this.totalPages, this.currentPage + 2);
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  /**
   * Convert Set to Array for template usage
   */
  getSelectedDashboardIds(): number[] {
    return Array.from(this.selectedDashboards);
  }

  /**
   * Toggle share active status
   */
  toggleShareStatus(share: any, dashboard: any): void {
    if (!share || !share.id) {
      console.error('Invalid share data for toggle');
      return;
    }

    const newStatus = !share.isActive;
    console.log(`Toggling share ${share.id} to ${newStatus ? 'active' : 'inactive'}`);

    this.dashboardService.updateShareStatus(share.id, newStatus)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            // Update the share status in local data
            const sharingInfo = this.getDashboardSharingInfo(dashboard);
            if (sharingInfo && sharingInfo.shares) {
              const shareIndex = sharingInfo.shares.findIndex((s: any) => s.id === share.id);
              if (shareIndex !== -1) {
                sharingInfo.shares[shareIndex].isActive = newStatus;
              }
            }

            // Show success message
            this.showSuccessMessage(
              `Share ${newStatus ? 'activated' : 'deactivated'} successfully`
            );
          } else {
            this.showErrorMessage('Failed to update share status');
          }
        },
        error: (error) => {
          console.error('Error toggling share status:', error);
          this.showErrorMessage('Failed to update share status');
        }
      });
  }

  /**
   * Check if user can toggle share status
   */
  canToggleShareStatus(share: any, dashboard: any): boolean {
    if (!share || !dashboard) return false;
    
    // User can toggle if they are:
    // 1. The dashboard owner
    // 2. The person who shared it
    // 3. The person the dashboard is shared with (for their own share)
    const currentUserId = this.authService.getCurrentUser()?.id;
    
    return (
      dashboard.createdBy === currentUserId ||
      share.sharedBy === currentUserId ||
      share.userId === currentUserId
    );
  }

  /**
   * Show success message
   */
  private showSuccessMessage(message: string): void {
    // You can implement a proper toast notification here
    alert(message);
  }

  /**
   * Show error message
   */
  private showErrorMessage(message: string): void {
    // You can implement a proper toast notification here
    alert(message);
  }

  /**
   * Get sharing statistics for dashboard
   */
  getSharingStatistics(dashboard: any): any {
    const sharingInfo = this.getDashboardSharingInfo(dashboard);
    if (!sharingInfo || !sharingInfo.shares) {
      return {
        totalShares: 0,
        activeShares: 0,
        inactiveShares: 0,
        userShares: 0,
        roleShares: 0,
        readShares: 0,
        writeShares: 0,
        adminShares: 0
      };
    }

    const shares = sharingInfo.shares;
    return {
      totalShares: shares.length,
      activeShares: shares.filter((s: any) => s.isActive).length,
      inactiveShares: shares.filter((s: any) => !s.isActive).length,
      userShares: shares.filter((s: any) => s.userId).length,
      roleShares: shares.filter((s: any) => s.roleId).length,
      readShares: shares.filter((s: any) => s.permissionType === 'read').length,
      writeShares: shares.filter((s: any) => s.permissionType === 'write').length,
      adminShares: shares.filter((s: any) => s.permissionType === 'admin').length
    };
  }

  /**
   * Get all shares for dashboard
   */
  getAllShares(dashboard: any): any[] {
    const sharingInfo = this.getDashboardSharingInfo(dashboard);
    return sharingInfo?.shares || [];
  }

  /**
   * Get active shares only
   */
  getActiveShares(dashboard: any): any[] {
    return this.getAllShares(dashboard).filter((share: any) => share.isActive);
  }

  /**
   * Get inactive shares only
   */
  getInactiveShares(dashboard: any): any[] {
    return this.getAllShares(dashboard).filter((share: any) => !share.isActive);
  }

  /**
   * Bulk toggle share status
   */
  bulkToggleShareStatus(shares: any[], isActive: boolean, dashboard: any): void {
    if (shares.length === 0) return;

    const promises = shares.map(share => 
      this.dashboardService.updateShareStatus(share.id, isActive).toPromise()
    );

    Promise.all(promises)
      .then(() => {
        // Update local data
        const sharingInfo = this.getDashboardSharingInfo(dashboard);
        if (sharingInfo && sharingInfo.shares) {
          shares.forEach(share => {
            const shareIndex = sharingInfo.shares.findIndex((s: any) => s.id === share.id);
            if (shareIndex !== -1) {
              sharingInfo.shares[shareIndex].isActive = isActive;
            }
          });
        }

        this.showSuccessMessage(
          `${shares.length} share(s) ${isActive ? 'activated' : 'deactivated'} successfully`
        );
      })
      .catch(error => {
        console.error('Error bulk toggling share status:', error);
        this.showErrorMessage('Failed to update share status');
      });
  }

  /**
   * Select all shares for bulk action
   */
  selectAllShares(dashboard: any): void {
    const shares = this.getAllShares(dashboard);
    this.selectedShares = new Set(shares.map((share: any) => share.id));
  }

  /**
   * Clear share selection
   */
  clearShareSelection(): void {
    this.selectedShares.clear();
  }

  /**
   * Toggle share selection
   */
  toggleShareSelection(shareId: number): void {
    if (this.selectedShares.has(shareId)) {
      this.selectedShares.delete(shareId);
    } else {
      this.selectedShares.add(shareId);
    }
  }

  /**
   * Bulk activate selected shares
   */
  bulkActivateSelected(): void {
    if (!this.selectedDashboardForShare || this.selectedShares.size === 0) return;
    
    const selectedShares = this.getAllShares(this.selectedDashboardForShare)
      .filter(share => this.selectedShares.has(share.id));
    
    this.bulkToggleShareStatus(selectedShares, true, this.selectedDashboardForShare);
  }

  /**
   * Bulk deactivate selected shares
   */
  bulkDeactivateSelected(): void {
    if (!this.selectedDashboardForShare || this.selectedShares.size === 0) return;
    
    const selectedShares = this.getAllShares(this.selectedDashboardForShare)
      .filter(share => this.selectedShares.has(share.id));
    
    this.bulkToggleShareStatus(selectedShares, false, this.selectedDashboardForShare);
  }
}