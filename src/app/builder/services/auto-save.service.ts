import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, timer, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

export interface SaveStatus {
  isSaving: boolean;
  lastSaved: Date | null;
  lastModified: Date | null;
  hasUnsavedChanges: boolean;
  error: string | null;
  autoSaveEnabled: boolean;
  autoSaveInterval: number; // in seconds
}

export interface SaveData {
  id: string;
  data: any;
  timestamp: Date;
  version: number;
  checksum: string;
}

@Injectable({
  providedIn: 'root'
})
export class AutoSaveService {
  private saveStatusSubject = new BehaviorSubject<SaveStatus>({
    isSaving: false,
    lastSaved: null,
    lastModified: null,
    hasUnsavedChanges: false,
    error: null,
    autoSaveEnabled: true,
    autoSaveInterval: 30
  });

  private autoSaveSubscription: Subscription | null = null;
  private manualSaveSubject = new BehaviorSubject<any>(null);
  private dataChangeSubject = new BehaviorSubject<any>(null);

  public saveStatus$: Observable<SaveStatus> = this.saveStatusSubject.asObservable();
  public manualSave$: Observable<any> = this.manualSaveSubject.asObservable();

  constructor() {
    this.initializeAutoSave();
    this.setupDataChangeMonitoring();
  }

  private initializeAutoSave(): void {
    if (this.saveStatusSubject.value.autoSaveEnabled) {
      this.startAutoSave();
    }
  }

  private setupDataChangeMonitoring(): void {
    // Monitor data changes with debouncing
    this.dataChangeSubject.pipe(
      debounceTime(1000), // Wait 1 second after last change
      distinctUntilChanged()
    ).subscribe(() => {
      this.markAsModified();
    });
  }

  private startAutoSave(): void {
    if (this.autoSaveSubscription) {
      this.autoSaveSubscription.unsubscribe();
    }

    const intervalMs = this.saveStatusSubject.value.autoSaveInterval * 1000;
    this.autoSaveSubscription = timer(intervalMs, intervalMs).subscribe(() => {
      if (this.saveStatusSubject.value.hasUnsavedChanges) {
        this.performAutoSave();
      }
    });
  }

  private stopAutoSave(): void {
    if (this.autoSaveSubscription) {
      this.autoSaveSubscription.unsubscribe();
      this.autoSaveSubscription = null;
    }
  }

