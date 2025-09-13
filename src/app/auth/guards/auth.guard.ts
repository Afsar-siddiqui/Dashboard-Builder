/**
 * Authentication Guard
 * 
 * Protects routes that require authentication
 */

import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { AuthService } from '../../core/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> {
    console.log('AuthGuard: Checking authentication for route:', state.url);
    console.log('AuthGuard: Current auth state:', this.authService.isAuthenticated());
    console.log('AuthGuard: Current user:', this.authService.getCurrentUser());
    
    return this.authService.isAuthenticated$.pipe(
      take(1),
      map(isAuthenticated => {
        console.log('AuthGuard: Observable auth state:', isAuthenticated);
        if (isAuthenticated) {
          console.log('AuthGuard: User is authenticated - allowing access');
          return true;
        } else {
          console.log('AuthGuard: User is not authenticated - redirecting to login');
          // Store the attempted URL for redirecting after login
          this.router.navigate(['/auth/login'], { 
            queryParams: { returnUrl: state.url } 
          });
          return false;
        }
      })
    );
  }
}
