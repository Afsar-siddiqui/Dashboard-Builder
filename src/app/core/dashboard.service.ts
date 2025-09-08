/**
 * Dashboard Service
 * 
 * Handles dashboard operations and API communication
 * Replaces localStorage with database storage
 */

import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { ConfigService } from './config.service';

export interface Dashboard {
  id: number;
  name: string;
  description?: string;
  layoutConfig?: any;
  widgetsConfig?: any;
  dataBindings?: any;
  themeConfig?: any;
  isPublic: boolean;
  isTemplate: boolean;
  isActive: boolean;
  organizationId: number;
  createdBy: number;
  updatedBy?: number;
  createdAt: string;
  updatedAt: string;
  createdByUsername?: string;
  createdByFirstName?: string;
  createdByLastName?: string;
}

export interface DashboardVersion {
  id: number;
  dashboardId: number;
  versionNumber: number;
  layoutConfig?: any;
  widgetsConfig?: any;
  dataBindings?: any;
  themeConfig?: any;
  changeDescription?: string;
  createdAt: string;
  createdBy: number;
  createdByUsername?: string;
}

export interface DashboardCreateRequest {
  name: string;
  description?: string;
  layoutConfig?: any;
  widgetsConfig?: any;
  dataBindings?: any;
  themeConfig?: any;
  isPublic?: boolean;
  isTemplate?: boolean;
}

export interface DashboardUpdateRequest {
  name?: string;
  description?: string;
  layoutConfig?: any;
  widgetsConfig?: any;
  dataBindings?: any;
  themeConfig?: any;
  isPublic?: boolean;
  isTemplate?: boolean;
  changeDescription?: string;
}

export interface DashboardShare {
  id: number;
  dashboardId: number;
  sharedWithUserId?: number;
  sharedWithOrganizationId?: number;
  permissionType: 'read' | 'write' | 'admin';
  sharedBy: number;
  sharedAt: string;
  expiresAt?: string;
  isActive: boolean;
  sharedWithUsername?: string;
  sharedWithFirstName?: string;
  sharedWithLastName?: string;
  sharedWithOrganizationName?: string;
  sharedByUsername?: string;
}

export interface ShareDashboardRequest {
  sharedWithUserId?: number;
  sharedWithOrganizationId?: number;
  permissionType: 'read' | 'write' | 'admin';
  expiresAt?: string;
}

export interface UpdateShareRequest {
  permissionType?: 'read' | 'write' | 'admin';
  expiresAt?: string;
  isActive?: boolean;
}

export interface DashboardAccessSummary {
  isPublic: boolean;
  createdBy: number;
  shareCount: number;
  readShares: number;
  writeShares: number;
  adminShares: number;
}

