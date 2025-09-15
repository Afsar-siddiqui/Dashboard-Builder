/**
 * Permission Service
 * 
 * Service for checking user permissions and roles within components
 */

import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { AuthService, User } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class PermissionService {

  constructor(private authService: AuthService) {}

  /**
   * Check if current user has a specific role (secure - from server)
   */
  hasRole(role: string): Observable<boolean> {
    // First try to get from cache
    const cachedRole = this.authService.getCurrentRole();
    if (cachedRole) {
      return of(this.checkRole(cachedRole, role));
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return false;
        return this.checkRole(roleResponse.data.role, role);
      }),
      catchError(() => of(false))
    );
  }

  /**
   * Check if current user has any of the specified roles (secure - from server)
   */
  hasAnyRole(roles: string[]): Observable<boolean> {
    // First try to get from cache
    const cachedRole = this.authService.getCurrentRole();
    if (cachedRole) {
      return of(roles.some(role => this.checkRole(cachedRole, role)));
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return false;
        return roles.some(role => this.checkRole(roleResponse.data.role, role));
      }),
      catchError(() => of(false))
    );
  }

  /**
   * Check if current user has all of the specified roles (secure - from server)
   */
  hasAllRoles(roles: string[]): Observable<boolean> {
    // First try to get from cache
    const cachedRole = this.authService.getCurrentRole();
    if (cachedRole) {
      return of(roles.every(role => this.checkRole(cachedRole, role)));
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return false;
        return roles.every(role => this.checkRole(roleResponse.data.role, role));
      }),
      catchError(() => of(false))
    );
  }

  /**
   * Check if current user has a specific permission (secure - from server)
   */
  hasPermission(permission: string): Observable<boolean> {
    // First try to get from cache
    const cachedPermissions = this.authService.getCurrentPermissions();
    if (cachedPermissions.length > 0) {
      return of(cachedPermissions.includes(permission));
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return false;
        return roleResponse.data.permissions.includes(permission);
      }),
      catchError(() => of(false))
    );
  }

  /**
   * Check if current user has any of the specified permissions (secure - from server)
   */
  hasAnyPermission(permissions: string[]): Observable<boolean> {
    // First try to get from cache
    const cachedPermissions = this.authService.getCurrentPermissions();
    if (cachedPermissions.length > 0) {
      return of(permissions.some(permission => cachedPermissions.includes(permission)));
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return false;
        return permissions.some(permission => roleResponse.data.permissions.includes(permission));
      }),
      catchError(() => of(false))
    );
  }

  /**
   * Check if current user has all of the specified permissions (secure - from server)
   */
  hasAllPermissions(permissions: string[]): Observable<boolean> {
    // First try to get from cache
    const cachedPermissions = this.authService.getCurrentPermissions();
    if (cachedPermissions.length > 0) {
      return of(permissions.every(permission => cachedPermissions.includes(permission)));
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return false;
        return permissions.every(permission => roleResponse.data.permissions.includes(permission));
      }),
      catchError(() => of(false))
    );
  }

  /**
   * Get current user's role (secure - from server)
   */
  getCurrentRole(): Observable<string | null> {
    // First try to get from cache
    const cachedRole = this.authService.getCurrentRole();
    if (cachedRole) {
      return of(cachedRole);
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return null;
        return roleResponse.data.role;
      }),
      catchError(() => of(null))
    );
  }

  /**
   * Get current user's permissions (secure - from server)
   */
  getCurrentPermissions(): Observable<string[]> {
    // First try to get from cache
    const cachedPermissions = this.authService.getCurrentPermissions();
    if (cachedPermissions.length > 0) {
      return of(cachedPermissions);
    }
    
    // If no cache, fetch from server
    return this.authService.getUserRole().pipe(
      map(roleResponse => {
        if (!roleResponse.success) return [];
        return roleResponse.data.permissions;
      }),
      catchError(() => of([]))
    );
  }

  /**
   * Check if user can perform dashboard actions
   */
  canCreateDashboard(): Observable<boolean> {
    return this.hasPermission('dashboard.create');
  }

  canEditDashboard(): Observable<boolean> {
    return this.hasPermission('dashboard.update');
  }

  canDeleteDashboard(): Observable<boolean> {
    return this.hasPermission('dashboard.delete');
  }

  canShareDashboard(): Observable<boolean> {
    return this.hasPermission('dashboard.share');
  }

  canPublishDashboard(): Observable<boolean> {
    return this.hasPermission('dashboard.publish');
  }

  /**
   * Check if user can perform data source actions
   */
  canCreateDataSource(): Observable<boolean> {
    return this.hasPermission('datasource.create');
  }

  canEditDataSource(): Observable<boolean> {
    return this.hasPermission('datasource.update');
  }

  canDeleteDataSource(): Observable<boolean> {
    return this.hasPermission('datasource.delete');
  }

  canTestDataSource(): Observable<boolean> {
    return this.hasPermission('datasource.test');
  }

  /**
   * Check if user can perform user management actions
   */
  canManageUsers(): Observable<boolean> {
    return this.hasAnyPermission(['user.create', 'user.update', 'user.delete', 'user.manage_roles']);
  }

  canCreateUsers(): Observable<boolean> {
    return this.hasPermission('user.create');
  }

  canEditUsers(): Observable<boolean> {
    return this.hasPermission('user.update');
  }

  canDeleteUsers(): Observable<boolean> {
    return this.hasPermission('user.delete');
  }

  canManageUserRoles(): Observable<boolean> {
    return this.hasPermission('user.manage_roles');
  }

  /**
   * Check if user can perform organization actions
   */
  canManageOrganization(): Observable<boolean> {
    return this.hasAnyPermission(['organization.create', 'organization.update', 'organization.delete', 'organization.manage_members']);
  }

  canCreateOrganization(): Observable<boolean> {
    return this.hasPermission('organization.create');
  }

  canEditOrganization(): Observable<boolean> {
    return this.hasPermission('organization.update');
  }

  canDeleteOrganization(): Observable<boolean> {
    return this.hasPermission('organization.delete');
  }

  canManageOrganizationMembers(): Observable<boolean> {
    return this.hasPermission('organization.manage_members');
  }

  /**
   * Check if user can perform system administration
   */
  canAccessSystemAdmin(): Observable<boolean> {
    return this.hasPermission('system.admin');
  }

  canViewAuditLogs(): Observable<boolean> {
    return this.hasPermission('system.audit');
  }

  canManageSystemSettings(): Observable<boolean> {
    return this.hasPermission('system.settings');
  }

  /**
   * Private helper methods
   */
  private checkRole(userRole: string, requiredRole: string): boolean {
    // Role hierarchy: super_admin > admin > power_user > viewer > guest
    const roleHierarchy = {
      'super_admin': 5,
      'admin': 4,
      'power_user': 3,
      'viewer': 2,
      'guest': 1
    };

    const userLevel = roleHierarchy[userRole as keyof typeof roleHierarchy] || 0;
    const requiredLevel = roleHierarchy[requiredRole as keyof typeof roleHierarchy] || 0;

    return userLevel >= requiredLevel;
  }

  private checkPermission(userRole: string, permission: string): boolean {
    const rolePermissions = this.getRolePermissions(userRole);
    return rolePermissions.includes(permission);
  }

  private getRolePermissions(userRole: string): string[] {
    const rolePermissions = {
      'super_admin': [
        'user.create', 'user.read', 'user.update', 'user.delete', 'user.manage_roles',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete', 'dashboard.share', 'dashboard.publish',
        'datasource.create', 'datasource.read', 'datasource.update', 'datasource.delete', 'datasource.test',
        'organization.create', 'organization.read', 'organization.update', 'organization.delete', 'organization.manage_members',
        'system.admin', 'system.audit', 'system.settings',
      ],
      'admin': [
        'user.create', 'user.read', 'user.update', 'user.delete', 'user.manage_roles',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete', 'dashboard.share', 'dashboard.publish',
        'datasource.create', 'datasource.read', 'datasource.update', 'datasource.delete', 'datasource.test',
        'organization.create', 'organization.read', 'organization.update', 'organization.delete', 'organization.manage_members',
        'system.audit', 'system.settings',
      ],
      'power_user': [
        'user.read',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete', 'dashboard.share',
        'datasource.create', 'datasource.read', 'datasource.update', 'datasource.delete', 'datasource.test',
      ],
      'viewer': [
        'user.read',
        'dashboard.read',
        'datasource.read'
      ],
      'guest': [
        'dashboard.read',
        'datasource.read'
      ]
    };

    return rolePermissions[userRole as keyof typeof rolePermissions] || [];
  }
}
