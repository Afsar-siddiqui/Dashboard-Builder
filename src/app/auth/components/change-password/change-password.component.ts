/**
 * Change Password Component
 * 
 * Component for changing user password
 */

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { AuthService } from '../../../core/auth.service';

@Component({
  selector: 'app-change-password',
  template: `
    <form [formGroup]="changePasswordForm" (ngSubmit)="onSubmit()" class="change-password-form">
      <div class="mb-3">
        <label for="currentPassword" class="form-label">Current Password</label>
        <div class="input-group">
          <span class="input-group-text">
            <i class="fas fa-lock"></i>
          </span>
          <input 
            [type]="hideCurrentPassword ? 'password' : 'text'"
            class="form-control"
            id="currentPassword"
            formControlName="currentPassword"
            placeholder="Enter your current password"
            autocomplete="current-password"
            [class.is-invalid]="changePasswordForm.get('currentPassword')?.invalid && changePasswordForm.get('currentPassword')?.touched">
          <button 
            class="btn btn-outline-secondary" 
            type="button"
            (click)="hideCurrentPassword = !hideCurrentPassword">
            <i class="fas" [class.fa-eye]="!hideCurrentPassword" [class.fa-eye-slash]="hideCurrentPassword"></i>
          </button>
        </div>
        <div class="invalid-feedback" *ngIf="changePasswordForm.get('currentPassword')?.hasError('required') && changePasswordForm.get('currentPassword')?.touched">
          Current password is required
        </div>
      </div>

      <div class="mb-3">
        <label for="newPassword" class="form-label">New Password</label>
        <div class="input-group">
          <span class="input-group-text">
            <i class="fas fa-lock"></i>
          </span>
          <input 
            [type]="hideNewPassword ? 'password' : 'text'"
            class="form-control"
            id="newPassword"
            formControlName="newPassword"
            placeholder="Enter your new password"
            autocomplete="new-password"
            [class.is-invalid]="changePasswordForm.get('newPassword')?.invalid && changePasswordForm.get('newPassword')?.touched">
          <button 
            class="btn btn-outline-secondary" 
            type="button"
            (click)="hideNewPassword = !hideNewPassword">
            <i class="fas" [class.fa-eye]="!hideNewPassword" [class.fa-eye-slash]="hideNewPassword"></i>
          </button>
        </div>
        <div class="invalid-feedback" *ngIf="changePasswordForm.get('newPassword')?.hasError('required') && changePasswordForm.get('newPassword')?.touched">
          New password is required
        </div>
        <div class="invalid-feedback" *ngIf="changePasswordForm.get('newPassword')?.hasError('minlength') && changePasswordForm.get('newPassword')?.touched">
          Password must be at least 8 characters
        </div>
      </div>

      <div class="mb-3">
        <label for="confirmPassword" class="form-label">Confirm New Password</label>
        <div class="input-group">
          <span class="input-group-text">
            <i class="fas fa-lock"></i>
          </span>
          <input 
            [type]="hideConfirmPassword ? 'password' : 'text'"
            class="form-control"
            id="confirmPassword"
            formControlName="confirmPassword"
            placeholder="Confirm your new password"
            autocomplete="new-password"
            [class.is-invalid]="changePasswordForm.get('confirmPassword')?.invalid && changePasswordForm.get('confirmPassword')?.touched">
          <button 
            class="btn btn-outline-secondary" 
            type="button"
            (click)="hideConfirmPassword = !hideConfirmPassword">
            <i class="fas" [class.fa-eye]="!hideConfirmPassword" [class.fa-eye-slash]="hideConfirmPassword"></i>
          </button>
        </div>
        <div class="invalid-feedback" *ngIf="changePasswordForm.get('confirmPassword')?.hasError('required') && changePasswordForm.get('confirmPassword')?.touched">
          Please confirm your new password
        </div>
        <div class="invalid-feedback" *ngIf="changePasswordForm.get('confirmPassword')?.hasError('passwordMismatch') && changePasswordForm.get('confirmPassword')?.touched">
          Passwords do not match
        </div>
      </div>

      <div class="password-requirements mb-3">
        <h6>Password Requirements:</h6>
        <ul class="list-unstyled">
          <li class="requirement-item" [class.valid]="changePasswordForm.get('newPassword')?.value?.length >= 8">
            <i class="fas" [class.fa-check]="changePasswordForm.get('newPassword')?.value?.length >= 8" [class.fa-times]="!(changePasswordForm.get('newPassword')?.value?.length >= 8)"></i>
            At least 8 characters long
          </li>
          <li class="requirement-item" [class.valid]="hasUppercase(changePasswordForm.get('newPassword')?.value)">
            <i class="fas" [class.fa-check]="hasUppercase(changePasswordForm.get('newPassword')?.value)" [class.fa-times]="!hasUppercase(changePasswordForm.get('newPassword')?.value)"></i>
            Contains uppercase letter
          </li>
          <li class="requirement-item" [class.valid]="hasLowercase(changePasswordForm.get('newPassword')?.value)">
            <i class="fas" [class.fa-check]="hasLowercase(changePasswordForm.get('newPassword')?.value)" [class.fa-times]="!hasLowercase(changePasswordForm.get('newPassword')?.value)"></i>
            Contains lowercase letter
          </li>
          <li class="requirement-item" [class.valid]="hasNumber(changePasswordForm.get('newPassword')?.value)">
            <i class="fas" [class.fa-check]="hasNumber(changePasswordForm.get('newPassword')?.value)" [class.fa-times]="!hasNumber(changePasswordForm.get('newPassword')?.value)"></i>
            Contains number
          </li>
        </ul>
      </div>

      <div class="d-flex gap-2">
        <button 
          type="submit"
          class="btn btn-primary"
          [disabled]="changePasswordForm.invalid || isChanging">
          <span *ngIf="isChanging" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
          <span *ngIf="!isChanging">Change Password</span>
          <span *ngIf="isChanging">Changing...</span>
        </button>
        <button 
          type="button"
          class="btn btn-outline-secondary"
          (click)="onCancel()"
          [disabled]="isChanging">
          Cancel
        </button>
      </div>
    </form>
  `,
  styles: [`
    .change-password-form {
      max-width: 100%;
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

    .password-requirements {
      padding: 1rem;
      background: #f8f9fa;
      border-radius: 0.5rem;
      border: 1px solid #e9ecef;
    }

    .password-requirements h6 {
      margin: 0 0 0.75rem 0;
      font-size: 0.875rem;
      color: #333;
      font-weight: 600;
    }

    .requirement-item {
      display: flex;
      align-items: center;
      margin-bottom: 0.5rem;
      font-size: 0.875rem;
      color: #6c757d;
    }

    .requirement-item i {
      margin-right: 0.5rem;
      width: 1rem;
    }

    .requirement-item.valid {
      color: #28a745;
    }

    .requirement-item.valid i {
      color: #28a745;
    }

    .requirement-item:not(.valid) i {
      color: #dc3545;
    }
  `]
})
export class ChangePasswordComponent implements OnInit {
  changePasswordForm: FormGroup;
  hideCurrentPassword = true;
  hideNewPassword = true;
  hideConfirmPassword = true;
  isChanging = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService
  ) {
    this.changePasswordForm = this.fb.group({
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  ngOnInit(): void {
    // Component initialization
  }

  passwordMatchValidator(control: AbstractControl): { [key: string]: any } | null {
    const newPassword = control.get('newPassword');
    const confirmPassword = control.get('confirmPassword');
    
    if (newPassword && confirmPassword && newPassword.value !== confirmPassword.value) {
      return { passwordMismatch: true };
    }
    return null;
  }

  hasUppercase(password: string): boolean {
    return /[A-Z]/.test(password || '');
  }

  hasLowercase(password: string): boolean {
    return /[a-z]/.test(password || '');
  }

  hasNumber(password: string): boolean {
    return /\d/.test(password || '');
  }

  onSubmit(): void {
    if (this.changePasswordForm.valid) {
      this.isChanging = true;
      const passwordData = {
        currentPassword: this.changePasswordForm.value.currentPassword,
        newPassword: this.changePasswordForm.value.newPassword,
        confirmPassword: this.changePasswordForm.value.confirmPassword
      };

      this.authService.changePassword(passwordData).subscribe({
        next: (response) => {
          this.isChanging = false;
          this.showAlert('Password changed successfully!', 'success');
          this.onCancel();
        },
        error: (error) => {
          this.isChanging = false;
          console.error('Change password error:', error);
          this.showAlert(
            error.error?.message || 'Failed to change password', 
            'danger'
          );
        }
      });
    }
  }

  onCancel(): void {
    // Close the modal
    const modal = (window as any).bootstrap.Modal.getInstance(document.getElementById('changePasswordModal'));
    if (modal) {
      modal.hide();
    }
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