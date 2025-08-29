import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ViewerRoutingModule } from './viewer-routing.module';
import { DashboardViewerComponent } from './dashboard-viewer/dashboard-viewer.component';


@NgModule({
  declarations: [
    DashboardViewerComponent
  ],
  imports: [
    CommonModule,
    ViewerRoutingModule
  ]
})
export class ViewerModule { }
