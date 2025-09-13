/**
 * Authentication Service
 * 
 * Handles user authentication, registration, and session management
 * Similar to Power BI's authentication system
 */

import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError, of } from 'rxjs';
import { map, catchError, tap, share, finalize, shareReplay } from 'rxjs/operators';
import { Router } from '@angular/router';
import { ConfigService } from './config.service';

export interface User {
  id: number;
  username: string,
  email: string;
  firstName: string;
  lastName: string;
  displayName: string,
  role: string;
  avatarUrl: string,
  isVerified: boolean,
  organizationId?: number;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}


export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  organizationName?: string;
}

export interface CreateUserRequest {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  displayName?: string;
  roleName: string;
  organizationId?: number;
  isActive?: boolean;
  isVerified?: boolean;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data?: {
    user: User;
    session:any;
    expiresIn: number;
    roles: string[];
  };
  error?: string;
}

export interface Session {
  id: string;
  userId: number;
  deviceInfo: string;
  ipAddress: string;
  userAgent: string;
  isActive: boolean;
  lastActivityAt: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly API_BASE_URL: string;
  private readonly TOKEN_KEY = 'dashboard_builder_token';
  private readonly REFRESH_TOKEN_KEY = 'dashboard_builder_refresh_token';
  private readonly USER_KEY = 'dashboard_builder_user';

  private currentUserSubject = new BehaviorSubject<User | null>(null);
  private isAuthenticatedSubject = new BehaviorSubject<boolean>(false);
  private userRoleSubject = new BehaviorSubject<{ role: string; permissions: string[] } | null>(null);
  private roleCache: { role: string; permissions: string[] } | null = null;
  private roleCacheTime: number = 0;
  private readonly ROLE_CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
  
  // Prevent multiple simultaneous role requests
  private roleRequestInProgress: Observable<{ success: boolean; data: { role: string; permissions: string[] } }> | null = null;

