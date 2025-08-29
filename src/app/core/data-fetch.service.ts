import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { DataSourceDefinition } from './data-source.service';

@Injectable({ providedIn: 'root' })
export class DataFetchService {
  constructor(private readonly http: HttpClient) {}

  // For API datasource: GET endpoint, expect array of {name, value}
  // For DB datasource: simulate response for now
  fetchPreview(ds: DataSourceDefinition): Observable<{ name: string; value: number }[]> {
    if (ds.kind === 'api' && ds.config?.endpoint) {
      return this.http.get<any[]>(ds.config.endpoint).pipe(
        map(rows => rows.map((r, i) => ({ name: r.name ?? String(i), value: Number(r.value ?? 0) }))),
        catchError(() => of(this.mockData()))
      );
    }
    return of(this.mockData());
  }

  private mockData(): { name: string; value: number }[] {
    return [
      { name: 'Jan', value: 820 },
      { name: 'Feb', value: 932 },
      { name: 'Mar', value: 901 },
      { name: 'Apr', value: 934 },
      { name: 'May', value: 1290 }
    ];
  }
}

