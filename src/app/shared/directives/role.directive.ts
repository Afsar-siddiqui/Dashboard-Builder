/**
 * Role Directive
 * 
 * Directive to show/hide elements based on user roles
 */

import { Directive, Input, TemplateRef, ViewContainerRef, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { PermissionService } from '../../core/permission.service';

@Directive({
  selector: '[appRole]'
})
export class RoleDirective implements OnInit, OnDestroy {
  @Input() appRole: string | string[] = '';
  @Input() appRoleRequireAll: boolean = false;
  @Input() appRoleInverse: boolean = false;

  private subscription: Subscription = new Subscription();
  private hasView = false;

  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef,
    private permissionService: PermissionService
  ) {}

  ngOnInit(): void {
    this.checkRole();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  private checkRole(): void {
    if (!this.appRole) {
      this.showElement();
      return;
    }

    const roles = Array.isArray(this.appRole) ? this.appRole : [this.appRole];
    
    let roleCheck$;
    if (this.appRoleRequireAll) {
      roleCheck$ = this.permissionService.hasAllRoles(roles);
    } else {
      roleCheck$ = this.permissionService.hasAnyRole(roles);
    }

    this.subscription.add(
      roleCheck$.subscribe(hasRole => {
        const shouldShow = this.appRoleInverse ? !hasRole : hasRole;
        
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
