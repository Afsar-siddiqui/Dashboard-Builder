import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../../core/auth.service';

@Component({
  selector: 'app-topbar',
  templateUrl: './topbar.component.html',
  styleUrls: ['./topbar.component.css']
})
export class TopbarComponent implements OnInit, OnDestroy {
  @Input() currentRoute = '';
  @Input() pageTitle = 'Dashboard Builder';
  @Output() toggleSidebar = new EventEmitter<void>();
  @Output() toggleMobileSidebar = new EventEmitter<void>();

  private destroy$ = new Subject<void>();
  
  currentUser: any = null;
  userRole = '';
  userPermissions: string[] = [];
  searchTerm = '';
  notificationOpen = false;
  userMenuOpen = false;
  notifications = [
    {
      id: 1,
      title: 'New dashboard shared',
      message: 'John Doe shared "Sales Dashboard" with you',
      time: new Date(Date.now() - 2 * 60 * 1000), // 2 minutes ago
      read: false,
      type: 'success',
      icon: 'fas fa-share-alt'
    },
    {
      id: 2,
      title: 'Data source updated',
      message: 'Customer data has been refreshed',
      time: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
      read: false,
      type: 'info',
      icon: 'fas fa-database'
    },
    {
      id: 3,
      title: 'System maintenance',
      message: 'Scheduled maintenance completed',
      time: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
      read: true,
      type: 'info',
      icon: 'fas fa-cog'
    }
  ];

  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadUserInfo();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadUserInfo(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        if (user) {
          this.loadUserRole();
        }
      });
  }

  private loadUserRole(): void {
    // Subscribe to user role changes
    this.authService.userRole$
      .pipe(takeUntil(this.destroy$))
      .subscribe(roleData => {
        if (roleData) {
          this.userRole = roleData.role;
          this.userPermissions = roleData.permissions || [];
          console.log('Topbar: Updated role data from observable:', roleData);
        }
      });

    // Load initial role data if not already loaded
    const cachedRole = this.authService.getCurrentRole();
    const cachedPermissions = this.authService.getCurrentPermissions();
    
    if (cachedRole) {
      this.userRole = cachedRole;
      this.userPermissions = cachedPermissions;
      console.log('Topbar: Using cached role data');
    } else {
      // Trigger role loading if not cached
      this.authService.getUserRole().subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.userRole = response.data.role;
            this.userPermissions = response.data.permissions || [];
          }
        },
        error: (error) => {
          console.error('Error loading user role:', error);
        }
      });
    }
  }

  onToggleSidebar(): void {
    this.toggleSidebar.emit();
  }

  onToggleMobileSidebar(): void {
    this.toggleMobileSidebar.emit();
  }

  onSearch(): void {
    if (this.searchTerm.trim()) {
      // Implement search functionality
      console.log('Searching for:', this.searchTerm);
    }
  }

  onProfileClick(): void {
    this.router.navigate(['/auth/profile']);
  }

  onSettingsClick(): void {
    this.router.navigate(['/auth/profile']);
  }

  onLogout(): void {
    this.authService.logout();
  }

  getUnreadNotificationsCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  markNotificationAsRead(notificationId: number): void {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (notification) {
      notification.read = true;
    }
  }

  markAllNotificationsAsRead(): void {
    this.notifications.forEach(n => n.read = true);
  }

  toggleNotifications(): void {
    this.notificationOpen = !this.notificationOpen;
    if (this.notificationOpen) {
      this.userMenuOpen = false; // Close user menu when opening notifications
    }
  }

  toggleUserMenu(): void {
    this.userMenuOpen = !this.userMenuOpen;
    if (this.userMenuOpen) {
      this.notificationOpen = false; // Close notifications when opening user menu
    }
  }

  dismissNotification(notification: any): void {
    this.notifications = this.notifications.filter(n => n.id !== notification.id);
  }
}
