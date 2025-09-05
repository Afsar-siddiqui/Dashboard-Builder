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
          this.router.navigate(['/auth/login'], { 
            queryParams: { returnUrl: state.url } 
          });
          return of(false);
        }

        // Get role and permissions from server (secure)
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

            if (requiredPermissions && requiredPermissions.length > 0) {
              const hasPermissions = this.checkPermissionsFromServer(userRole, userPermissions, requiredPermissions, requireAll);
              console.log('PermissionGuard - Has permissions:', hasPermissions);
              console.log('PermissionGuard - Checking permissions for route:', state.url);
              
              if (!hasPermissions) {
                console.log('PermissionGuard - Insufficient permissions for route:', state.url);
                console.log('PermissionGuard - User role:', userRole);
                console.log('PermissionGuard - User permissions:', userPermissions);
                console.log('PermissionGuard - Required permissions:', requiredPermissions);
                this.router.navigate(['/auth/profile'], { 
                  queryParams: { error: 'insufficient_permissions' } 
                });
                return false;
              }
            }

            return true;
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

  private checkPermissions(userRole: string, requiredPermissions: string[], requireAll: boolean): boolean {
    const rolePermissions = this.getRolePermissions(userRole);
    
    if (requireAll) {
      return requiredPermissions.every(permission => rolePermissions.includes(permission));
    } else {
      return requiredPermissions.some(permission => rolePermissions.includes(permission));
    }
  }

  /**
   * Check permissions using server-side role and permissions data (secure)
   */
  private checkPermissionsFromServer(userRole: string, userPermissions: string[], requiredPermissions: string[], requireAll: boolean): boolean {
    // Use actual permissions from server instead of hardcoded role permissions
    if (requireAll) {
      return requiredPermissions.every(permission => userPermissions.includes(permission));
    } else {
      return requiredPermissions.some(permission => userPermissions.includes(permission));
    }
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
}
