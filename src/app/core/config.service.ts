import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private config = environment;

  constructor() { }

  // API Configuration
  get apiUrl(): string {
    return this.config.apiUrl;
  }

  get baseUrl(): string {
    return this.config.baseUrl;
  }

  get apiTimeout(): number {
    return this.config.api.timeout;
  }

  get apiRetryAttempts(): number {
    return this.config.api.retryAttempts;
  }

  get apiBaseEndpoint(): string {
    return this.config.api.baseEndpoint;
  }

  // Application Configuration
  get appName(): string {
    return this.config.appName;
  }

  get appVersion(): string {
    return this.config.appVersion;
  }

  get isProduction(): boolean {
    return this.config.production;
  }

  get enableLogging(): boolean {
    return this.config.enableLogging;
  }

  get enableDebugMode(): boolean {
    return this.config.enableDebugMode;
  }

  // Feature Flags
  get features() {
    return this.config.features;
  }

  isFeatureEnabled(feature: keyof typeof this.config.features): boolean {
    return this.config.features[feature];
  }

  // Authentication Configuration
  get authConfig() {
    return this.config.auth;
  }

  get tokenKey(): string {
    return this.config.auth.tokenKey;
  }

  get refreshTokenKey(): string {
    return this.config.auth.refreshTokenKey;
  }

  get tokenExpiryBuffer(): number {
    return this.config.auth.tokenExpiryBuffer;
  }

  get enableAutoRefresh(): boolean {
    return this.config.auth.enableAutoRefresh;
  }

  // UI Configuration
  get uiConfig() {
    return this.config.ui;
  }

  get theme(): string {
    return this.config.ui.theme;
  }

  get language(): string {
    return this.config.ui.language;
  }

  get dateFormat(): string {
    return this.config.ui.dateFormat;
  }

  get timeFormat(): string {
    return this.config.ui.timeFormat;
  }

  get itemsPerPage(): number {
    return this.config.ui.itemsPerPage;
  }

  get maxFileSize(): number {
    return this.config.ui.maxFileSize;
  }

  // External Services
  get externalConfig() {
    return this.config.external;
  }

  get googleAnalyticsId(): string {
    return this.config.external.googleAnalyticsId;
  }

  get sentryDsn(): string {
    return this.config.external.sentryDsn;
  }

  get mixpanelToken(): string {
    return this.config.external.mixpanelToken;
  }

  // Utility Methods
  getFullApiUrl(endpoint: string): string {
    return `${this.apiUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  }

  getFullUrl(path: string): string {
    return `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }

  // Get entire configuration object
  getConfig() {
    return this.config;
  }

  // Check if running in specific environment
  isDevelopment(): boolean {
    return !this.isProduction && this.enableDebugMode;
  }

  isStaging(): boolean {
    return !this.isProduction && !this.enableDebugMode;
  }
}
