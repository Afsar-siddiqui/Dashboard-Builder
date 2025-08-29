import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DashboardViewerComponent } from './dashboard-viewer/dashboard-viewer.component';

const routes: Routes = [
  { path: '', component: DashboardViewerComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ViewerRoutingModule { }
