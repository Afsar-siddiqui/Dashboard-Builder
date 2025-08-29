import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export type DataSourceKind = 'api' | 'postgres' | 'mysql' | 'mongodb';

export interface DataSourceDefinition {
  id: string;
  name: string;
  kind: DataSourceKind;
  config: any;
}

@Injectable({ providedIn: 'root' })
export class DataSourceService {
  private readonly storageKey = 'dashboard_datasources_v1';
  private readonly selectedKey = 'dashboard_selected_datasource_v1';

  private dataSources: DataSourceDefinition[] = [];
  private selectedId: string | null = null;
  private dataSourcesSubject = new BehaviorSubject<DataSourceDefinition[]>([]);

  get dataSources$(): Observable<DataSourceDefinition[]> {
    return this.dataSourcesSubject.asObservable();
  }

  constructor() {
    this.load();
  }

  list(): DataSourceDefinition[] {
    return [...this.dataSources];
  }

  create(ds: Omit<DataSourceDefinition, 'id'>): DataSourceDefinition {
    const created: DataSourceDefinition = { id: crypto.randomUUID(), ...ds } as DataSourceDefinition;
    this.dataSources = [...this.dataSources, created];
    this.dataSourcesSubject.next(this.dataSources);
    this.save();
    return created;
  }

  select(id: string): void {
    this.selectedId = id;
    this.save();
  }

  getSelected(): DataSourceDefinition | null {
    return this.dataSources.find(d => d.id === this.selectedId) || null;
  }

  delete(id: string): void {
    this.dataSources = this.dataSources.filter(d => d.id !== id);
    if (this.selectedId === id) {
      this.selectedId = null;
    }
    this.dataSourcesSubject.next(this.dataSources);
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.dataSources));
      localStorage.setItem(this.selectedKey, JSON.stringify(this.selectedId));
    } catch {}
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      this.dataSources = raw ? JSON.parse(raw) : [];
      const sel = localStorage.getItem(this.selectedKey);
      this.selectedId = sel ? JSON.parse(sel) : null;
      this.dataSourcesSubject.next(this.dataSources);
    } catch {
      this.dataSources = [];
      this.selectedId = null;
      this.dataSourcesSubject.next(this.dataSources);
    }
  }
}

