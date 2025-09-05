/**
 * Sessions Component
 * 
 * Component for managing user sessions
 */

import { Component, OnInit } from '@angular/core';
import { AuthService, Session } from '../../../core/auth.service';

@Component({
  selector: 'app-sessions',
  template: `
    <div class="sessions-container">
      <div class="sessions-info mb-3">
        <p class="text-muted">Manage your active sessions across different devices and browsers.</p>
      </div>

      <div class="sessions-list" *ngIf="sessions.length > 0; else noSessions">
        <div class="card session-item mb-3" 
             *ngFor="let session of sessions" 
             [class.border-success]="session.id === currentSessionId">
          <div class="card-body">
            <div class="d-flex align-items-center">
              <div class="device-icon me-3">
                <i class="fas" [class]="getDeviceIcon(session.deviceInfo)"></i>
              </div>
              <div class="session-details flex-grow-1">
                <h6 class="session-title mb-1">{{ getDeviceName(session.deviceInfo) }}</h6>
                <p class="session-meta text-muted mb-0">
                  <span class="ip-address">{{ session.ipAddress }}</span>
                  <span class="separator mx-2">•</span>
                  <span class="last-activity">{{ session.lastActivityAt | date:'short' }}</span>
                </p>
              </div>
              <div class="session-status">
                <span class="badge" 
                      [class.bg-success]="session.isActive"
                      [class.bg-secondary]="!session.isActive">
                  {{ session.isActive ? 'Active' : 'Inactive' }}
                </span>
                <span class="badge bg-primary ms-1" *ngIf="session.id === currentSessionId">
                  Current
                </span>
              </div>
            </div>
            
            <div class="session-actions mt-3" *ngIf="session.id !== currentSessionId">
              <button 
                class="btn btn-outline-danger btn-sm"
                (click)="revokeSession(session.id)"
                [disabled]="isRevoking">
                <i class="fas fa-sign-out-alt me-1"></i>
                Revoke
              </button>
            </div>
          </div>
        </div>
      </div>

      <ng-template #noSessions>
        <div class="text-center py-5">
          <i class="fas fa-desktop text-muted" style="font-size: 4rem;"></i>
          <h4 class="mt-3 text-muted">No Active Sessions</h4>
          <p class="text-muted">You don't have any active sessions at the moment.</p>
        </div>
      </ng-template>

      <div class="d-flex justify-content-between mt-4" *ngIf="sessions.length > 1">
        <button 
          class="btn btn-outline-secondary"
          (click)="onClose()">
          Close
        </button>
        <button 
          class="btn btn-danger"
          (click)="revokeAllSessions()"
          [disabled]="isRevoking">
          <i class="fas fa-sign-out-alt me-1"></i>
          Revoke All Other Sessions
        </button>
      </div>
    </div>
  `,
  styles: [`
    .sessions-container {
      max-width: 100%;
    }

    .sessions-info {
      padding: 1rem;
      background: #f8f9fa;
      border-radius: 0.5rem;
      border: 1px solid #e9ecef;
    }

    .sessions-info p {
      margin: 0;
      font-size: 0.875rem;
    }

    .session-item {
      border: 1px solid #e9ecef;
      transition: all 0.2s ease;
    }

    .session-item:hover {
      border-color: #667eea;
      box-shadow: 0 0.125rem 0.25rem rgba(102, 126, 234, 0.1);
    }

    .session-item.border-success {
      border-color: #28a745 !important;
      background-color: #f8fff9;
    }

    .device-icon {
      font-size: 2rem;
      color: #667eea;
      width: 3rem;
      text-align: center;
    }

    .session-title {
      font-size: 1rem;
      font-weight: 600;
      color: #333;
      margin: 0;
    }

    .session-meta {
      font-size: 0.875rem;
      margin: 0;
    }

    .separator {
      color: #6c757d;
    }

    .session-status {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 0.25rem;
    }

    .badge {
      font-size: 0.75rem;
      font-weight: 500;
    }

    .session-actions {
      display: flex;
      justify-content: flex-end;
    }

    .btn-outline-danger:hover {
      background-color: #dc3545;
      border-color: #dc3545;
    }

    .btn-danger:hover {
      background-color: #c82333;
      border-color: #bd2130;
    }

    @media (max-width: 768px) {
      .session-item .d-flex {
        flex-direction: column;
        align-items: flex-start;
        gap: 1rem;
      }

      .session-status {
        align-items: flex-start;
        flex-direction: row;
        gap: 0.5rem;
      }

      .d-flex.justify-content-between {
        flex-direction: column;
        gap: 1rem;
      }
    }
  `]
})
export class SessionsComponent implements OnInit {
  sessions: Session[] = [];
  currentSessionId = 'current-session'; // This would be determined by the backend
  isRevoking = false;

