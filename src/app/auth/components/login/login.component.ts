/**
 * Login Component
 * 
 * Component for user login
 */

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService, LoginRequest } from '../../../core/auth.service';
import { take } from 'rxjs/operators';

@Component({
  selector: 'app-login',
  template: `
    <div class="card login-card">
        <div class="card-header text-center">
          <h4 class="card-title mb-1">Welcome Back</h4>
          <p class="card-subtitle">Sign in to your account</p>
        </div>
        
        <div class="card-body">
          <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="login-form">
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
                  placeholder="Enter your email"
                  autocomplete="email"
                  [class.is-invalid]="loginForm.get('email')?.invalid && loginForm.get('email')?.touched">
              </div>
              <div class="invalid-feedback" *ngIf="loginForm.get('email')?.hasError('required') && loginForm.get('email')?.touched">
                Email is required
              </div>
              <div class="invalid-feedback" *ngIf="loginForm.get('email')?.hasError('email') && loginForm.get('email')?.touched">
                Please enter a valid email
              </div>
            </div>

            <div class="mb-3">
              <label for="password" class="form-label">Password</label>
              <div class="input-group">
                <span class="input-group-text">
                  <i class="fas fa-lock"></i>
                </span>
                <input 
                  [type]="hidePassword ? 'password' : 'text'"
                  class="form-control"
                  id="password"
                  formControlName="password"
                  placeholder="Enter your password"
                  autocomplete="current-password"
                  [class.is-invalid]="loginForm.get('password')?.invalid && loginForm.get('password')?.touched">
                <button 
                  class="btn btn-outline-secondary" 
                  type="button"
                  (click)="hidePassword = !hidePassword">
                  <i class="fas" [class.fa-eye]="!hidePassword" [class.fa-eye-slash]="hidePassword"></i>
                </button>
              </div>
              <div class="invalid-feedback" *ngIf="loginForm.get('password')?.hasError('required') && loginForm.get('password')?.touched">
                Password is required
              </div>
            </div>

            <div class="mb-3 d-flex justify-content-between align-items-center">
              <div class="form-check">
                <input 
                  class="form-check-input" 
                  type="checkbox" 
                  id="rememberMe"
                  formControlName="rememberMe">
                <label class="form-check-label" for="rememberMe">
                  Remember me
                </label>
              </div>
              <a href="#" class="text-decoration-none" (click)="onForgotPassword($event)">
                Forgot password?
              </a>
            </div>

            <button 
              type="submit"
              class="btn btn-primary w-100 login-button"
              [disabled]="loginForm.invalid || isLoading">
              <span *ngIf="isLoading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              <span *ngIf="!isLoading">Sign In</span>
              <span *ngIf="isLoading">Signing In...</span>
            </button>
          </form>
        </div>
        
        <div class="card-footer text-center">
          <p class="mb-0">Don't have an account? 
            <a routerLink="/auth/register" class="text-decoration-none">Sign up here</a>
          </p>
        </div>
      </div>
  `,
  styles: [`
    .login-card {
      max-width: 400px;
      margin: 0 auto;
      border: none;
      box-shadow: 0 0.125rem 0.25rem rgba(0, 0, 0, 0.075);
    }

    .card-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
    }

    .card-title {
      font-size: 1.5rem;
      font-weight: 600;
    }

    .card-subtitle {
      font-size: 0.875rem;
      opacity: 0.9;
    }

    .login-button {
      height: 48px;
      font-size: 16px;
      font-weight: 500;
    }

    .input-group-text {
      background-color: #f8f9fa;
      border-color: #ced4da;
    }

    .form-control:focus {
      border-color: #667eea;
      box-shadow: 0 0 0 0.2rem rgba(102, 126, 234, 0.25);
    }

    .btn-outline-secondary:focus {
      box-shadow: 0 0 0 0.2rem rgba(108, 117, 125, 0.25);
    }

    .card-footer {
      background-color: #f8f9fa;
      border-top: 1px solid #dee2e6;
    }

    .card-footer a {
      color: #667eea;
      font-weight: 500;
    }

    .card-footer a:hover {
      color: #5a6fd8;
    }
  `]
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  hidePassword = true;
  isLoading = false;
  returnUrl = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      rememberMe: [false]
    });
  }

  ngOnInit(): void {
    // Get return URL from route parameters or default to '/builder'
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/builder';
  }

  onSubmit(): void {
    if (this.loginForm.valid) {
      this.isLoading = true;
      const loginData: LoginRequest = this.loginForm.value;

      this.authService.login(loginData).subscribe({
        next: (response) => {
          this.isLoading = false;
          console.log('Login response:', response);
          console.log('Login response data:', response.data);
          console.log('Login response user:', response.data?.user);
          console.log('Login response session:', response.data?.session);
          if (response.success) {
            // Show success message using Bootstrap alert
            this.showAlert('Login successful!', 'success');
            console.log('return url ', this.returnUrl);
            console.log('navigate to ', this.route.snapshot.queryParams['returnUrl']);
            
            // Wait for authentication state to be updated, then navigate
            setTimeout(() => {
              this.authService.isAuthenticated$.pipe(take(1)).subscribe(isAuthenticated => {
                console.log('Authentication state after login:', isAuthenticated);
                
                if (isAuthenticated) {
                  console.log('Attempting navigation to:', this.returnUrl);
                  console.log('Current URL before navigation:', this.router.url);
                  
                  this.router.navigate([this.returnUrl]).then(navigated => {
                    console.log('Navigation result:', navigated);
                    console.log('Current URL after navigation:', this.router.url);
                    
                    if (!navigated) {
                      console.error('Navigation failed to:', this.returnUrl);
                      // Try using window.location as a fallback
                      window.location.href = this.returnUrl;
                    }
                  }).catch(error => {
                    console.error('Navigation error:', error);
                    // Try using window.location as a fallback
                    window.location.href = this.returnUrl;
                  });
                } else {
                  console.error('User not authenticated after login');
                  this.showAlert('Authentication failed. Please try again.', 'danger');
                }
              });
            }, 200);
          } else {
            this.showAlert(response.message || 'Login failed', 'danger');
          }
        },
        error: (error) => {
          this.isLoading = false;
          console.error('Login error:', error);
          this.showAlert(
            error.error?.message || 'An error occurred during login', 
            'danger'
          );
        }
      });
    }
  }

  onForgotPassword(event: Event): void {
    event.preventDefault();
    // TODO: Implement forgot password functionality
    this.showAlert('Forgot password feature coming soon!', 'info');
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
