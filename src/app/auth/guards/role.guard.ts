/**
 * Role Guard
 * 
 * Protects routes based on user roles and permissions
 */

import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, take, catchError } from 'rxjs/operators';
import { AuthService } from '../../core/auth.service';

@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> {
    // Get required roles from route data
    const requiredRoles = route.data['roles'] as string[];
    const requiredPermissions = route.data['permissions'] as string[];
    const requireAllRoles = route.data['requireAllRoles'] as boolean || false;
    const requireAllPermissions = route.data['requireAllPermissions'] as boolean || false;

    return this.authService.isAuthenticated$.pipe(
      take(1),
      map(isAuthenticated => {
        if (!isAuthenticated) {
          // Redirect to login if not authenticated
          this.router.navigate(['/auth/login'], { 
            queryParams: { returnUrl: state.url } 
          });
          return false;
        }

        const currentUser = this.authService.getCurrentUser();
        if (!currentUser) {
          this.router.navigate(['/auth/login'], { 
            queryParams: { returnUrl: state.url } 
          });
          return false;
        }

        // Check roles if specified
        if (requiredRoles && requiredRoles.length > 0) {
          const hasRequiredRole = this.checkRoles(currentUser.role, requiredRoles, requireAllRoles);
          if (!hasRequiredRole) {
            this.router.navigate(['/auth/profile'], { 
              queryParams: { error: 'insufficient_permissions' } 
            });
            return false;
          }
        }

        // Check permissions if specified
        if (requiredPermissions && requiredPermissions.length > 0) {
          const hasRequiredPermissions = this.checkPermissions(currentUser.role, requiredPermissions, requireAllPermissions);
          if (!hasRequiredPermissions) {
            this.router.navigate(['/auth/profile'], { 
              queryParams: { error: 'insufficient_permissions' } 
            });
            return false;
          }
        }

        return true;
      }),
      catchError(error => {
        console.error('Role guard error:', error);
        this.router.navigate(['/auth/login'], { 
          queryParams: { returnUrl: state.url } 
        });
        return of(false);
      })
    );
  }

  private checkRoles(userRole: string, requiredRoles: string[], requireAll: boolean): boolean {
    if (requireAll) {
      return requiredRoles.every(role => this.hasRole(userRole, role));
    } else {
      return requiredRoles.some(role => this.hasRole(userRole, role));
    }
  }

  private checkPermissions(userRole: string, requiredPermissions: string[], requireAll: boolean): boolean {
    if (requireAll) {
      return requiredPermissions.every(permission => this.hasPermission(userRole, permission));
    } else {
      return requiredPermissions.some(permission => this.hasPermission(userRole, permission));
    }
  }

  private hasRole(userRole: string, requiredRole: string): boolean {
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

  private hasPermission(userRole: string, permission: string): boolean {
    // Define permission mappings for each role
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

    const permissions = rolePermissions[userRole as keyof typeof rolePermissions] || [];
    return permissions.includes(permission);
  }
}
