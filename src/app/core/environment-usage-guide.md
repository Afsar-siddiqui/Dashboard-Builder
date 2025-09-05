# Environment Configuration Usage Guide

This guide explains how to use the environment configuration system in the Dashboard Builder application.

## Overview

The application uses Angular's environment system to manage different configurations for development, staging, and production environments. This allows you to easily switch between different API endpoints, feature flags, and other settings without changing code.

## Environment Files

### 1. Development Environment (`src/environments/environment.ts`)
- Used during `ng serve` and `ng build`
- Contains development-specific settings
- Enables debug mode and logging

### 2. Production Environment (`src/environments/environment.prod.ts`)
- Used during `ng build --prod`
- Contains production-specific settings
- Disables debug mode and logging

### 3. Staging Environment (`src/environments/environment.staging.ts`)
- Used for staging deployments
- Contains staging-specific settings
- Enables logging but not debug mode

## Configuration Service

The `ConfigService` provides a centralized way to access environment variables throughout your application.

### Basic Usage

```typescript
import { ConfigService } from './core/config.service';

constructor(private configService: ConfigService) {}

// Get API URL
const apiUrl = this.configService.apiUrl;

// Get full API URL for an endpoint
const fullUrl = this.configService.getFullApiUrl('/users');

// Check if feature is enabled
if (this.configService.isFeatureEnabled('enableUserManagement')) {
  // Show user management features
}

// Get UI configuration
const theme = this.configService.theme;
const language = this.configService.language;
```

### Available Configuration Properties

#### API Configuration
- `apiUrl`: Base API URL
- `baseUrl`: Application base URL
- `apiTimeout`: API request timeout in milliseconds
- `apiRetryAttempts`: Number of retry attempts for failed requests
- `apiBaseEndpoint`: Base endpoint path for API calls

#### Application Configuration
- `appName`: Application name
- `appVersion`: Application version
- `isProduction`: Whether running in production mode
- `enableLogging`: Whether to enable logging
- `enableDebugMode`: Whether to enable debug mode

#### Feature Flags
- `features.enableUserManagement`: Enable/disable user management
- `features.enableDataSources`: Enable/disable data sources
- `features.enableWidgets`: Enable/disable widgets
- `features.enableAnalytics`: Enable/disable analytics
- `features.enableNotifications`: Enable/disable notifications

#### Authentication Configuration
- `authConfig.tokenKey`: Local storage key for auth token
- `authConfig.refreshTokenKey`: Local storage key for refresh token
- `authConfig.tokenExpiryBuffer`: Token expiry buffer in milliseconds
- `authConfig.enableAutoRefresh`: Whether to enable automatic token refresh

#### UI Configuration
- `uiConfig.theme`: Application theme
- `uiConfig.language`: Application language
- `uiConfig.dateFormat`: Date format
- `uiConfig.timeFormat`: Time format
- `uiConfig.itemsPerPage`: Default items per page
- `uiConfig.maxFileSize`: Maximum file size for uploads

#### External Services
- `externalConfig.googleAnalyticsId`: Google Analytics tracking ID
- `externalConfig.sentryDsn`: Sentry error tracking DSN
- `externalConfig.mixpanelToken`: Mixpanel analytics token

## Usage Examples

### 1. In Services

```typescript
import { Injectable } from '@angular/core';
import { ConfigService } from './config.service';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  constructor(private configService: ConfigService) {}

  getUsers() {
    const url = this.configService.getFullApiUrl('/users');
    return this.http.get(url);
  }

  uploadFile(file: File) {
    if (file.size > this.configService.maxFileSize) {
      throw new Error('File too large');
    }
    // Upload logic
  }
}
```

### 2. In Components

```typescript
import { Component } from '@angular/core';
import { ConfigService } from './core/config.service';

@Component({
  selector: 'app-example',
  template: `
    <div *ngIf="showUserManagement">
      <h2>User Management</h2>
      <!-- User management content -->
    </div>
  `
})
export class ExampleComponent {
  showUserManagement = false;

  constructor(private configService: ConfigService) {
    this.showUserManagement = this.configService.isFeatureEnabled('enableUserManagement');
  }
}
```

### 3. In Guards

```typescript
import { Injectable } from '@angular/core';
import { CanActivate } from '@angular/router';
import { ConfigService } from './config.service';

@Injectable({
  providedIn: 'root'
})
export class FeatureGuard implements CanActivate {
  constructor(private configService: ConfigService) {}

  canActivate(): boolean {
    return this.configService.isFeatureEnabled('enableUserManagement');
  }
}
```

### 4. In HTTP Interceptors

```typescript
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler } from '@angular/common/http';
import { ConfigService } from './config.service';

@Injectable()
export class ApiInterceptor implements HttpInterceptor {
  constructor(private configService: ConfigService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler) {
    // Add timeout from configuration
    const timeout = this.configService.apiTimeout;
    
    // Add retry logic
    const retryAttempts = this.configService.apiRetryAttempts;
    
    // Interceptor logic
    return next.handle(req);
  }
}
```

## Environment-Specific Builds

### Development Build
```bash
ng serve
# Uses environment.ts
```

### Production Build
```bash
ng build --prod
# Uses environment.prod.ts
```

### Staging Build
```bash
ng build --configuration=staging
# Uses environment.staging.ts
```

## Adding New Configuration Properties

1. Add the property to all environment files
2. Add a getter method to `ConfigService`
3. Use the property in your components/services

### Example: Adding a new feature flag

1. **Add to environment files:**
```typescript
// environment.ts, environment.prod.ts, environment.staging.ts
export const environment = {
  // ... existing properties
  features: {
    // ... existing features
    enableNewFeature: true // or false for prod
  }
};
```

2. **Add getter to ConfigService:**
```typescript
isNewFeatureEnabled(): boolean {
  return this.configService.features.enableNewFeature;
}
```

3. **Use in components:**
```typescript
if (this.configService.isNewFeatureEnabled()) {
  // Show new feature
}
```

## Best Practices

1. **Always use ConfigService** instead of directly importing environment files
2. **Use feature flags** for conditional functionality
3. **Keep sensitive data** in environment files (not in version control)
4. **Use descriptive names** for configuration properties
5. **Document new properties** in this guide
6. **Test all environments** before deployment

## Security Considerations

- Never commit sensitive data (API keys, passwords) to version control
- Use environment variables for sensitive configuration in production
- Consider using a configuration management service for production deployments
- Regularly rotate API keys and tokens

## Troubleshooting

### Common Issues

1. **Configuration not updating**: Make sure you're using `ConfigService` instead of direct imports
2. **Build errors**: Ensure all environment files have the same structure
3. **Runtime errors**: Check that all required properties are defined in all environments

### Debug Configuration

```typescript
// Log current configuration (only in development)
if (this.configService.enableDebugMode) {
  console.log('Current configuration:', this.configService.getConfig());
}
```
