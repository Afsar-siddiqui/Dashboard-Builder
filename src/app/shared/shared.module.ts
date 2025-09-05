/**
 * Shared Module
 * 
 * Module for shared components and services
 */

import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

// Components
import { UserMenuComponent } from './components/user-menu/user-menu.component';
import { MainLayoutComponent } from './components/layout/main-layout.component';
import { TopbarComponent } from './components/topbar/topbar.component';

// Directives
import { PermissionDirective } from './directives/permission.directive';
import { RoleDirective } from './directives/role.directive';
import { SidebarComponent } from './components/sidebar/sidebar.component';

@NgModule({
  declarations: [
    UserMenuComponent,
    MainLayoutComponent,
    SidebarComponent,
    TopbarComponent,
    PermissionDirective,
    RoleDirective
  ],
  imports: [
    CommonModule,
    RouterModule,
    FormsModule
  ],
  exports: [
    UserMenuComponent,
    MainLayoutComponent,
    SidebarComponent,
    TopbarComponent,
    PermissionDirective,
    RoleDirective
  ]
})
export class SharedModule { }
