import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ShellComponent } from './shell/shell.component';
import { DashboardManagementComponent } from './dashboard-management/dashboard-management.component';
import { DataManagementComponent } from './components/data-management/data-management.component';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';

const routes: Routes = [
  { 
    path: '', 
    component: ShellComponent,
    canActivate: [AuthGuard, PermissionGuard],
    data: {
      permissions: ['dashboard.read'],
      requireAll: false
    }
  },
  {
    path: 'dashboards',
    component: DashboardManagementComponent,
    canActivate: [AuthGuard, PermissionGuard],
    data: {
      permissions: ['dashboard.read'],
      requireAll: false
    }
  },
  {
    path: 'data-management',
    component: DataManagementComponent,
    canActivate: [AuthGuard, PermissionGuard],
    data: {
      permissions: ['datasource.read'],
      requireAll: false
    }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class BuilderRoutingModule { }