  private performAutoSave(): void {
    if (this.saveStatusSubject.value.isSaving) {
      return; // Already saving
    }

    this.setSavingStatus(true);
    
    try {
      // Get current dashboard data
      const dashboardData = this.getCurrentDashboardData();
      if (dashboardData) {
        this.saveToLocalStorage(dashboardData);
        this.updateSaveStatus({
          lastSaved: new Date(),
          hasUnsavedChanges: false,
          error: null
        });
      }
    } catch (error) {
      console.error('Auto-save failed:', error);
      this.updateSaveStatus({
        error: `Auto-save failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    } finally {
      this.setSavingStatus(false);
    }
  }

  private getCurrentDashboardData(): any {
    try {
      // This should be implemented to get data from the dashboard state service
      const savedDashboards = localStorage.getItem('savedDashboards');
      if (savedDashboards) {
        const dashboards = JSON.parse(savedDashboards);
        // Return the current dashboard data
        // This is a placeholder - implement based on your dashboard state
        return {
          id: 'current',
          data: dashboards,
          timestamp: new Date(),
          version: 1
        };
      }
    } catch (error) {
      console.error('Failed to get current dashboard data:', error);
    }
    return null;
  }

  private saveToLocalStorage(data: any): void {
    try {
      const saveData: SaveData = {
        id: data.id,
        data: data.data,
        timestamp: new Date(),
        version: this.getNextVersion(data.id),
        checksum: this.calculateChecksum(data.data)
      };

      // Save to localStorage with timestamp
      const autoSaveKey = `autoSave_${data.id}_${saveData.timestamp.getTime()}`;
      localStorage.setItem(autoSaveKey, JSON.stringify(saveData));

      // Keep only last 5 auto-saves
      this.cleanupOldAutoSaves(data.id, 5);
    } catch (error) {
      throw new Error(`Failed to save to localStorage: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private getNextVersion(id: string): number {
    try {
      const autoSaveKeys = Object.keys(localStorage).filter(key => key.startsWith(`autoSave_${id}_`));
      if (autoSaveKeys.length === 0) return 1;

      const versions = autoSaveKeys.map(key => {
        const data = JSON.parse(localStorage.getItem(key) || '{}');
        return data.version || 1;
      });

      return Math.max(...versions) + 1;
    } catch (error) {
      return 1;
    }
  }

  private calculateChecksum(data: any): string {
    try {
      const jsonString = JSON.stringify(data);
      let hash = 0;
      for (let i = 0; i < jsonString.length; i++) {
        const char = jsonString.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
      }
      return hash.toString(16);
    } catch (error) {
      return '0';
    }
  }

  private cleanupOldAutoSaves(id: string, keepCount: number): void {
    try {
      const autoSaveKeys = Object.keys(localStorage)
        .filter(key => key.startsWith(`autoSave_${id}_`))
        .sort((a, b) => {
          const timestampA = parseInt(a.split('_').pop() || '0');
          const timestampB = parseInt(b.split('_').pop() || '0');
          return timestampB - timestampA; // Sort by timestamp descending
        });

      // Remove old auto-saves
      if (autoSaveKeys.length > keepCount) {
        const keysToRemove = autoSaveKeys.slice(keepCount);
        keysToRemove.forEach(key => localStorage.removeItem(key));
      }
    } catch (error) {
      console.error('Failed to cleanup old auto-saves:', error);
    }
  }

  // Public methods

  enableAutoSave(): void {
    this.updateSaveStatus({
      autoSaveEnabled: true
    });
    this.startAutoSave();
  }

  disableAutoSave(): void {
    this.updateSaveStatus({
      autoSaveEnabled: false
    });
    this.stopAutoSave();
  }

  setAutoSaveInterval(intervalSeconds: number): void {
    this.updateSaveStatus({
      autoSaveInterval: intervalSeconds
    });
    
    if (this.saveStatusSubject.value.autoSaveEnabled) {
      this.startAutoSave();
    }
  }

  triggerManualSave(): Observable<boolean> {
    return new Observable(observer => {
      if (this.saveStatusSubject.value.isSaving) {
        observer.next(false);
        observer.complete();
        return;
      }

      this.setSavingStatus(true);
      
      try {
        const dashboardData = this.getCurrentDashboardData();
        if (dashboardData) {
          this.saveToLocalStorage(dashboardData);
          this.updateSaveStatus({
            lastSaved: new Date(),
            hasUnsavedChanges: false,
            error: null
          });
          observer.next(true);
        } else {
          observer.next(false);
        }
      } catch (error) {
        console.error('Manual save failed:', error);
        this.updateSaveStatus({
          error: `Manual save failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
        observer.next(false);
      } finally {
        this.setSavingStatus(false);
        observer.complete();
      }
    });
  }

  notifyDataChange(data: any): void {
    this.dataChangeSubject.next(data);
  }

  markAsModified(): void {
    this.updateSaveStatus({
      lastModified: new Date(),
      hasUnsavedChanges: true
    });
  }

  markAsSaved(): void {
    this.updateSaveStatus({
      lastSaved: new Date(),
      hasUnsavedChanges: false,
      error: null
    });
  }

  getAutoSaveHistory(id: string): SaveData[] {
    try {
      const autoSaveKeys = Object.keys(localStorage)
        .filter(key => key.startsWith(`autoSave_${id}_`))
        .sort((a, b) => {
          const timestampA = parseInt(a.split('_').pop() || '0');
          const timestampB = parseInt(b.split('_').pop() || '0');
          return timestampB - timestampA; // Sort by timestamp descending
        });

      return autoSaveKeys.map(key => {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
      }).filter(Boolean);
    } catch (error) {
      console.error('Failed to get auto-save history:', error);
      return [];
    }
  }

  restoreFromAutoSave(id: string, timestamp: number): boolean {
    try {
      const autoSaveKey = `autoSave_${id}_${timestamp}`;
      const saveData = localStorage.getItem(autoSaveKey);
      
      if (saveData) {
        const parsedData = JSON.parse(saveData);
        // Here you would restore the dashboard state
        // This is a placeholder - implement based on your dashboard state service
        console.log('Restoring from auto-save:', parsedData);
        
        this.markAsSaved();
        return true;
      }
    } catch (error) {
      console.error('Failed to restore from auto-save:', error);
    }
    return false;
  }

  clearAutoSaveHistory(id: string): void {
    try {
      const autoSaveKeys = Object.keys(localStorage)
        .filter(key => key.startsWith(`autoSave_${id}_`));
      
      autoSaveKeys.forEach(key => localStorage.removeItem(key));
    } catch (error) {
      console.error('Failed to clear auto-save history:', error);
    }
  }

  getSaveStatus(): SaveStatus {
    return this.saveStatusSubject.value;
  }

  private setSavingStatus(isSaving: boolean): void {
    this.updateSaveStatus({ isSaving });
  }

  private updateSaveStatus(updates: Partial<SaveStatus>): void {
    const currentStatus = this.saveStatusSubject.value;
    const newStatus = { ...currentStatus, ...updates };
    this.saveStatusSubject.next(newStatus);
  }

  // Error handling
  clearError(): void {
    this.updateSaveStatus({ error: null });
  }

  // Recovery methods
  canRecoverFromAutoSave(id: string): boolean {
    const history = this.getAutoSaveHistory(id);
    return history.length > 0;
  }

  getLastAutoSave(id: string): SaveData | null {
    const history = this.getAutoSaveHistory(id);
    return history.length > 0 ? history[0] : null;
  }

  // Performance monitoring
  getAutoSaveStats(): { totalSaves: number; successRate: number; averageSaveTime: number } {
    // This would track performance metrics
    // Placeholder implementation
    return {
      totalSaves: 0,
      successRate: 100,
      averageSaveTime: 0
    };
  }

  ngOnDestroy(): void {
    if (this.autoSaveSubscription) {
      this.autoSaveSubscription.unsubscribe();
    }
  }
} 