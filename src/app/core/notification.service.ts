import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { ConfigService } from './config.service';

export interface Notification {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  data: any;
  isRead: boolean;
  createdAt: string;
  readAt?: string;
}

export interface NotificationResponse {
  success: boolean;
  data: Notification[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private readonly API_BASE_URL: string = '';
  private notificationsSubject = new BehaviorSubject<Notification[]>([]);
  private unreadCountSubject = new BehaviorSubject<number>(0);
  
  public notifications$ = this.notificationsSubject.asObservable();
  public unreadCount$ = this.unreadCountSubject.asObservable();

  constructor(private http: HttpClient, private configService: ConfigService) {
    this.API_BASE_URL = `${this.configService.apiUrl}/notifications`;
  }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('dashboard_builder_token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }

  /**
   * Get all notifications for the current user
   */
  getNotifications(params?: {
    page?: number;
    limit?: number;
    isRead?: boolean;
  }): Observable<NotificationResponse> {
    let url = this.API_BASE_URL;
    if (params) {
      const queryParams = new URLSearchParams();
      if (params.page) queryParams.append('page', params.page.toString());
      if (params.limit) queryParams.append('limit', params.limit.toString());
      if (params.isRead !== undefined) queryParams.append('isRead', params.isRead.toString());
      
      const queryString = queryParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    }

    return this.http.get<NotificationResponse>(url, { headers: this.getHeaders() }).pipe(
      tap(response => {
        if (response.success) {
          this.notificationsSubject.next(response.data);
          this.updateUnreadCount(response.data);
        }
      }),
      catchError(error => {
        console.error('Error getting notifications:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Mark notification as read
   */
  markAsRead(notificationId: number): Observable<{ success: boolean }> {
    return this.http.put<{ success: boolean }>(
      `${this.API_BASE_URL}/${notificationId}/read`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Update local state
          const notifications = this.notificationsSubject.value;
          const updatedNotifications = notifications.map(notification => 
            notification.id === notificationId 
              ? { ...notification, isRead: true, readAt: new Date().toISOString() }
              : notification
          );
          this.notificationsSubject.next(updatedNotifications);
          this.updateUnreadCount(updatedNotifications);
        }
      }),
      catchError(error => {
        console.error('Error marking notification as read:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Mark all notifications as read
   */
  markAllAsRead(): Observable<{ success: boolean }> {
    return this.http.put<{ success: boolean }>(
      `${this.API_BASE_URL}/mark-all-read`,
      {},
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Update local state
          const notifications = this.notificationsSubject.value;
          const updatedNotifications = notifications.map(notification => ({
            ...notification,
            isRead: true,
            readAt: new Date().toISOString()
          }));
          this.notificationsSubject.next(updatedNotifications);
          this.updateUnreadCount(updatedNotifications);
        }
      }),
      catchError(error => {
        console.error('Error marking all notifications as read:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Delete notification
   */
  deleteNotification(notificationId: number): Observable<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(
      `${this.API_BASE_URL}/${notificationId}`,
      { headers: this.getHeaders() }
    ).pipe(
      tap(response => {
        if (response.success) {
          // Update local state
          const notifications = this.notificationsSubject.value;
          const updatedNotifications = notifications.filter(notification => notification.id !== notificationId);
          this.notificationsSubject.next(updatedNotifications);
          this.updateUnreadCount(updatedNotifications);
        }
      }),
      catchError(error => {
        console.error('Error deleting notification:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get unread count
   */
  getUnreadCount(): Observable<number> {
    return this.http.get<{ success: boolean; count: number }>(
      `${this.API_BASE_URL}/unread-count`,
      { headers: this.getHeaders() }
    ).pipe(
      map(response => response.count),
      tap(count => this.unreadCountSubject.next(count)),
      catchError(error => {
        console.error('Error getting unread count:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Update unread count based on notifications
   */
  private updateUnreadCount(notifications: Notification[]): void {
    const unreadCount = notifications.filter(notification => !notification.isRead).length;
    this.unreadCountSubject.next(unreadCount);
  }

  /**
   * Refresh notifications
   */
  refreshNotifications(): void {
    this.getNotifications().subscribe();
  }
}