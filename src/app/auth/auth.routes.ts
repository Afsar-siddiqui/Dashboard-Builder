/**
 * Authentication Routes
 * 
 * Routes for authentication, registration, and profile management
 */

import { Routes } from '@angular/router';
import { GuestGuard } from './guards/guest.guard';
import { AuthLayoutComponent } from './components/auth-layout/auth-layout.component';
import { LoginComponent } from './components/login/login.component';
import { RegisterComponent } from './components/register/register.component';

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
];