  constructor(
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadSessions();
  }

  loadSessions(): void {
    this.authService.getSessions().subscribe({
      next: (response) => {
        if (response.success) {
          this.sessions = response.data;
        } else {
          this.showAlert('Failed to load sessions', 'danger');
        }
      },
      error: (error) => {
        console.error('Load sessions error:', error);
        this.showAlert('Failed to load sessions', 'danger');
      }
    });
  }

  getDeviceIcon(deviceInfo: string): string {
    const device = deviceInfo.toLowerCase();
    if (device.includes('mobile') || device.includes('android') || device.includes('iphone')) {
      return 'fa-mobile-alt';
    } else if (device.includes('tablet') || device.includes('ipad')) {
      return 'fa-tablet-alt';
    } else if (device.includes('windows')) {
      return 'fa-laptop';
    } else if (device.includes('mac')) {
      return 'fa-laptop';
    } else if (device.includes('linux')) {
      return 'fa-laptop';
    } else {
      return 'fa-desktop';
    }
  }

  getDeviceName(deviceInfo: string): string {
    // Parse device info to get a more readable name
    const parts = deviceInfo.split(' ');
    if (parts.length >= 2) {
      return `${parts[0]} ${parts[1]}`;
    }
    return deviceInfo;
  }

  revokeSession(sessionId: string): void {
    this.isRevoking = true;
    this.authService.revokeSession(sessionId).subscribe({
      next: (response) => {
        this.isRevoking = false;
        this.showAlert('Session revoked successfully!', 'success');
        this.loadSessions(); // Reload sessions
      },
      error: (error) => {
        this.isRevoking = false;
        console.error('Revoke session error:', error);
        this.showAlert('Failed to revoke session', 'danger');
      }
    });
  }

  revokeAllSessions(): void {
    const otherSessions = this.sessions.filter(session => session.id !== this.currentSessionId);
    let completed = 0;
    let failed = 0;

    if (otherSessions.length === 0) {
      this.showAlert('No other sessions to revoke', 'info');
      return;
    }

    this.isRevoking = true;
    
    otherSessions.forEach(session => {
      this.authService.revokeSession(session.id).subscribe({
        next: () => {
          completed++;
          if (completed + failed === otherSessions.length) {
            this.isRevoking = false;
            if (failed === 0) {
              this.showAlert('All other sessions revoked successfully!', 'success');
            } else {
              this.showAlert(`${completed} sessions revoked, ${failed} failed`, 'warning');
            }
            this.loadSessions(); // Reload sessions
          }
        },
        error: (error) => {
          failed++;
          console.error('Revoke session error:', error);
          if (completed + failed === otherSessions.length) {
            this.isRevoking = false;
            if (completed > 0) {
              this.showAlert(`${completed} sessions revoked, ${failed} failed`, 'warning');
            } else {
              this.showAlert('Failed to revoke sessions', 'danger');
            }
            this.loadSessions(); // Reload sessions
          }
        }
      });
    });
  }

  onClose(): void {
    // Close the modal
    const modal = (window as any).bootstrap.Modal.getInstance(document.getElementById('sessionsModal'));
    if (modal) {
      modal.hide();
    }
  }

  private showAlert(message: string, type: 'success' | 'danger' | 'info' | 'warning'): void {
    // Create Bootstrap alert
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
    alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alertDiv.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      if (alertDiv.parentNode) {
        alertDiv.parentNode.removeChild(alertDiv);
      }
    }, 5000);
  }
}