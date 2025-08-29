import { Component, EventEmitter, Output } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { DataSourceDefinition, DataSourceKind, DataSourceService } from '../../core/data-source.service';
import { ConnectionTestService, ConnectionTestResult } from '../../core/connection-test.service';

@Component({
  selector: 'app-datasource-picker',
  templateUrl: './datasource-picker.component.html',
  styleUrls: ['./datasource-picker.component.css']
})
export class DatasourcePickerComponent {
  @Output() closed = new EventEmitter<void>();
  @Output() selected = new EventEmitter<DataSourceDefinition>();

  kinds: DataSourceKind[] = ['postgres', 'mysql', 'mongodb', 'api'];

  step: 'select' | 'configure' | 'test' = 'select';
  selectedKind: DataSourceKind | null = null;

  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    // common
    kind: ['api' as DataSourceKind],
    // api
    endpoint: [''],
    authType: ['none'], // none | apiKey | bearer | basic
    apiKey: [''],
    token: [''],
    basicUser: [''],
    basicPass: [''],
    // postgres/mysql
    host: [''],
    port: [5432],
    user: [''],
    password: [''],
    database: [''],
    // mongodb
    mongoUri: ['']
  });

  get existing(): DataSourceDefinition[] {
    return this.dataSources.list();
  }

  create(): void {
    const kind = (this.selectedKind ?? this.form.value.kind) as DataSourceKind;
    const config = this.buildConfig(kind);
    const created = this.dataSources.create({ name: this.form.value.name!, kind, config });
    this.dataSources.select(created.id);
    this.selected.emit(created);
    this.closed.emit();
  }

  choose(id: string): void {
    this.dataSources.select(id);
    const ds = this.dataSources.list().find(d => d.id === id);
    if (ds) this.selected.emit(ds);
    this.closed.emit();
  }

  delete(id: string): void {
    this.dataSources.delete(id);
  }

  pickKind(kind: DataSourceKind): void {
    this.selectedKind = kind;
  }

  backToSelect(): void {
    this.step = 'select';
  }

  private buildConfig(kind: DataSourceKind): any {
    if (kind === 'api') return {
      endpoint: this.form.value.endpoint,
      auth: {
        type: this.form.value.authType,
        apiKey: this.form.value.apiKey,
        token: this.form.value.token,
        user: this.form.value.basicUser,
        pass: this.form.value.basicPass
      }
    };
    if (kind === 'mongodb') return { uri: this.form.value.mongoUri };
    if (kind === 'postgres' || kind === 'mysql') {
      return {
        host: this.form.value.host,
        port: this.form.value.port,
        user: this.form.value.user,
        password: this.form.value.password,
        database: this.form.value.database
      };
    }
    return {};
  }

  // Test step (API only)
  testing = false;
  testResult: ConnectionTestResult | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly dataSources: DataSourceService,
    private readonly connectionTest: ConnectionTestService
  ) {}

  goNext(): void {
    if (this.step === 'select' && this.selectedKind) {
      const kind = this.selectedKind;
      this.step = 'configure';
      this.form.patchValue({ kind });
      if (kind === 'postgres') this.form.patchValue({ port: 5432 });
      if (kind === 'mysql') this.form.patchValue({ port: 3306 });
      if (kind === 'api') this.form.patchValue({ authType: 'none' });
      return;
    }
    if (this.selectedKind === 'api' && this.step === 'configure') {
      this.step = 'test';
      this.testResult = null;
      return;
    }
    this.create();
  }

  goPrev(): void {
    if (this.step === 'test') { this.step = 'configure'; return; }
    if (this.step === 'configure') { this.step = 'select'; return; }
  }

  testApiConnection(): void {
    this.testing = true;
    this.testResult = null;
    const url = this.form.value.endpoint ?? '';
    this.connectionTest.testApi(url).subscribe(r => {
      this.testing = false;
      this.testResult = r;
    }, _ => {
      this.testing = false;
      this.testResult = { ok: false, message: 'Network error' } as ConnectionTestResult;
    });
  }

  getDataSourceIcon(kind: string): string {
    switch (kind) {
      case 'postgres':
      case 'mysql':
        return 'fas fa-database';
      case 'mongodb':
        return 'fas fa-leaf';
      case 'api':
        return 'fas fa-globe';
      default:
        return 'fas fa-database';
    }
  }
}
