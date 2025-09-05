/**
 * Register Component
 * 
 * Component for user registration
 */

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, RegisterRequest } from '../../../core/auth.service';

@Component({
  selector: 'app-register',
  template: `
    <div class="card register-card">
        <div class="card-header text-center">
          <h4 class="card-title mb-1">Create Account</h4>
          <p class="card-subtitle">Join Dashboard Builder today</p>
        </div>
        
        <div class="card-body">
          <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="register-form">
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
                    autocomplete="given-name"
                    [class.is-invalid]="registerForm.get('firstName')?.invalid && registerForm.get('firstName')?.touched">
                </div>
                <div class="invalid-feedback" *ngIf="registerForm.get('firstName')?.hasError('required') && registerForm.get('firstName')?.touched">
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
                    autocomplete="family-name"
                    [class.is-invalid]="registerForm.get('lastName')?.invalid && registerForm.get('lastName')?.touched">
                </div>
                <div class="invalid-feedback" *ngIf="registerForm.get('lastName')?.hasError('required') && registerForm.get('lastName')?.touched">
                  Last name is required
                </div>
              </div>
            </div>

            <div class="mb-3">
                <label for="username" class="form-label">Username</label>
                <div class="input-group">
                  <span class="input-group-text">
                    <i class="fas fa-user"></i>
                  </span>
                  <input type="text" class="form-control" id="username" formControlName="username" placeholder="Username" autocomplete="username" [class.is-invalid]="registerForm.get('username')?.invalid && registerForm.get('username')?.touched">
                </div>
                <div class="invalid-feedback" *ngIf="registerForm.get('username')?.hasError('required') && registerForm.get('username')?.touched">
                  Username is required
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
                  placeholder="Enter your email"
                  autocomplete="email"
                  [class.is-invalid]="registerForm.get('email')?.invalid && registerForm.get('email')?.touched">
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('email')?.hasError('required') && registerForm.get('email')?.touched">
                Email is required
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('email')?.hasError('email') && registerForm.get('email')?.touched">
                Please enter a valid email
              </div>
            </div>

            <div class="mb-3">
              <label for="organizationName" class="form-label">Organization Name (Optional)</label>
              <div class="input-group">
                <span class="input-group-text">
                  <i class="fas fa-building"></i>
                </span>
                <input 
                  type="text" 
                  class="form-control"
                  id="organizationName"
                  formControlName="organizationName"
                  placeholder="Your organization name">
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
                  placeholder="Create a password"
                  autocomplete="new-password"
                  [class.is-invalid]="registerForm.get('password')?.invalid && registerForm.get('password')?.touched">
                <button 
                  class="btn btn-outline-secondary" 
                  type="button"
                  (click)="hidePassword = !hidePassword">
                  <i class="fas" [class.fa-eye]="!hidePassword" [class.fa-eye-slash]="hidePassword"></i>
                </button>
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('password')?.hasError('required') && registerForm.get('password')?.touched">
                Password is required
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('password')?.hasError('minlength') && registerForm.get('password')?.touched">
                Password must be at least 8 characters
              </div>
            </div>

            <div class="mb-3">
              <label for="confirmPassword" class="form-label">Confirm Password</label>
              <div class="input-group">
                <span class="input-group-text">
                  <i class="fas fa-lock"></i>
                </span>
                <input 
                  [type]="hideConfirmPassword ? 'password' : 'text'"
                  class="form-control"
                  id="confirmPassword"
                  formControlName="confirmPassword"
                  placeholder="Confirm your password"
                  autocomplete="new-password"
                  [class.is-invalid]="registerForm.get('confirmPassword')?.invalid && registerForm.get('confirmPassword')?.touched">
                <button 
                  class="btn btn-outline-secondary" 
                  type="button"
                  (click)="hideConfirmPassword = !hideConfirmPassword">
                  <i class="fas" [class.fa-eye]="!hideConfirmPassword" [class.fa-eye-slash]="hideConfirmPassword"></i>
                </button>
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('confirmPassword')?.hasError('required') && registerForm.get('confirmPassword')?.touched">
                Please confirm your password
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('confirmPassword')?.hasError('passwordMismatch') && registerForm.get('confirmPassword')?.touched">
                Passwords do not match
              </div>
            </div>

            <div class="mb-3">
              <div class="form-check">
                <input 
                  class="form-check-input" 
                  type="checkbox" 
                  id="agreeToTerms"
                  formControlName="agreeToTerms"
                  [class.is-invalid]="registerForm.get('agreeToTerms')?.invalid && registerForm.get('agreeToTerms')?.touched">
                <label class="form-check-label" for="agreeToTerms">
                  I agree to the 
                  <a href="#" (click)="onTermsClick($event)" class="text-decoration-none">Terms of Service</a> 
                  and 
                  <a href="#" (click)="onPrivacyClick($event)" class="text-decoration-none">Privacy Policy</a>
                </label>
              </div>
              <div class="invalid-feedback" *ngIf="registerForm.get('agreeToTerms')?.hasError('required') && registerForm.get('agreeToTerms')?.touched">
                You must agree to the terms and conditions
              </div>
            </div>

            <button 
              type="submit"
              class="btn btn-primary w-100 register-button"
              [disabled]="registerForm.invalid || isLoading">
              <span *ngIf="isLoading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              <span *ngIf="!isLoading">Create Account</span>
              <span *ngIf="isLoading">Creating Account...</span>
            </button>
          </form>
        </div>
        
        <div class="card-footer text-center">
          <p class="mb-0">Already have an account? 
            <a routerLink="/auth/login" class="text-decoration-none">Sign in here</a>
          </p>
        </div>
      </div>
  `,
  styles: [`
    .register-card {
      max-width: 500px;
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

    .register-button {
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

    .form-check-label a {
      color: #667eea;
    }

    .form-check-label a:hover {
      color: #5a6fd8;
    }
  `]
})
export class RegisterComponent implements OnInit {
  registerForm: FormGroup;
  hidePassword = true;
  hideConfirmPassword = true;
  isLoading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.registerForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      username: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      organizationName: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
      agreeToTerms: [false, [Validators.requiredTrue]]
    }, { validators: this.passwordMatchValidator });
  }

  ngOnInit(): void {
    // Component initialization
  }

  passwordMatchValidator(control: AbstractControl): { [key: string]: any } | null {
    const password = control.get('password');
    const confirmPassword = control.get('confirmPassword');
    
    if (password && confirmPassword && password.value !== confirmPassword.value) {
      return { passwordMismatch: true };
    }
    return null;
  }

  onSubmit(): void {
    if (this.registerForm.valid) {
      this.isLoading = true;
      const registerData: RegisterRequest = {
        username: this.registerForm.value.username,
        firstName: this.registerForm.value.firstName,
        lastName: this.registerForm.value.lastName,
        email: this.registerForm.value.email,
        organizationName: this.registerForm.value.organizationName,
        password: this.registerForm.value.password,
        confirmPassword: this.registerForm.value.confirmPassword
      };

      this.authService.register(registerData).subscribe({
        next: (response) => {
          this.isLoading = false;
          if (response.success) {
            this.showAlert('Registration successful! Welcome to Dashboard Builder!', 'success');
            this.router.navigate(['/builder']);
          } else {
            this.showAlert(response.message || 'Registration failed', 'danger');
          }
        },
        error: (error) => {
          this.isLoading = false;
          console.error('Registration error:', error);
          this.showAlert(
            error.error?.message || 'An error occurred during registration', 
            'danger'
          );
        }
      });
    }
  }

  onTermsClick(event: Event): void {
    event.preventDefault();
    // TODO: Open terms of service modal or navigate to terms page
    this.showAlert('Terms of Service - Coming soon!', 'info');
  }

  onPrivacyClick(event: Event): void {
    event.preventDefault();
    // TODO: Open privacy policy modal or navigate to privacy page
    this.showAlert('Privacy Policy - Coming soon!', 'info');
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
