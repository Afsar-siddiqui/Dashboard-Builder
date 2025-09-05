export const environment = {
  production: true,
  apiUrl: 'https://your-production-api.com/api',
  baseUrl: 'https://your-production-app.com',
  appName: 'Dashboard Builder',
  appVersion: '1.0.0',
  enableLogging: false,
  enableDebugMode: false,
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
    googleAnalyticsId: 'GA-XXXXXXXXX',
    sentryDsn: 'https://your-sentry-dsn@sentry.io/project-id',
    mixpanelToken: 'your-mixpanel-token'
  }
};
