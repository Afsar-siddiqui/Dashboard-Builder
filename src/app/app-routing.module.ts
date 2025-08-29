import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'builder' },
  {
    path: 'builder',
    loadChildren: () => import('./builder/builder.module').then(m => m.BuilderModule)
  },
  {
    path: 'viewer',
    loadChildren: () => import('./viewer/viewer.module').then(m => m.ViewerModule)
  },
  { path: '**', redirectTo: 'builder' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}

