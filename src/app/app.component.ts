import { Component } from '@angular/core';
import { DashboardStateService } from './core/dashboard-state.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'dashboard';

  constructor(private readonly dashboardState: DashboardStateService) {}

  newDashboard(): void {
    this.dashboardState.reset();
  }

  saveDashboard(): void {
    this.dashboardState.saveToLocalStorage();
  }
}
