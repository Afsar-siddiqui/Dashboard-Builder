import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { AuthService } from '../../../core/auth.service';

interface MenuItem {
  id: string;
  label: string;
  icon: string;
  route?: string;
  children?: MenuItem[];
  permissions?: string[];
  badge?: string;
  badgeClass?: string;
}

@Component({
  selector: 'app-main-layout',
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  // Layout state
  sidebarCollapsed = false;
  sidebarMobileOpen = false;
  currentRoute = '';
  notificationOpen = false;
  userMenuOpen = false;
  searchQuery = '';
  
  // User info
  currentUser: any = null;
  userRole = '';
  userPermissions: string[] = [];
  
  // Notifications
  notifications: any[] = [];
  unreadCount = 0;
  
  // Menu items
  menuItems: MenuItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'fas fa-tachometer-alt',
      route: '/builder',
      permissions: ['dashboard.read']
    },
    {
      id: 'data-sources',
      label: 'Data Sources',
      icon: 'fas fa-database',
      route: '/builder',
      permissions: ['data.read']
    },
    {
      id: 'widgets',
      label: 'Widgets',
      icon: 'fas fa-chart-bar',
      children: [
        {
          id: 'charts',
          label: 'Charts',
          icon: 'fas fa-chart-line',
          route: '/builder',
          permissions: ['widget.read']
        },
        {
          id: 'tables',
          label: 'Tables',
          icon: 'fas fa-table',
          route: '/builder',
          permissions: ['widget.read']
        },
        {
          id: 'kpis',
          label: 'KPIs',
          icon: 'fas fa-bullseye',
          route: '/builder',
          permissions: ['widget.read']
        }
      ],
      permissions: ['widget.read']
    },
    {
      id: 'dashboards',
      label: 'Dashboards',
      icon: 'fas fa-th-large',
      children: [
        {
          id: 'my-dashboards',
          label: 'My Dashboards',
          icon: 'fas fa-user',
          route: '/builder',
          permissions: ['dashboard.read']
        },
        {
          id: 'shared-dashboards',
          label: 'Shared Dashboards',
          icon: 'fas fa-share-alt',
          route: '/builder',
          permissions: ['dashboard.read']
        },
        {
          id: 'public-dashboards',
          label: 'Public Dashboards',
          icon: 'fas fa-globe',
          route: '/viewer',
          permissions: ['dashboard.read']
        }
      ],
      permissions: ['dashboard.read']
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: 'fas fa-analytics',
      children: [
        {
          id: 'reports',
          label: 'Reports',
          icon: 'fas fa-file-alt',
          route: '/builder',
          permissions: ['analytics.read']
        },
        {
          id: 'insights',
          label: 'Insights',
          icon: 'fas fa-lightbulb',
          route: '/builder',
          permissions: ['analytics.read']
        }
      ],
      permissions: ['analytics.read']
    },
    {
      id: 'administration',
      label: 'Administration',
      icon: 'fas fa-cogs',
      children: [
        {
          id: 'user-management',
          label: 'User Management',
          icon: 'fas fa-users',
          route: '/auth/user-management',
          permissions: ['user.manage_roles', 'system.admin']
        },
        {
          id: 'system-settings',
          label: 'System Settings',
          icon: 'fas fa-cog',
          route: '/builder',
          permissions: ['system.admin']
        },
        {
          id: 'audit-logs',
          label: 'Audit Logs',
          icon: 'fas fa-clipboard-list',
          route: '/builder',
          permissions: ['system.audit']
        }
      ],
      permissions: ['user.manage_roles', 'system.admin', 'system.audit']
    }
  ];

  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.initializeLayout();
    this.setupRouteTracking();
    this.loadUserInfo();
    this.loadNotifications();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeLayout(): void {
    // Check if sidebar should be collapsed based on screen size
    this.sidebarCollapsed = window.innerWidth < 1024;
  }

  /* private setupRouteTracking(): void {
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: NavigationEnd) => {
        this.currentRoute = event.url;
        // Close mobile sidebar when navigating
        this.sidebarMobileOpen = false;
      });
  } */

  private setupRouteTracking(): void {
    this.router.events
        .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
        )
        .subscribe((event: NavigationEnd) => {
          this.currentRoute = event.url;
          // Close mobile sidebar when navigating
          this.sidebarMobileOpen = false;
        });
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
          console.log('Main Layout: Updated role data from observable:', roleData);
        }
      });

    // Load initial role data if not already loaded
    const cachedRole = this.authService.getCurrentRole();
    const cachedPermissions = this.authService.getCurrentPermissions();
    
    if (cachedRole) {
      this.userRole = cachedRole;
      this.userPermissions = cachedPermissions;
      console.log('Main Layout: Using cached role data');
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

  // Layout methods

  // Menu methods
  hasPermission(permissions: string[]): boolean {
    if (!permissions || permissions.length === 0) return true;
    return permissions.some(permission => this.userPermissions.includes(permission));
  }

  isMenuItemActive(menuItem: MenuItem): boolean {
    if (menuItem.route) {
      return this.currentRoute.startsWith(menuItem.route);
    }
    if (menuItem.children) {
      return menuItem.children.some(child => this.isMenuItemActive(child));
    }
    return false;
  }

  onMenuItemClick(menuItem: MenuItem): void {
    if (menuItem.route) {
      this.router.navigate([menuItem.route]);
    }
  }

  // User actions
  onLogout(): void {
    this.authService.logout();
  }

  onProfileClick(): void {
    this.router.navigate(['/auth/profile']);
  }

  onSettingsClick(): void {
    this.router.navigate(['/auth/profile']);
  }

  // Responsive methods
  onResize(event: any): void {
    const width = event.target.innerWidth;
    if (width < 1024) {
      this.sidebarCollapsed = true;
      this.sidebarMobileOpen = false;
    }
  }

  // Notification methods
  loadNotifications(): void {
    // Mock notifications - in real app, load from API
    this.notifications = [
      {
        id: 1,
        title: 'New Dashboard Created',
        message: 'Your dashboard "Sales Analytics" has been created successfully.',
        type: 'success',
        icon: 'fas fa-check-circle',
        read: false,
        time: new Date(Date.now() - 1000 * 60 * 30) // 30 minutes ago
      },
      {
        id: 2,
        title: 'Data Source Updated',
        message: 'The "Customer Database" data source has been updated with new records.',
        type: 'info',
        icon: 'fas fa-database',
        read: false,
        time: new Date(Date.now() - 1000 * 60 * 60 * 2) // 2 hours ago
      },
      {
        id: 3,
        title: 'System Maintenance',
        message: 'Scheduled maintenance will occur tonight from 2:00 AM to 4:00 AM.',
        type: 'warning',
        icon: 'fas fa-exclamation-triangle',
        read: true,
        time: new Date(Date.now() - 1000 * 60 * 60 * 24) // 1 day ago
      }
    ];
    this.updateUnreadCount();
  }

  updateUnreadCount(): void {
    this.unreadCount = this.notifications.filter(n => !n.read).length;
  }

  toggleNotifications(): void {
    this.notificationOpen = !this.notificationOpen;
    this.userMenuOpen = false; // Close user menu when opening notifications
  }

  markAsRead(notification: any): void {
    notification.read = true;
    this.updateUnreadCount();
  }

  markAllAsRead(): void {
    this.notifications.forEach(n => n.read = true);
    this.updateUnreadCount();
  }

  dismissNotification(notification: any): void {
    this.notifications = this.notifications.filter(n => n.id !== notification.id);
    this.updateUnreadCount();
  }

  // User menu methods
  toggleUserMenu(): void {
    this.userMenuOpen = !this.userMenuOpen;
    this.notificationOpen = false; // Close notifications when opening user menu
  }

  // Quick actions
  onQuickAction(action: string): void {
    switch (action) {
      case 'new-dashboard':
        this.router.navigate(['/builder']);
        break;
      case 'import':
        // Handle import action
        console.log('Import data');
        break;
      case 'export':
        // Handle export action
        console.log('Export dashboard');
        break;
    }
  }

  // Search
  onSearch(): void {
    if (this.searchQuery.trim()) {
      // Implement search functionality
      console.log('Searching for:', this.searchQuery);
    }
  }

  // Enhanced user actions
  onAccountSettings(): void {
    this.router.navigate(['/auth/profile']);
    this.userMenuOpen = false;
  }

  onPreferences(): void {
    // Navigate to preferences page
    console.log('Navigate to preferences');
    this.userMenuOpen = false;
  }

  onActivity(): void {
    // Navigate to activity log
    console.log('Navigate to activity log');
    this.userMenuOpen = false;
  }

  onHelp(): void {
    // Open help documentation
    window.open('/help', '_blank');
    this.userMenuOpen = false;
  }

  onDocumentation(): void {
    // Open documentation
    window.open('/docs', '_blank');
    this.userMenuOpen = false;
  }

  onFeedback(): void {
    // Open feedback form
    console.log('Open feedback form');
    this.userMenuOpen = false;
  }

  // Sidebar toggle methods
  onToggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    console.log('Sidebar collapsed:', this.sidebarCollapsed);
  }

  onToggleMobileSidebar(): void {
    this.sidebarMobileOpen = !this.sidebarMobileOpen;
    console.log('Mobile sidebar open:', this.sidebarMobileOpen);
  }

  closeMobileSidebar(): void {
    this.sidebarMobileOpen = false;
  }
}
