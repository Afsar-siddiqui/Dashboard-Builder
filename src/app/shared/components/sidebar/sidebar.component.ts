import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { AuthService } from '../../../core/auth.service';

export interface MenuItem {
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
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit, OnDestroy {
  @Input() collapsed = false;
  @Input() mobileOpen = false;

  private destroy$ = new Subject<void>();
  
  currentRoute = '';
  currentUser: any = null;
  userRole = '';
  userPermissions: string[] = [];
  expandedMenus: Set<string> = new Set();
  
  menuItems: MenuItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'fas fa-tachometer-alt',
      route: '/builder',
      permissions: ['dashboard.read']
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
          route: '/builder/dashboards',
          permissions: ['dashboard.read']
        },
        {
          id: 'shared-dashboards',
          label: 'Shared Dashboards',
          icon: 'fas fa-share-alt',
          route: '/builder/shared',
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
      id: 'data-management',
      label: 'Data Management',
      icon: 'fas fa-database',
      route: '/builder/data-management',
      permissions: ['datasource.read']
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
          route: '/builder/widgets/charts',
          permissions: ['widget.read']
        },
        {
          id: 'tables',
          label: 'Tables',
          icon: 'fas fa-table',
          route: '/builder/widgets/tables',
          permissions: ['widget.read']
        },
        {
          id: 'kpis',
          label: 'KPIs',
          icon: 'fas fa-bullseye',
          route: '/builder/widgets/kpis',
          permissions: ['widget.read']
        }
      ],
      permissions: ['widget.read']
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: 'fas fa-chart-pie',
      children: [
        {
          id: 'reports',
          label: 'Reports',
          icon: 'fas fa-file-alt',
          route: '/builder/analytics/reports',
          permissions: ['analytics.read']
        },
        {
          id: 'insights',
          label: 'Insights',
          icon: 'fas fa-lightbulb',
          route: '/builder/analytics/insights',
          permissions: ['analytics.read']
        }
      ],
      permissions: ['analytics.read']
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: 'fas fa-user',
      route: '/admin/profile',
      permissions: ['user.read']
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
          route: '/admin/user-management',
          permissions: ['user.manage_roles', 'system.admin']
        },
        {
          id: 'system-settings',
          label: 'System Settings',
          icon: 'fas fa-cog',
          route: '/admin/system-settings',
          permissions: ['system.admin']
        },
        {
          id: 'audit-logs',
          label: 'Audit Logs',
          icon: 'fas fa-clipboard-list',
          route: '/admin/audit-logs',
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
    this.setupRouteTracking();
    this.loadUserInfo();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /* private setupRouteTracking(): void {
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: NavigationEnd) => {
        this.currentRoute = event.url;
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
          console.log('Sidebar: Updated role data from observable:', roleData);
        }
      });

    // Load initial role data if not already loaded
    const cachedRole = this.authService.getCurrentRole();
    const cachedPermissions = this.authService.getCurrentPermissions();
    
    if (cachedRole) {
      this.userRole = cachedRole;
      this.userPermissions = cachedPermissions;
      console.log('Sidebar: Using cached role data');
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

  hasPermission(permissions: string[]): boolean {
    if (!permissions || permissions.length === 0) return true;
    return permissions.some(permission => this.userPermissions.includes(permission));
  }

  isMenuItemActive(menuItem: MenuItem): boolean {
    if (menuItem.route) {
      // For exact matches, check if current route exactly matches
      if (this.currentRoute === menuItem.route) {
        return true;
      }
      // For partial matches, ensure it's not just a prefix
      if (this.currentRoute.startsWith(menuItem.route)) {
        // Check if the next character is a slash or end of string
        const nextChar = this.currentRoute.charAt(menuItem.route.length);
        return nextChar === '/' || nextChar === '' || nextChar === '?';
      }
      return false;
    }
    if (menuItem.children) {
      return menuItem.children.some(child => this.isMenuItemActive(child));
    }
    return false;
  }

  onMenuItemClick(menuItem: MenuItem): void {
    if (menuItem.route) {
      this.router.navigate([menuItem.route]);
    } else if (menuItem.children) {
      this.toggleSubmenu(menuItem.id);
    }
  }

  toggleSubmenu(menuId: string): void {
    if (this.expandedMenus.has(menuId)) {
      this.expandedMenus.delete(menuId);
    } else {
      this.expandedMenus.add(menuId);
    }
  }

  isSubmenuExpanded(menuId: string): boolean {
    return this.expandedMenus.has(menuId);
  }

  trackByMenuItemId(index: number, item: MenuItem): string {
    return item.id;
  }
}
