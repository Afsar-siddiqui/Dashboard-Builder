import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DashboardViewerComponent } from './dashboard-viewer/dashboard-viewer.component';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';

const routes: Routes = [
  { 
    path: '', 
    component: DashboardViewerComponent,
    canActivate: [AuthGuard, PermissionGuard],
    data: {
      permissions: ['dashboard.read'],
      requireAll: false
    }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ViewerRoutingModule { }
