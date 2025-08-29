import { Injectable } from '@angular/core';
import { GridsterItem } from 'angular-gridster2';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DashboardStateService {
  private readonly storageKey = 'dashboard_state_v1';
  private _items: GridsterItem[] = [];
  private itemsSubject = new BehaviorSubject<GridsterItem[]>([]);

  get items(): GridsterItem[] {
    return this._items;
  }

  get items$(): Observable<GridsterItem[]> {
    return this.itemsSubject.asObservable();
  }

  constructor() {
    this.loadFromLocalStorage();
  }

  reset(): void {
    this._items = [];
    this.itemsSubject.next(this._items);
    this.saveToLocalStorage();
  }

  addItem(item: GridsterItem & { label?: string; data?: any }): void {
    this._items = [...this._items, item];
    this.itemsSubject.next(this._items);
    this.saveToLocalStorage();
  }

  removeItem(item: GridsterItem): void {
    this._items = this._items.filter(i => i !== item);
    this.itemsSubject.next(this._items);
    this.saveToLocalStorage();
  }

  removeItemById(id: string): void {
    this._items = this._items.filter(i => (i as any).id !== id);
    this.itemsSubject.next(this._items);
    this.saveToLocalStorage();
  }

  updateItem(item: GridsterItem): void {
    // Find and update the item in the array
    const index = this._items.findIndex(i => (i as any).id === (item as any).id);
    if (index !== -1) {
      // Preserve the original position and size properties
      const originalItem = this._items[index];
      const preservedProps = {
        x: originalItem.x,
        y: originalItem.y,
        cols: originalItem.cols,
        rows: originalItem.rows
      };
      
      // Update all properties
      this._items[index] = { ...this._items[index], ...item };
      
      // Ensure position properties from the original item are maintained unless explicitly changed
      if (item.x === undefined) this._items[index].x = preservedProps.x;
      if (item.y === undefined) this._items[index].y = preservedProps.y;
      if (item.cols === undefined) this._items[index].cols = preservedProps.cols;
      if (item.rows === undefined) this._items[index].rows = preservedProps.rows;
      
      this.itemsSubject.next(this._items);
      this.saveToLocalStorage();
    }
  }

  saveToLocalStorage(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({ items: this._items }));
    } catch {
      // ignore
    }
  }

  loadFromLocalStorage(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        this._items = parsed.items || [];
        this.itemsSubject.next(this._items);
      }
    } catch {
      this._items = [];
      this.itemsSubject.next(this._items);
    }
  }

  clearItems(): void {
    this._items = [];
    this.itemsSubject.next(this._items);
    this.saveToLocalStorage();
  }

  setItems(items: GridsterItem[]): void {
    this._items = [...items];
    this.itemsSubject.next(this._items);
    this.saveToLocalStorage();
  }
}