  public currentUser$ = this.currentUserSubject.asObservable();
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();
  public userRole$ = this.userRoleSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router,
    private configService: ConfigService
  ) {
    // Initialize API URL from configuration
    this.API_BASE_URL = `${this.configService.apiUrl}`;
    
    this.initializeAuth();
  }

  /**
   * Initialize authentication state from stored tokens
   */
  private initializeAuth(): void {
    const token = this.getStoredToken();
    const user = this.getStoredUser();
    
    if (token && user) {
      this.currentUserSubject.next(user);
      this.isAuthenticatedSubject.next(true);
    }
  }

  /**
   * Login user
   */
  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.API_BASE_URL}/auth/login`, credentials)
      .pipe(
        tap(response => {
          if (response.success && response.data) {
            this.setAuthData(response.data);
            // Clear role cache on login to fetch fresh data
            this.clearRoleCache();
          }
        }),
        catchError(error => {
          console.error('Login error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Register new user
   */
  register(userData: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.API_BASE_URL}/auth/register`, userData)
      .pipe(
        tap(response => {
          if (response.success && response.data) {
            this.setAuthData(response.data);
          }
        }),
        catchError(error => {
          console.error('Registration error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Logout user
   */
  logout(): Observable<any> {
    const token = this.getStoredToken();
    const headers = token ? new HttpHeaders().set('Authorization', `Bearer ${token}`) : new HttpHeaders();
    
    return this.http.post(`${this.API_BASE_URL}/auth/logout`, {}, { headers })
      .pipe(
        tap(() => {
          this.clearAuthData();
          this.clearRoleCache();
          this.router.navigate(['/auth/login']);
        }),
        catchError(error => {
          // Even if logout fails on server, clear local data
          this.clearAuthData();
          this.clearRoleCache();
          this.router.navigate(['/auth/login']);
          return throwError(() => error);
        })
      );
  }

  /**
   * Refresh access token
   */
  refreshToken(): Observable<AuthResponse> {
    const refreshToken = this.getStoredRefreshToken();
    if (!refreshToken) {
      this.clearAuthData();
      return throwError(() => new Error('No refresh token available'));
    }

    return this.http.post<AuthResponse>(`${this.API_BASE_URL}/auth/refresh`, { refreshToken })
      .pipe(
        tap(response => {
          if (response.success && response.data) {
            this.setAuthData(response.data);
          }
        }),
        catchError(error => {
          this.clearAuthData();
          return throwError(() => error);
        })
      );
  }

  /**
   * Get all
   */
  getAll(url: string): Observable<{ success: boolean; data: any[]; pagination?: { page: number; limit: number; total: number; totalPages: number } }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.get<{ success: boolean; data: any[]; pagination?: { page: number; limit: number; total: number; totalPages: number } }>(`${this.API_BASE_URL}${url}`, { headers });
  }

  /**
   * post all
  */
  post(url: string, body: any={}): Observable<{ success: boolean; data: any[] }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.post<{ success: boolean; data: any[] }>(`${this.API_BASE_URL}${url}`, body, { headers });
  }

  /**
   * put all
   */
  put(url: string, body: any={}): Observable<{ success: boolean; data: any[], message: string }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.put<{ success: boolean; data: any[], message: string }>(`${this.API_BASE_URL}${url}`, body, { headers });
  }

  /**
   * Delete user
   */
  delete(url: string): Observable<{ success: boolean; message: string }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.delete<{ success: boolean; message: string }>(`${this.API_BASE_URL}${url}`, { headers });
  }

  /**
   * Update user
   */
  updateUser(userId: number, userData: Partial<User>): Observable<{ success: boolean; data: User; message: string }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.put<{ success: boolean; data: User; message: string }>(`${this.API_BASE_URL}/auth/users/${userId}`, userData, { headers });
  }

  /**
   * Update user role
   */
  updateUserRole(userId: number, roleName: string): Observable<{ success: boolean; data: User; message: string }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.put<{ success: boolean; data: User; message: string }>(`${this.API_BASE_URL}/auth/users/${userId}/role`, { roleName }, { headers });
  } 

  /**
   * Get current user profile
   */
  getProfile(): Observable<{ success: boolean; data: User }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.get<{ success: boolean; data: User }>(`${this.API_BASE_URL}/auth/profile`, { headers })
      .pipe(
        tap(response => {
          if (response.success) {
            this.currentUserSubject.next(response.data);
            // Only store non-sensitive data in localStorage
            const safeUserData = {
              id: response.data.id,
              email: response.data.email,
              username: response.data.username,
              firstName: response.data.firstName,
              lastName: response.data.lastName,
              displayName: response.data.displayName,
              avatarUrl: response.data.avatarUrl,
              isActive: response.data.isActive,
              isVerified: response.data.isVerified,
            };
            localStorage.setItem(this.USER_KEY, JSON.stringify(safeUserData));
          }
        }),
        catchError(error => {
          console.error('Get profile error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Get user role from server (secure) with caching and request deduplication
   */

private roleRequestInProgress$: Observable<{ success: boolean; data: { role: string; permissions: string[] } }> | null = null;


getUserRole(): Observable<{ success: boolean; data: { role: string; permissions: string[] } }> {
  const now = Date.now();

  // ✅ Use cached result if still valid
  if (this.roleCache && (now - this.roleCacheTime) < this.ROLE_CACHE_DURATION) {
    console.log('Using cached user role data');
    return of({ success: true, data: this.roleCache });
  }

  // ✅ If request already in progress, return it
  if (this.roleRequestInProgress$) {
    console.log('Role request already in progress, returning existing observable');
    return this.roleRequestInProgress$;
  }

  const token = this.getStoredToken();
  if (!token) {
    console.log('No token available for getUserRole');
    return of({ success: false, data: { role: '', permissions: [] } });
  }

  const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

  // ✅ Make request only once, cache it, and share result
  this.roleRequestInProgress$ = this.http
    .get<{ success: boolean; data: { role: string; permissions: string[] } }>(
      `${this.API_BASE_URL}/auth/role`, 
      { headers }
    )
    .pipe(
      tap(response => {
        if (response.success && response.data) {
          this.roleCache = response.data;
          this.roleCacheTime = now;
          this.userRoleSubject.next(response.data);
          console.log('Cached user role data:', response.data);
        }
      }),
      catchError(error => {
        console.error('Get user role error:', error);
        this.roleCache = null;
        this.roleCacheTime = 0;
        this.userRoleSubject.next(null);
        return throwError(() => error);
      }),
      finalize(() => {
        // ✅ Ensure request observable is cleared when finished
        this.roleRequestInProgress$ = null;
      }),
      shareReplay(1) // ✅ share result and replay to new subscribers
    );

  return this.roleRequestInProgress$;
}


  /**
   * Get all available roles
   */
  getRoles(): Observable<{ success: boolean; data: { roles: Array<{ id: number; name: string; description: string; isActive: boolean }> } }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.get<{ success: boolean; data: { roles: Array<{ id: number; name: string; description: string; isActive: boolean }> } }>(`${this.API_BASE_URL}/auth/roles`, { headers })
      .pipe(
        catchError(error => {
          console.error('Get roles error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Create user with specific role
   */
  createUser(userData: CreateUserRequest): Observable<{ success: boolean; data: { user: User; role: string; permissions: string[] } }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.post<{ success: boolean; data: { user: User; role: string; permissions: string[] } }>(`${this.API_BASE_URL}/auth/create-user`, userData, { headers })
      .pipe(
        catchError(error => {
          console.error('Create user error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Update user profile
   */
  updateProfile(profileData: Partial<User>): Observable<{ success: boolean; data: User }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.put<{ success: boolean; data: User }>(`${this.API_BASE_URL}/auth/profile`, profileData, { headers })
      .pipe(
        tap(response => {
          if (response.success) {
            this.currentUserSubject.next(response.data);
            localStorage.setItem(this.USER_KEY, JSON.stringify(response.data));
          }
        }),
        catchError(error => {
          console.error('Update profile error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Change password
   */
  changePassword(passwordData: { currentPassword: string; newPassword: string; confirmPassword: string }): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.post(`${this.API_BASE_URL}/auth/change-password`, passwordData, { headers })
      .pipe(
        catchError(error => {
          console.error('Change password error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Get user sessions
   */
  getSessions(): Observable<{ success: boolean; data: Session[] }> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.get<{ success: boolean; data: Session[] }>(`${this.API_BASE_URL}/auth/sessions`, { headers })
      .pipe(
        catchError(error => {
          console.error('Get sessions error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Revoke session
   */
  revokeSession(sessionId: string): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    
    return this.http.delete(`${this.API_BASE_URL}/auth/sessions/${sessionId}`, { headers })
      .pipe(
        catchError(error => {
          console.error('Revoke session error:', error);
          return throwError(() => error);
        })
      );
  }

  /**
   * Check if user has specific role
   */
  hasRole(role: string): boolean {
    const user = this.currentUserSubject.value;
    return user ? user.role === role : false;
  }

  /**
   * Check if user has any of the specified roles
   */
  hasAnyRole(roles: string[]): boolean {
    const user = this.currentUserSubject.value;
    return user ? roles.includes(user.role) : false;
  }

  /**
   * Get current user
   */
  getCurrentUser(): User | null {
    console.log('getCurrentUser', this.currentUserSubject.value);
    return this.currentUserSubject.value;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.isAuthenticatedSubject.value;
  }

  /**
   * Get stored token
   */
  getStoredToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * Get stored refresh token
   */
  getStoredRefreshToken(): string | null {
    return localStorage.getItem(this.REFRESH_TOKEN_KEY);
  }

  /**
   * Get stored user
   */
  getStoredUser(): User | null {
    const userStr = localStorage.getItem(this.USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  }

  /**
   * Set authentication data
   */
  private setAuthData(data: any): void {
    localStorage.setItem(this.TOKEN_KEY, data.session.token);
    localStorage.setItem(this.REFRESH_TOKEN_KEY, data.session.refreshToken);
    
    // Only store non-sensitive user data in localStorage
    const safeUserData = {
      id: data.user.id,
      email: data.user.email,
      username: data.user.username,
      firstName: data.user.firstName,
      lastName: data.user.lastName,
      displayName: data.user.displayName,
      avatarUrl: data.user.avatarUrl,
      isActive: data.user.isActive,
      isVerified: data.user.isVerified,
      // DO NOT store role, permissions, or other sensitive data
    };
    
    localStorage.setItem(this.USER_KEY, JSON.stringify(safeUserData));
    
    // Store full user data in memory only (not localStorage)
    this.currentUserSubject.next(data.user);
    this.isAuthenticatedSubject.next(true);
  }

  /**
   * Clear authentication data
   */
  private clearAuthData(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    
    this.currentUserSubject.next(null);
    this.isAuthenticatedSubject.next(false);
    this.clearRoleCache();
  }

  /**
   * Clear role cache
   */
  private clearRoleCache(): void {
    this.roleCache = null;
    this.roleCacheTime = 0;
    this.userRoleSubject.next(null);
    console.log('Role cache cleared');
  }

  /**
   * Get current user role from cache (synchronous)
   */
  getCurrentRole(): string | null {
    return this.roleCache?.role || null;
  }

  /**
   * Get current user permissions from cache (synchronous)
   */
  getCurrentPermissions(): string[] {
    return this.roleCache?.permissions || [];
  }

  /**
   * Validate token
   */
  validateToken(token: string): Observable<boolean> {
    if (!token) {
      return of(false);
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    return this.http.get<AuthResponse>(`${this.API_BASE_URL}/auth/validate`, { headers }).pipe(
      map(response => {
        if (response.success && response.data) {
          this.setAuthData(response.data);
          return true;
        }
        return false;
      }),
      catchError(error => {
        console.error('Token validation error:', error);
        this.clearAuthData();
        return of(false);
      })
    );
  }

  /**
   * Get authorization header
   */
  getAuthHeaders(): HttpHeaders {
    const token = this.getStoredToken();
    return token ? new HttpHeaders().set('Authorization', `Bearer ${token}`) : new HttpHeaders();
  }
}
