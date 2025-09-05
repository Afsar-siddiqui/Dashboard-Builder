/**
 * Permission Directive
 * 
 * Directive to show/hide elements based on user permissions
 */

import { Directive, Input, TemplateRef, ViewContainerRef, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { PermissionService } from '../../core/permission.service';

@Directive({
  selector: '[appPermission]'
})
export class PermissionDirective implements OnInit, OnDestroy {
  @Input() appPermission: string | string[] = '';
  @Input() appPermissionRequireAll: boolean = false;
  @Input() appPermissionInverse: boolean = false;

  private subscription: Subscription = new Subscription();
  private hasView = false;

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef,
    private permissionService: PermissionService
  ) {}

  ngOnInit(): void {
    this.checkPermission();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  private checkPermission(): void {
    if (!this.appPermission) {
      this.showElement();
      return;
    }

    const permissions = Array.isArray(this.appPermission) ? this.appPermission : [this.appPermission];
    
    let permissionCheck$;
    if (this.appPermissionRequireAll) {
      permissionCheck$ = this.permissionService.hasAllPermissions(permissions);
    } else {
      permissionCheck$ = this.permissionService.hasAnyPermission(permissions);
    }

    this.subscription.add(
      permissionCheck$.subscribe(hasPermission => {
        const shouldShow = this.appPermissionInverse ? !hasPermission : hasPermission;
        
        if (shouldShow && !this.hasView) {
          this.showElement();
        } else if (!shouldShow && this.hasView) {
          this.hideElement();
        }
      })
    );
  }

  private showElement(): void {
    this.viewContainer.createEmbeddedView(this.templateRef);
    this.hasView = true;
  }

  private hideElement(): void {
    this.viewContainer.clear();
    this.hasView = false;
  }
}
