import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  isActive: boolean;
  organizationId: number;
}

export interface UserListResponse {
  success: boolean;
  data: User[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly API_BASE_URL = 'http://localhost:3000/api';
  private usersSubject = new BehaviorSubject<User[]>([]);
  public users$ = this.usersSubject.asObservable();

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('dashboard_builder_token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }

  /**
   * Get all users with optional search and pagination
   */
  getUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
  }): Observable<UserListResponse> {
    let url = this.API_BASE_URL+'/auth/users';
    if (params) {
      const queryParams = new URLSearchParams();
      params.page = 1;
      if (params.page) queryParams.append('page', params.page.toString());
      if (params.limit) queryParams.append('limit', params.limit.toString());
      if (params.search) queryParams.append('search', params.search);
      if (params.isActive !== undefined) queryParams.append('isActive', params.isActive.toString());
      
      const queryString = queryParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    }

    return this.http.get<UserListResponse>(url, { headers: this.getHeaders() }).pipe(
      tap(response => {
        if (response.success) {
          this.usersSubject.next(response.data);
        }
      }),
      catchError(error => {
        console.error('Error getting users:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Search users by name or email
   */
  searchUsers(searchTerm: string): Observable<User[]> {
    return this.getUsers({ search: searchTerm, limit: 50 }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get user by ID
   */
  getUserById(userId: number): Observable<User> {
    return this.http.get<{ success: boolean; data: User }>(
      `${this.API_BASE_URL}/${userId}`,
      { headers: this.getHeaders() }
    ).pipe(
      map(response => response.data),
      catchError(error => {
        console.error('Error getting user:', error);
        return throwError(() => error);
      })
    );
  }
}
