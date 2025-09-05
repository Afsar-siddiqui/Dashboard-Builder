/**
 * Authentication Routes
 * 
 * Routes for authentication, registration, and profile management
 */

import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { GuestGuard } from './guards/guest.guard';
import { PermissionGuard } from './guards/permission.guard';
import { AuthLayoutComponent } from './components/auth-layout/auth-layout.component';
import { ProfileComponent } from './components/profile/profile.component';
import { LoginComponent } from './components/login/login.component';
import { RegisterComponent } from './components/register/register.component';
import { UserManagementComponent } from './components/user-management/user-management.component';

export const authRoutes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: AuthLayoutComponent,
    children: [
      {
        path: '',
        component: LoginComponent
      }
    ]
  },
  {
    path: 'register',
    component: AuthLayoutComponent,
    children: [
      {
        path: '',
        component: RegisterComponent,
        canActivate: [GuestGuard]
      }
    ]
  },
  {
    path: 'profile',
    component: ProfileComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'user-management',
    component: UserManagementComponent,
    /* canActivate: [AuthGuard, PermissionGuard],
    data: {
      permissions: ['user.create', 'user.manage_roles', 'system.admin'],
      requireAll: false
    } */
  }
];
