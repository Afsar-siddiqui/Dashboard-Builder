/**
 * Permission Guard
 * 
 * Protects routes based on specific permissions
 */

import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, take, catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../../core/auth.service';

@Injectable({
  providedIn: 'root'
})
export class PermissionGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> {
    console.log('PermissionGuard - Checking permissions for route:', route.data);
    const requiredPermissions = route.data['permissions'] as string[];
    const requireAll = route.data['requireAll'] as boolean || false;

    return this.authService.isAuthenticated$.pipe(
      take(1),
      switchMap(isAuthenticated => {
        if (!isAuthenticated) {
          console.log('PermissionGuard - User is not authenticated');
          this.router.navigate(['/auth/login'], { 
            queryParams: { returnUrl: state.url } 
          });
          return of(false);
        }

        // First try to get from cache
        const cachedRole = this.authService.getCurrentRole();
        const cachedPermissions = this.authService.getCurrentPermissions();
        
        if (cachedRole && cachedPermissions.length > 0) {
          console.log('PermissionGuard - Using cached role data:', cachedRole);
          const hasPermissions = this.checkPermissions(cachedRole, cachedPermissions, requiredPermissions, requireAll);
          return of(hasPermissions);
        }
        
        // If no cache, get role and permissions from server (secure)
        return this.authService.getUserRole().pipe(
          map(roleResponse => {
            if (!roleResponse.success) {
              console.log('PermissionGuard - Failed to get user role from server');
              this.router.navigate(['/auth/login'], { 
                queryParams: { returnUrl: state.url } 
              });
              return false;
            }

            const userRole = roleResponse.data.role;
            const userPermissions = roleResponse.data.permissions;
            
            console.log('PermissionGuard - User role from server:', userRole);
            console.log('PermissionGuard - User permissions from server:', userPermissions);
            console.log('PermissionGuard - Required permissions:', requiredPermissions);

            return this.checkPermissions(userRole, userPermissions, requiredPermissions, requireAll);
          }),
          catchError(error => {
            console.error('Permission guard error:', error);
            this.router.navigate(['/auth/login'], { 
              queryParams: { returnUrl: state.url } 
            });
            return of(false);
          })
        );
      })
    );
  }



  private getRolePermissions(userRole: string): string[] {
    const rolePermissions = {
      'super_admin': [
        'user.create', 'user.read', 'user.update', 'user.delete', 'user.manage_roles',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete', 'dashboard.share', 'dashboard.publish',
        'datasource.create', 'datasource.read', 'datasource.update', 'datasource.delete', 'datasource.test',
        'organization.create', 'organization.read', 'organization.update', 'organization.delete', 'organization.manage_members',
        'system.admin', 'system.audit', 'system.settings'
      ],
      'admin': [
        'user.create', 'user.read', 'user.update', 'user.delete', 'user.manage_roles',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete', 'dashboard.share', 'dashboard.publish',
        'datasource.create', 'datasource.read', 'datasource.update', 'datasource.delete', 'datasource.test',
        'organization.create', 'organization.read', 'organization.update', 'organization.delete', 'organization.manage_members',
        'system.audit', 'system.settings'
      ],
      'power_user': [
        'user.read',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete', 'dashboard.share',
        'datasource.create', 'datasource.read', 'datasource.update', 'datasource.delete', 'datasource.test'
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

  /**
   * Check permissions helper method
   */
  private checkPermissions(userRole: string, userPermissions: string[], requiredPermissions: string[], requireAll: boolean): boolean {
    console.log('PermissionGuard - Checking permissions:', {
      userRole,
      userPermissions,
      requiredPermissions,
      requireAll
    });

    if (!requiredPermissions || requiredPermissions.length === 0) {
      console.log('PermissionGuard - No permissions required, access granted');
      return true;
    }

    // Check if user has required permissions
    const hasRequiredPermissions = requireAll 
      ? requiredPermissions.every(permission => userPermissions.includes(permission))
      : requiredPermissions.some(permission => userPermissions.includes(permission));

    console.log('PermissionGuard - Permission check result:', hasRequiredPermissions);
    
    if (!hasRequiredPermissions) {
      console.log('PermissionGuard - Insufficient permissions for route');
      console.log('PermissionGuard - User role:', userRole);
      console.log('PermissionGuard - User permissions:', userPermissions);
      console.log('PermissionGuard - Required permissions:', requiredPermissions);
      this.router.navigate(['/auth/profile'], { 
        queryParams: { error: 'insufficient_permissions' } 
      });
    }
    
    return hasRequiredPermissions;
  }
}
