import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface LayoutState {
  sidebarCollapsed: boolean;
  sidebarMobileOpen: boolean;
  currentRoute: string;
  pageTitle: string;
}

@Injectable({
  providedIn: 'root'
})
export class LayoutService {
  private layoutState$ = new BehaviorSubject<LayoutState>({
    sidebarCollapsed: false,
    sidebarMobileOpen: false,
    currentRoute: '',
    pageTitle: 'Dashboard Builder'
  });

  constructor() {
    // Initialize based on screen size
    this.initializeLayout();
  }

  private initializeLayout(): void {
    const isMobile = window.innerWidth < 1024;
    this.updateLayoutState({
      sidebarCollapsed: isMobile,
      sidebarMobileOpen: false
    });
  }

  getLayoutState(): Observable<LayoutState> {
    return this.layoutState$.asObservable();
  }

  getCurrentLayoutState(): LayoutState {
    return this.layoutState$.value;
  }

  updateLayoutState(updates: Partial<LayoutState>): void {
    const currentState = this.layoutState$.value;
    this.layoutState$.next({ ...currentState, ...updates });
  }

  toggleSidebar(): void {
    const currentState = this.layoutState$.value;
    this.updateLayoutState({
      sidebarCollapsed: !currentState.sidebarCollapsed
    });
  }

  toggleMobileSidebar(): void {
    const currentState = this.layoutState$.value;
    this.updateLayoutState({
      sidebarMobileOpen: !currentState.sidebarMobileOpen
    });
  }

  closeMobileSidebar(): void {
    this.updateLayoutState({
      sidebarMobileOpen: false
    });
  }

  setPageTitle(title: string): void {
    this.updateLayoutState({
      pageTitle: title
    });
  }

  setCurrentRoute(route: string): void {
    this.updateLayoutState({
      currentRoute: route
    });
  }

  onResize(width: number): void {
    const isMobile = width < 1024;
    this.updateLayoutState({
      sidebarCollapsed: isMobile,
      sidebarMobileOpen: isMobile ? false : this.layoutState$.value.sidebarMobileOpen
    });
  }
}
