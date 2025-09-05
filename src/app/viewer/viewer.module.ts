import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ViewerRoutingModule } from './viewer-routing.module';
import { DashboardViewerComponent } from './dashboard-viewer/dashboard-viewer.component';
import { AuthService } from '../core/auth.service';
import { PermissionService } from '../core/permission.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';


@NgModule({
  declarations: [
    DashboardViewerComponent
  ],
  imports: [
    CommonModule,
    ViewerRoutingModule
  ],
  providers: [
    AuthService,
    PermissionService,
    AuthGuard,
    PermissionGuard
  ]
})
export class ViewerModule { }
