// This file can be replaced during build by using the `fileReplacements` array.
// `ng build` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  apiUrl:  'http://localhost:3000/api', //'https://dashboard_builder_api.dcctz.com/api', 
  baseUrl: 'http://localhost:4200',
  appName: 'Dashboard Builder',
  appVersion: '1.0.0',
  enableLogging: true,
  enableDebugMode: true,
  features: {
    enableUserManagement: true,
    enableDataSources: true,
    enableWidgets: true,
    enableAnalytics: true,
    enableNotifications: true
  },
  api: {
    timeout: 30000,
    retryAttempts: 3,
    baseEndpoint: '/api'
  },
  auth: {
    tokenKey: 'auth_token',
    refreshTokenKey: 'refresh_token',
    tokenExpiryBuffer: 300000, // 5 minutes in milliseconds
    enableAutoRefresh: true
  },
  ui: {
    theme: 'light',
    language: 'en',
    dateFormat: 'MM/dd/yyyy',
    timeFormat: '12h',
    itemsPerPage: 10,
    maxFileSize: 10485760 // 10MB in bytes
  },
  external: {
    googleAnalyticsId: '',
    sentryDsn: '',
    mixpanelToken: ''
  }
};
