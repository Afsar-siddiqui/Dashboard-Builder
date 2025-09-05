/**
 * User Menu Component
 * 
 * Component for user menu in the application header
 */

import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, User } from '../../../core/auth.service';

@Component({
  selector: 'app-user-menu',
  template: `
    <div class="user-menu">
      <div class="dropdown">
        <button class="btn btn-outline-light dropdown-toggle user-button" type="button" data-bs-toggle="dropdown" aria-expanded="false">
          <div class="user-avatar me-2">
            <i class="fas fa-user-circle"></i>
          </div>
          <span class="user-name" *ngIf="currentUser">
            {{ currentUser.firstName }} {{ currentUser.lastName }}
          </span>
        </button>
        
        <ul class="dropdown-menu dropdown-menu-end user-dropdown">
          <li class="dropdown-header">
            <div class="d-flex align-items-center">
              <div class="user-avatar-large me-3">
                <i class="fas fa-user-circle"></i>
              </div>
              <div class="user-details">
                <h6 class="mb-1">{{ currentUser?.firstName }} {{ currentUser?.lastName }}</h6>
                <p class="text-muted mb-1">{{ currentUser?.email }}</p>
                <span class="badge bg-primary">{{ currentUser?.role | titlecase }}</span>
              </div>
            </div>
          </li>
          <li><hr class="dropdown-divider"></li>
          <li>
            <a class="dropdown-item" (click)="goToProfile($event)">
              <i class="fas fa-user me-2"></i>Profile
            </a>
          </li>
          <li>
            <a class="dropdown-item" href="#" (click)="goToSettings($event)">
              <i class="fas fa-cog me-2"></i>Settings
            </a>
          </li>
          <li><hr class="dropdown-divider"></li>
          <li>
            <a class="dropdown-item text-danger" href="#" (click)="logout($event)">
              <i class="fas fa-sign-out-alt me-2"></i>Sign Out
            </a>
          </li>
        </ul>
      </div>
    </div>
  `,
  styles: [`
    .user-menu {
      display: flex;
      align-items: center;
    }

    .user-button {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      border-radius: 1.5rem;
      background: rgba(255, 255, 255, 0.1);
      color: white;
      border: 1px solid rgba(255, 255, 255, 0.2);
      transition: all 0.2s ease;
    }

    .user-button:hover {
      background: rgba(255, 255, 255, 0.2);
      border-color: rgba(255, 255, 255, 0.3);
      color: white;
    }

    .user-button:focus {
      box-shadow: 0 0 0 0.2rem rgba(255, 255, 255, 0.25);
    }

    .user-avatar {
      display: flex;
      align-items: center;
    }

    .user-avatar i {
      font-size: 1.5rem;
    }

    .user-name {
      font-size: 0.875rem;
      font-weight: 500;
      max-width: 120px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .user-dropdown {
      min-width: 280px;
      border: none;
      box-shadow: 0 0.125rem 0.25rem rgba(0, 0, 0, 0.075);
    }

    .dropdown-header {
      padding: 1rem;
      background: #f8f9fa;
      border-bottom: 1px solid #dee2e6;
    }

    .user-avatar-large {
      display: flex;
      align-items: center;
    }

    .user-avatar-large i {
      font-size: 3rem;
      color: #667eea;
    }

    .user-details h6 {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      color: #333;
    }

    .user-details p {
      margin: 0;
      font-size: 0.875rem;
      color: #6c757d;
    }

    .dropdown-item {
      display: flex;
      align-items: center;
      padding: 0.5rem 1rem;
      color: #333;
      text-decoration: none;
    }

    .dropdown-item:hover {
      background-color: #f8f9fa;
      color: #333;
    }

    .dropdown-item.text-danger:hover {
      background-color: #f8d7da;
      color: #721c24 !important;
    }

    .dropdown-item i {
      width: 1rem;
      text-align: center;
    }

    .dropdown-divider {
      margin: 0.5rem 0;
    }

    @media (max-width: 768px) {
      .user-name {
        display: none;
      }

      .user-button {
        padding: 0.5rem;
      }

      .user-dropdown {
        min-width: 250px;
      }
    }
  `]
})
export class UserMenuComponent implements OnInit {
  currentUser: User | null = null;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
    });
  }

  goToProfile(event: Event): void {
    event.preventDefault();
    this.router.navigate(['/auth/profile']);
  }

  goToSettings(event: Event): void {
    event.preventDefault();
    // TODO: Navigate to settings page when implemented
    this.showAlert('Settings page coming soon!', 'info');
  }

  logout(event: Event): void {
    event.preventDefault();
    this.authService.logout().subscribe({
      next: () => {
        this.showAlert('Logged out successfully!', 'success');
      },
      error: (error) => {
        console.error('Logout error:', error);
        // Even if logout fails on server, user is logged out locally
        this.showAlert('Logged out successfully!', 'success');
      }
    });
  }

  private showAlert(message: string, type: 'success' | 'danger' | 'info'): void {
    // Create Bootstrap alert
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
    alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alertDiv.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      if (alertDiv.parentNode) {
        alertDiv.parentNode.removeChild(alertDiv);
      }
    }, 5000);
  }
}