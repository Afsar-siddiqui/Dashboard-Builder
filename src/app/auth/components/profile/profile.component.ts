/**
 * Profile Component
 * 
 * Component for user profile management
 */

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, User } from '../../../core/auth.service';
import { ChangePasswordComponent } from '../change-password/change-password.component';
import { SessionsComponent } from '../sessions/sessions.component';

@Component({
  selector: 'app-profile',
  template: `
    <div class="container-fluid py-4">
      <div class="row">
        <div class="col-12">
          <div class="card profile-header-card mb-4">
            <div class="card-body">
              <div class="d-flex align-items-center">
                <div class="profile-avatar me-4">
                  <i class="fas fa-user-circle"></i>
                </div>
                <div class="profile-info flex-grow-1">
                  <h1 class="profile-name mb-1">{{ currentUser?.firstName }} {{ currentUser?.lastName }}</h1>
                  <p class="profile-email text-muted mb-2">{{ currentUser?.email }}</p>
                  <div class="role-badge">
                    <i class="fas fa-shield-alt me-1"></i>
                    <span>{{ currentUser?.role | titlecase }}</span>
                  </div>
                </div>
                <div class="profile-actions">
                  <div class="dropdown">
                    <button class="btn btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown">
                      <i class="fas fa-ellipsis-v"></i>
                    </button>
                    <ul class="dropdown-menu">
                      <li><a class="dropdown-item" href="#" (click)="openChangePasswordModal($event)">
                        <i class="fas fa-lock me-2"></i>Change Password
                      </a></li>
                      <li><a class="dropdown-item" href="#" (click)="openSessionsModal($event)">
                        <i class="fas fa-desktop me-2"></i>Active Sessions
                      </a></li>
                      <li><hr class="dropdown-divider"></li>
                      <li><a class="dropdown-item text-danger" href="#" (click)="logout($event)">
                        <i class="fas fa-sign-out-alt me-2"></i>Sign Out
                      </a></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="row">
            <div class="col-12">
              <ul class="nav nav-tabs" id="profileTabs" role="tablist">
                <li class="nav-item" role="presentation">
                  <button class="nav-link active" id="profile-tab" data-bs-toggle="tab" data-bs-target="#profile" type="button" role="tab">
                    <i class="fas fa-user me-2"></i>Profile Information
                  </button>
                </li>
                <li class="nav-item" role="presentation">
                  <button class="nav-link" id="account-tab" data-bs-toggle="tab" data-bs-target="#account" type="button" role="tab">
                    <i class="fas fa-info-circle me-2"></i>Account Information
                  </button>
                </li>
                <li class="nav-item" role="presentation" *ngIf="canManageUsers">
                  <button class="nav-link" id="users-tab" data-bs-toggle="tab" data-bs-target="#users" type="button" role="tab">
                    <i class="fas fa-users me-2"></i>User Management
                  </button>
                </li>
              </ul>
              
              <div class="tab-content" id="profileTabsContent">
                <div class="tab-pane fade show active" id="profile" role="tabpanel">
                  <div class="card mt-3">
                    <div class="card-header">
                      <h5 class="card-title mb-1">Personal Information</h5>
                      <p class="card-subtitle text-muted">Update your personal details</p>
                    </div>
                    
                    <div class="card-body">
                      <form [formGroup]="profileForm" (ngSubmit)="updateProfile()" class="profile-form">
                        <div class="row mb-3">
                          <div class="col-md-6">
                            <label for="firstName" class="form-label">First Name</label>
                            <div class="input-group">
                              <span class="input-group-text">
                                <i class="fas fa-user"></i>
                              </span>
                              <input 
                                type="text" 
                                class="form-control"
                                id="firstName"
                                formControlName="firstName"
                                placeholder="First name"
                                [class.is-invalid]="profileForm.get('firstName')?.invalid && profileForm.get('firstName')?.touched">
                            </div>
                            <div class="invalid-feedback" *ngIf="profileForm.get('firstName')?.hasError('required') && profileForm.get('firstName')?.touched">
                              First name is required
                            </div>
                          </div>

                          <div class="col-md-6">
                            <label for="lastName" class="form-label">Last Name</label>
                            <div class="input-group">
                              <span class="input-group-text">
                                <i class="fas fa-user"></i>
                              </span>
                              <input 
                                type="text" 
                                class="form-control"
                                id="lastName"
                                formControlName="lastName"
                                placeholder="Last name"
                                [class.is-invalid]="profileForm.get('lastName')?.invalid && profileForm.get('lastName')?.touched">
                            </div>
                            <div class="invalid-feedback" *ngIf="profileForm.get('lastName')?.hasError('required') && profileForm.get('lastName')?.touched">
                              Last name is required
                            </div>
                          </div>
                        </div>

                        <div class="mb-3">
                          <label for="email" class="form-label">Email</label>
                          <div class="input-group">
                            <span class="input-group-text">
                              <i class="fas fa-envelope"></i>
                            </span>
                            <input 
                              type="email" 
                              class="form-control"
                              id="email"
                              formControlName="email"
                              placeholder="Email address"
                              [class.is-invalid]="profileForm.get('email')?.invalid && profileForm.get('email')?.touched">
                          </div>
                          <div class="invalid-feedback" *ngIf="profileForm.get('email')?.hasError('required') && profileForm.get('email')?.touched">
                            Email is required
                          </div>
                          <div class="invalid-feedback" *ngIf="profileForm.get('email')?.hasError('email') && profileForm.get('email')?.touched">
                            Please enter a valid email
                          </div>
                        </div>

                        <div class="d-flex gap-2">
                          <button 
                            type="submit"
                            class="btn btn-primary"
                            [disabled]="profileForm.invalid || isUpdating">
                            <span *ngIf="isUpdating" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                            <span *ngIf="!isUpdating">Update Profile</span>
                            <span *ngIf="isUpdating">Updating...</span>
                          </button>
                          <button 
                            type="button"
                            class="btn btn-outline-secondary"
                            (click)="resetForm()">
                            Cancel
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>

                <div class="tab-pane fade" id="account" role="tabpanel">
                  <div class="card mt-3">
                    <div class="card-header">
                      <h5 class="card-title mb-1">Account Details</h5>
                      <p class="card-subtitle text-muted">View your account information</p>
                    </div>
                    
                    <div class="card-body">
                      <div class="row">
                        <div class="col-md-6">
                          <div class="info-item mb-3">
                            <div class="d-flex align-items-center">
                              <div class="info-icon me-3">
                                <i class="fas fa-id-badge"></i>
                              </div>
                              <div class="info-content">
                                <label class="info-label">User ID</label>
                                <span class="info-value">{{ currentUser?.id }}</span>
                              </div>
                            </div>
                          </div>

                          <div class="info-item mb-3">
                            <div class="d-flex align-items-center">
                              <div class="info-icon me-3">
                                <i class="fas fa-shield-alt"></i>
                              </div>
                              <div class="info-content">
                                <label class="info-label">Role</label>
                                <span class="info-value">{{ currentUser?.role | titlecase }}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div class="col-md-6">
                          <div class="info-item mb-3">
                            <div class="d-flex align-items-center">
                              <div class="info-icon me-3">
                                <i class="fas fa-calendar-alt"></i>
                              </div>
                              <div class="info-content">
                                <label class="info-label">Member Since</label>
                                <span class="info-value">{{ currentUser?.createdAt | date:'medium' }}</span>
                              </div>
                            </div>
                          </div>

                          <div class="info-item mb-3" *ngIf="currentUser?.lastLoginAt">
                            <div class="d-flex align-items-center">
                              <div class="info-icon me-3">
                                <i class="fas fa-sign-in-alt"></i>
                              </div>
                              <div class="info-content">
                                <label class="info-label">Last Login</label>
                                <span class="info-value">{{ currentUser?.lastLoginAt | date:'medium' }}</span>
                              </div>
                            </div>
                          </div>

                          <div class="info-item mb-3">
                            <div class="d-flex align-items-center">
                              <div class="info-icon me-3">
                                <i class="fas fa-check-circle"></i>
                              </div>
                              <div class="info-content">
                                <label class="info-label">Account Status</label>
                                <span class="info-value" [class]="currentUser?.isActive ? 'text-success' : 'text-danger'">
                                  {{ currentUser?.isActive ? 'Active' : 'Inactive' }}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <!-- User Management Tab -->
                <div class="tab-pane fade" id="users" role="tabpanel" *ngIf="canManageUsers">
                  <div class="card mt-3">
                    <div class="card-header">
                      <h5 class="card-title mb-1">User Management</h5>
                      <p class="card-subtitle text-muted">Create and manage users with specific roles and permissions</p>
                    </div>
                    
                    <div class="card-body">
                      <div class="d-grid gap-2 d-md-flex justify-content-md-start mb-4">
                        <a routerLink="/auth/user-management" class="btn btn-primary">
                          <i class="fas fa-user-plus me-2"></i>
                          Create New User
                        </a>
                        <button class="btn btn-outline-secondary" (click)="refreshUsers()">
                          <i class="fas fa-sync-alt me-2"></i>
                          Refresh
                        </button>
                      </div>
                      
                      <div class="alert alert-info">
                        <i class="fas fa-info-circle me-2"></i>
                        <strong>User Management:</strong> Create users with specific roles and permissions. 
                        Only users with appropriate permissions can access this feature.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Change Password Modal -->
    <div class="modal fade" id="changePasswordModal" tabindex="-1" aria-labelledby="changePasswordModalLabel" aria-hidden="true">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="changePasswordModalLabel">Change Password</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <app-change-password></app-change-password>
          </div>
        </div>
      </div>
    </div>

    <!-- Sessions Modal -->
    <div class="modal fade" id="sessionsModal" tabindex="-1" aria-labelledby="sessionsModalLabel" aria-hidden="true">
      <div class="modal-dialog modal-lg">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="sessionsModalLabel">Active Sessions</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <app-sessions></app-sessions>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .profile-header-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
    }

    .profile-avatar {
      font-size: 4rem;
      color: rgba(255, 255, 255, 0.9);
    }

    .profile-name {
      font-size: 2rem;
      font-weight: 600;
      margin: 0;
    }

    .profile-email {
      font-size: 1.1rem;
      margin: 0;
    }

    .role-badge {
      display: inline-flex;
      align-items: center;
      background: rgba(255, 255, 255, 0.2);
      padding: 0.25rem 0.75rem;
      border-radius: 1rem;
      font-size: 0.875rem;
      font-weight: 500;
    }

    .info-item {
      padding: 1rem;
      background: #f8f9fa;
      border-radius: 0.5rem;
      border: 1px solid #e9ecef;
    }

    .info-icon {
      font-size: 1.5rem;
      color: #667eea;
      width: 2.5rem;
      text-align: center;
    }

    .info-label {
      font-size: 0.75rem;
      color: #6c757d;
      text-transform: uppercase;
      font-weight: 600;
      margin: 0;
      display: block;
    }

    .info-value {
      font-size: 1rem;
      color: #333;
      font-weight: 500;
      margin: 0;
      display: block;
    }

    .input-group-text {
      background-color: #f8f9fa;
      border-color: #ced4da;
    }

    .form-control:focus {
      border-color: #667eea;
      box-shadow: 0 0 0 0.2rem rgba(102, 126, 234, 0.25);
    }

    .nav-tabs .nav-link {
      color: #6c757d;
      border: none;
      border-bottom: 2px solid transparent;
    }

    .nav-tabs .nav-link.active {
      color: #667eea;
      border-bottom-color: #667eea;
      background: none;
    }

    .nav-tabs .nav-link:hover {
      border-color: transparent;
      border-bottom-color: #dee2e6;
    }

    .dropdown-menu {
      border: none;
      box-shadow: 0 0.125rem 0.25rem rgba(0, 0, 0, 0.075);
    }

    .dropdown-item {
      padding: 0.5rem 1rem;
    }

    .dropdown-item:hover {
      background-color: #f8f9fa;
    }

    .dropdown-item.text-danger:hover {
      background-color: #f8d7da;
      color: #721c24 !important;
    }

    @media (max-width: 768px) {
      .profile-header-card .d-flex {
        flex-direction: column;
        text-align: center;
      }

      .profile-avatar {
        margin-bottom: 1rem;
      }

      .profile-actions {
        margin-top: 1rem;
      }
    }
  `]
})
export class ProfileComponent implements OnInit {
  profileForm: FormGroup;
  currentUser: User | null = null;
  isUpdating = false;
  canManageUsers = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.profileForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]]
    });
  }

  ngOnInit(): void {
    this.loadUserProfile();
    this.checkUserManagementPermissions();
  }

  loadUserProfile(): void {
    this.currentUser = this.authService.getCurrentUser();
    console.log('loadUserProfile', this.currentUser);
    if (this.currentUser) {
      this.profileForm.patchValue({
        firstName: this.currentUser.firstName,
        lastName: this.currentUser.lastName,
        email: this.currentUser.email
      });
    }
  }

  updateProfile(): void {
    if (this.profileForm.valid) {
      this.isUpdating = true;
      const profileData = this.profileForm.value;

      this.authService.updateProfile(profileData).subscribe({
        next: (response) => {
          this.isUpdating = false;
          if (response.success) {
            this.currentUser = response.data;
            this.showAlert('Profile updated successfully!', 'success');
          } else {
            this.showAlert('Failed to update profile', 'danger');
          }
        },
        error: (error) => {
          this.isUpdating = false;
          console.error('Update profile error:', error);
          this.showAlert(
            error.error?.message || 'An error occurred while updating profile', 
            'danger'
          );
        }
      });
    }
  }

  resetForm(): void {
    this.loadUserProfile();
  }

  openChangePasswordModal(event: Event): void {
    event.preventDefault();
    const modal = new (window as any).bootstrap.Modal(document.getElementById('changePasswordModal'));
    modal.show();
  }

  openSessionsModal(event: Event): void {
    event.preventDefault();
    const modal = new (window as any).bootstrap.Modal(document.getElementById('sessionsModal'));
    modal.show();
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

  checkUserManagementPermissions(): void {
    // Check if user has permission to manage users
    this.authService.getUserRole().subscribe({
      next: (response) => {
        if (response.success) {
          const permissions = response.data.permissions;
          this.canManageUsers = permissions.includes('user.create') || 
                               permissions.includes('user.manage_roles') ||
                               permissions.includes('system.admin');
        }
      },
      error: (error) => {
        console.error('Error checking user management permissions:', error);
        this.canManageUsers = false;
      }
    });
  }

  refreshUsers(): void {
    // This could be used to refresh a user list if we add one later
    console.log('Refreshing users...');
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