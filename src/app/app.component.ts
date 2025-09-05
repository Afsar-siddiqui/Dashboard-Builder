import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { AppInitService } from './core/app-init.service';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'dashboard';
  isInitialized = false;
  showMainLayout = false;
  private hasInitialized = false;
  private destroy$ = new Subject<void>();

  constructor(
    private readonly appInitService: AppInitService,
    private readonly authService: AuthService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    // Only initialize once
    if (!this.hasInitialized) {
      this.initializeApp();
      this.setupRouteTracking();
      this.hasInitialized = true;
    } else {
      // If already initialized, just set the flag
      this.isInitialized = true;
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeApp(): void {
    this.appInitService.init().subscribe(
      (isAuthenticated) => {
        this.isInitialized = true;
        this.updateLayoutVisibility();
        console.log('App initialized. User authenticated:', isAuthenticated);
      },
      (error) => {
        console.error('App initialization failed:', error);
        this.isInitialized = true;
        this.updateLayoutVisibility();
      }
    );
  }

  private setupRouteTracking(): void {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: NavigationEnd) => {
        this.updateLayoutVisibility();
      });
  }

  private updateLayoutVisibility(): void {
    const currentUrl = this.router.url;
    const isAuthRoute = currentUrl.startsWith('/auth');
    const isAuthenticated = this.authService.isAuthenticated();
    
    // Show main layout only for authenticated users on non-auth routes
    this.showMainLayout = isAuthenticated && !isAuthRoute;
  }

}
