/**
 * App Initialization Service
 * 
 * Service to handle application initialization and authentication checking
 */

import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, catchError, tap, switchMap } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class AppInitService {

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  /**
   * Initialize the application
   * Check authentication status and redirect if necessary
   */
  init(): Observable<boolean> {
    return this.checkAuthenticationStatus().pipe(
      tap(isAuthenticated => {
        console.log('App initialization - User authenticated:', isAuthenticated);
        // Don't redirect here - let the route guards handle navigation
      }),
      catchError(error => {
        console.error('App initialization error:', error);
        return of(false);
      })
    );
  }

  /**
   * Check if user is authenticated
   */
  private checkAuthenticationStatus(): Observable<boolean> {
    return this.authService.isAuthenticated$.pipe(
      switchMap(isAuthenticated => {
        if (isAuthenticated) {
          // Already authenticated
          return of(true);
        }
  
        // Check localStorage for token
        const token = localStorage.getItem('auth_token');
        if (token) {
          // Validate token (returns Observable<boolean>)
          return this.authService.validateToken(token);
        }
  
        // No token
        return of(false);
      }),
      catchError(error => {
        console.error('Authentication check error:', error);
        return of(false);
      })
    );
  }
  

  /**
   * Handle authentication state changes
   */
  handleAuthStateChange(): void {
    this.authService.isAuthenticated$.subscribe(isAuthenticated => {
      if (!isAuthenticated) {
        // User logged out, redirect to login
        this.router.navigate(['/auth/login']);
      }
    });
  }
}