export interface DashboardListResponse {
  success: boolean;
  data: Dashboard[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private readonly API_BASE_URL: string;
  private readonly TOKEN_KEY = 'auth_token';
  
  // Dashboard state management
  private currentDashboardSubject = new BehaviorSubject<Dashboard | null>(null);
  private dashboardsSubject = new BehaviorSubject<Dashboard[]>([]);
  private hasUnsavedChangesSubject = new BehaviorSubject<boolean>(false);

  public currentDashboard$ = this.currentDashboardSubject.asObservable();
  public dashboards$ = this.dashboardsSubject.asObservable();
  public hasUnsavedChanges$ = this.hasUnsavedChangesSubject.asObservable();

  constructor(
    private http: HttpClient,
    private configService: ConfigService
  ) {
    this.API_BASE_URL = `${this.configService.apiUrl}/dashboards`;
  }

  /**
   * Get stored authentication token
   */
  private getStoredToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * Create HTTP headers with authentication
   */
  private getHeaders(): HttpHeaders {
    const token = this.getStoredToken();
    return new HttpHeaders().set('Authorization', `Bearer ${token}`);
  }

  /**
   * Create a new dashboard
   */
  createDashboard(dashboardData: DashboardCreateRequest): Observable<{ success: boolean; data: Dashboard; message: string }> {
    return this.http.post<{ success: boolean; data: Dashboard; message: string }>(
      this.API_BASE_URL,
      dashboardData,
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Add to local dashboards list
          const currentDashboards = this.dashboardsSubject.value;
          this.dashboardsSubject.next([response.data, ...currentDashboards]);
          
          // Set as current dashboard
          this.currentDashboardSubject.next(response.data);
          this.hasUnsavedChangesSubject.next(false);
        }
      }),
      catchError(error => {
        console.error('Error creating dashboard:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get all dashboards with pagination and filtering
   */
  getDashboards(options: {
    page?: number;
    limit?: number;
    search?: string;
    isPublic?: boolean;
    isTemplate?: boolean;
    isActive?: boolean;
    createdBy?: number;
  } = {}): Observable<DashboardListResponse> {
    const params = new URLSearchParams();
    
    if (options.page) params.set('page', options.page.toString());
    if (options.limit) params.set('limit', options.limit.toString());
    if (options.search) params.set('search', options.search);
    if (options.isPublic !== undefined) params.set('isPublic', options.isPublic.toString());
    if (options.isTemplate !== undefined) params.set('isTemplate', options.isTemplate.toString());
    if (options.isActive !== undefined) params.set('isActive', options.isActive.toString());
    if (options.createdBy) params.set('createdBy', options.createdBy.toString());

    const url = `${this.API_BASE_URL}?${params.toString()}`;
    
    return this.http.get<DashboardListResponse>(url, { headers: this.getHeaders() }).pipe(
      tap(response => {
        if (response.success) {
          this.dashboardsSubject.next(response.data);
        }
      }),
      catchError(error => {
        console.error('Error getting dashboards:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get dashboard by ID
   */
  getDashboard(id: number): Observable<{ success: boolean; data: Dashboard }> {
    return this.http.get<{ success: boolean; data: Dashboard }>(
      `${this.API_BASE_URL}/${id}`,
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          this.currentDashboardSubject.next(response.data);
          this.hasUnsavedChangesSubject.next(false);
        }
      }),
      catchError(error => {
        console.error('Error getting dashboard:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Update dashboard
   */
  updateDashboard(id: number, updateData: DashboardUpdateRequest): Observable<{ success: boolean; data: Dashboard; message: string }> {
    return this.http.put<{ success: boolean; data: Dashboard; message: string }>(
      `${this.API_BASE_URL}/${id}`,
      updateData,
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Update current dashboard
          this.currentDashboardSubject.next(response.data);
          this.hasUnsavedChangesSubject.next(false);
          
          // Update in dashboards list
          const currentDashboards = this.dashboardsSubject.value;
          const updatedDashboards = currentDashboards.map(dashboard => 
            dashboard.id === id ? response.data : dashboard
          );
          this.dashboardsSubject.next(updatedDashboards);
        }
      }),
      catchError(error => {
        console.error('Error updating dashboard:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Delete dashboard
   */
  deleteDashboard(id: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.API_BASE_URL}/${id}`,
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Remove from dashboards list
          const currentDashboards = this.dashboardsSubject.value;
          const filteredDashboards = currentDashboards.filter(dashboard => dashboard.id !== id);
          this.dashboardsSubject.next(filteredDashboards);
          
          // Clear current dashboard if it was deleted
          const currentDashboard = this.currentDashboardSubject.value;
          if (currentDashboard && currentDashboard.id === id) {
            this.currentDashboardSubject.next(null);
            this.hasUnsavedChangesSubject.next(false);
          }
        }
      }),
      catchError(error => {
        console.error('Error deleting dashboard:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get dashboard versions
   */
  getDashboardVersions(id: number): Observable<{ success: boolean; data: DashboardVersion[] }> {
    return this.http.get<{ success: boolean; data: DashboardVersion[] }>(
      `${this.API_BASE_URL}/${id}/versions`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error getting dashboard versions:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Restore dashboard from version
   */
  restoreDashboardVersion(id: number, versionNumber: number): Observable<{ success: boolean; data: Dashboard; message: string }> {
    return this.http.post<{ success: boolean; data: Dashboard; message: string }>(
      `${this.API_BASE_URL}/${id}/versions/${versionNumber}/restore`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Update current dashboard
          this.currentDashboardSubject.next(response.data);
          this.hasUnsavedChangesSubject.next(false);
          
          // Update in dashboards list
          const currentDashboards = this.dashboardsSubject.value;
          const updatedDashboards = currentDashboards.map(dashboard => 
            dashboard.id === id ? response.data : dashboard
          );
          this.dashboardsSubject.next(updatedDashboards);
        }
      }),
      catchError(error => {
        console.error('Error restoring dashboard version:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Duplicate dashboard
   */
  duplicateDashboard(id: number): Observable<{ success: boolean; data: Dashboard; message: string }> {
    return this.http.post<{ success: boolean; data: Dashboard; message: string }>(
      `${this.API_BASE_URL}/${id}/duplicate`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Add to dashboards list
          const currentDashboards = this.dashboardsSubject.value;
          this.dashboardsSubject.next([response.data, ...currentDashboards]);
        }
      }),
      catchError(error => {
        console.error('Error duplicating dashboard:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Set current dashboard
   */
  setCurrentDashboard(dashboard: Dashboard | null): void {
    this.currentDashboardSubject.next(dashboard);
    this.hasUnsavedChangesSubject.next(false);
  }

  /**
   * Set unsaved changes flag
   */
  setHasUnsavedChanges(hasChanges: boolean): void {
    this.hasUnsavedChangesSubject.next(hasChanges);
  }

  /**
   * Get current dashboard synchronously
   */
  getCurrentDashboard(): Dashboard | null {
    return this.currentDashboardSubject.value;
  }

  /**
   * Get dashboards synchronously
   */
  getDashboardsSync(): Dashboard[] {
    return this.dashboardsSubject.value;
  }

  /**
   * Get has unsaved changes synchronously
   */
  getHasUnsavedChanges(): boolean {
    return this.hasUnsavedChangesSubject.value;
  }

  /**
   * Clear all dashboard data
   */
  clearDashboardData(): void {
    this.currentDashboardSubject.next(null);
    this.dashboardsSubject.next([]);
    this.hasUnsavedChangesSubject.next(false);
  }

  /**
   * Share dashboard with user or organization
   */
  shareDashboard(id: number, shareData: ShareDashboardRequest): Observable<{ success: boolean; data: DashboardShare; message: string }> {
    return this.http.post<{ success: boolean; data: DashboardShare; message: string }>(
      `${this.API_BASE_URL}/${id}/share`,
      shareData,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error sharing dashboard:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get dashboard shares
   */
  getDashboardShares(id: number): Observable<{ success: boolean; data: DashboardShare[] }> {
    return this.http.get<{ success: boolean; data: DashboardShare[] }>(
      `${this.API_BASE_URL}/${id}/shares`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error getting dashboard shares:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get shared dashboards for current user
   */
  getSharedDashboards(): Observable<{ success: boolean; data: DashboardShare[] }> {
    return this.http.get<{ success: boolean; data: DashboardShare[] }>(
      `${this.API_BASE_URL}/shared`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error getting shared dashboards:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Update share permissions
   */
  updateShare(shareId: number, updateData: UpdateShareRequest): Observable<{ success: boolean; data: DashboardShare; message: string }> {
    return this.http.put<{ success: boolean; data: DashboardShare; message: string }>(
      `${this.API_BASE_URL}/shares/${shareId}`,
      updateData,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error updating share:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Remove share
   */
  removeShare(shareId: number): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(
      `${this.API_BASE_URL}/shares/${shareId}`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error removing share:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get dashboard access summary
   */
  getDashboardAccessSummary(id: number): Observable<{ success: boolean; data: DashboardAccessSummary }> {
    return this.http.get<{ success: boolean; data: DashboardAccessSummary }>(
      `${this.API_BASE_URL}/${id}/access-summary`,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(error => {
        console.error('Error getting dashboard access summary:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Migrate data from localStorage to database
   * This method helps transition from localStorage to database storage
   */
  async migrateFromLocalStorage(): Promise<void> {
    try {
      const savedDashboards = this.getSavedDashboardsFromLocalStorage();
      
      if (Object.keys(savedDashboards).length === 0) {
        console.log('No localStorage dashboards to migrate');
        return;
      }

      console.log(`Found ${Object.keys(savedDashboards).length} dashboards in localStorage, migrating...`);

      for (const [id, dashboardData] of Object.entries(savedDashboards)) {
        try {
          const createRequest: DashboardCreateRequest = {
            name: dashboardData.name,
            description: `Migrated from localStorage - ${dashboardData.name}`,
            layoutConfig: dashboardData.items || null,
            widgetsConfig: null, // Will be populated from layoutConfig
            dataBindings: dashboardData.dataSources || null,
            themeConfig: null,
            isPublic: false,
            isTemplate: false
          };

          await this.createDashboard(createRequest).toPromise();
          console.log(`Migrated dashboard: ${dashboardData.name}`);
        } catch (error) {
          console.error(`Failed to migrate dashboard ${dashboardData.name}:`, error);
        }
      }

      // Clear localStorage after successful migration
      localStorage.removeItem('savedDashboards');
      console.log('Migration completed, localStorage cleared');
    } catch (error) {
      console.error('Error during migration:', error);
    }
  }

  /**
   * Get saved dashboards from localStorage (for migration)
   */
  private getSavedDashboardsFromLocalStorage(): { [key: string]: any } {
    const saved = localStorage.getItem('savedDashboards');
    return saved ? JSON.parse(saved) : {};
  }
}
