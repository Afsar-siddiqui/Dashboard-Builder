/**
 * Authentication Module
 * 
 * Module for user authentication, registration, and profile management
 */

import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

// Components
import { LoginComponent } from './components/login/login.component';
import { RegisterComponent } from './components/register/register.component';
import { ProfileComponent } from './components/profile/profile.component';
import { AuthLayoutComponent } from './components/auth-layout/auth-layout.component';
import { ChangePasswordComponent } from './components/change-password/change-password.component';
import { SessionsComponent } from './components/sessions/sessions.component';

// Services
import { AuthService } from '../core/auth.service';

// Guards
import { AuthGuard } from './guards/auth.guard';
import { GuestGuard } from './guards/guest.guard';
import { RoleGuard } from './guards/role.guard';
import { PermissionGuard } from './guards/permission.guard';

// Routes
import { authRoutes } from './auth.routes';
import { UserManagementComponent } from './components/user-management/user-management.component';

@NgModule({
  declarations: [
    LoginComponent,
    RegisterComponent,
    ProfileComponent,
    ChangePasswordComponent,
    SessionsComponent,
    UserManagementComponent,
    AuthLayoutComponent
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterModule.forChild(authRoutes)
  ],
  providers: [
    AuthService,
    AuthGuard,
    GuestGuard,
    RoleGuard,
    PermissionGuard
  ]
})
export class AuthModule { }
