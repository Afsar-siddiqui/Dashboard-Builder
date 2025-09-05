export const environment = {
  production: false,
  apiUrl: 'https://staging-api.your-domain.com/api',
  baseUrl: 'https://staging.your-domain.com',
  appName: 'Dashboard Builder (Staging)',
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
    googleAnalyticsId: 'GA-STAGING-XXXXXXX',
    sentryDsn: 'https://staging-sentry-dsn@sentry.io/project-id',
    mixpanelToken: 'staging-mixpanel-token'
  }
};
