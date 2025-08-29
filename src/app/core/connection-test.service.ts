import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, timeout } from 'rxjs/operators';

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  status?: number;
  elapsedMs?: number;
}

@Injectable({ providedIn: 'root' })
export class ConnectionTestService {
  constructor(private readonly http: HttpClient) {}

  testApi(endpoint: string): Observable<ConnectionTestResult> {
    const started = Date.now();
    return this.http.get(endpoint, { observe: 'response' }).pipe(
      timeout(5000),
      map((res: HttpResponse<any>) => ({
        ok: res.ok,
        status: res.status,
        message: `HTTP ${res.status} ${res.statusText}`,
        elapsedMs: Date.now() - started
      })),
      catchError((err) => {
        const status = err?.status;
        const message = status ? `HTTP ${status}` : (err?.name === 'TimeoutError' ? 'Timeout' : 'Network error');
        return of({ ok: false, status, message, elapsedMs: Date.now() - started });
      })
    );
  }

  testDatabase(payload: {
    kind: 'postgres' | 'mysql' | 'mssql';
    host: string; port: number; user: string; password: string; database: string; ssl?: boolean;
  }): Observable<ConnectionTestResult> {
    const started = Date.now();
    return this.http.post<ConnectionTestResult>('http://localhost:3000/api/datasource/test-db', payload).pipe(
      timeout(7000),
      map(r => ({ ...r, elapsedMs: r.elapsedMs ?? Date.now() - started })),
      catchError(() => of({ ok: false, message: 'Network/timeout', elapsedMs: Date.now() - started }))
    );
  }
}

