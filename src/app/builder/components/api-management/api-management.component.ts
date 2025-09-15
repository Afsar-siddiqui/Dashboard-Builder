import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpService, ApiResponse } from '../../../core/http.service';
import { AuthService } from '../../../core/auth.service';

interface ApiEndpoint {
  id?: number;
  name: string;
  description?: string;
  url: string;
  method: string;
  headers?: string;
  bodyType?: string;
  bodyContent?: string;
  timeout?: number;
  retryCount?: number;
  rateLimit?: number;
  cacheEnabled?: boolean;
  cacheDuration?: number;
  authType?: string;
  authConfig?: string;
  responseParser?: string;
  dataPath?: string;
  isActive?: boolean;
  lastTested?: string;
  lastSuccess?: string;
  lastError?: string;
  testCount?: number;
  successCount?: number;
  errorCount?: number;
  authentication?: {
    type: string;
    apiKey?: string;
    apiKeyHeader?: string;
    bearerToken?: string;
    username?: string;
    password?: string;
    oauth2Config?: {
      clientId: string;
      clientSecret: string;
      authorizationUrl: string;
      tokenUrl: string;
      redirectUri: string;
      scope: string;
    };
  };
}

interface TestResult {
  id: number;
  endpointId: number;
  testType: string;
  statusCode?: number;
  responseTime?: number;
  responseSize?: number;
  success: boolean;
  errorMessage?: string;
  responseHeaders?: string;
  responseBody?: string;
  testData?: string;
  createdAt: string;
}

@Component({
  selector: 'app-api-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './api-management.component.html',
  styleUrls: ['./api-management.component.css']
})
export class ApiManagementComponent implements OnInit {
  apiEndpoints: ApiEndpoint[] = [];
  showEndpointForm = false;
  isEditing = false;
  editingEndpointId?: number;
  loading = false;
  error: string | null = null;

  // Form data
  newEndpoint: Partial<ApiEndpoint> = {
    method: 'GET',
    timeout: 30000,
    retryCount: 3,
    rateLimit: 60,
    cacheEnabled: false,
    cacheDuration: 300,
    authType: 'none',
    bodyType: 'json'
  };

  authentication = {
    type: 'none',
    apiKey: '',
    apiKeyHeader: 'X-API-Key',
    bearerToken: '',
    username: '',
    password: '',
    oauth2Config: {
      clientId: '',
      clientSecret: '',
      authorizationUrl: '',
      tokenUrl: '',
      redirectUri: '',
      scope: ''
    }
  };

  formDataParams: { key: string; value: string }[] = [];

  constructor(
    private httpService: HttpService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.loadApiEndpoints();
  }

  async loadApiEndpoints() {
    try {
      this.loading = true;
      this.error = null;
      const response = await this.httpService.get<ApiEndpoint[]>('/api-datasource/endpoints').toPromise();
      this.apiEndpoints = response?.data || [];
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to load API endpoints';
      console.error('Error loading API endpoints:', error);
    } finally {
      this.loading = false;
    }
  }

  showNewEndpointForm() {
    this.showEndpointForm = true;
    this.isEditing = false;
    this.editingEndpointId = undefined;
    this.resetForm();
  }

  editEndpoint(endpoint: ApiEndpoint) {
    this.showEndpointForm = true;
    this.isEditing = true;
    this.editingEndpointId = endpoint.id;
    this.newEndpoint = { ...endpoint };
    
    // Parse authentication config
    if (endpoint.authConfig) {
      try {
        const authConfig = JSON.parse(endpoint.authConfig);
        this.authentication = { ...this.authentication, ...authConfig };
      } catch (e) {
        console.warn('Failed to parse auth config:', e);
      }
    }
  }

  cancelEndpointForm() {
    this.showEndpointForm = false;
    this.isEditing = false;
    this.editingEndpointId = undefined;
    this.resetForm();
  }

  resetForm() {
    this.newEndpoint = {
      method: 'GET',
      timeout: 30000,
      retryCount: 3,
      rateLimit: 60,
      cacheEnabled: false,
      cacheDuration: 300,
      authType: 'none',
      bodyType: 'json'
    };
    this.authentication = {
      type: 'none',
      apiKey: '',
      apiKeyHeader: 'X-API-Key',
      bearerToken: '',
      username: '',
      password: '',
      oauth2Config: {
        clientId: '',
        clientSecret: '',
        authorizationUrl: '',
        tokenUrl: '',
        redirectUri: '',
        scope: ''
      }
    };
    this.formDataParams = [];
  }

  async createApiEndpoint() {
    try {
      this.loading = true;
      this.error = null;

      const endpointData = this.prepareEndpointData();
      
      let response: ApiResponse | undefined;
      if (this.isEditing && this.editingEndpointId) {
        response = await this.httpService.put(`/api-datasource/endpoints/${this.editingEndpointId}`, endpointData).toPromise();
      } else {
        response = await this.httpService.post('/api-datasource/endpoints', endpointData).toPromise();
      }

      if (response?.success) {
        await this.loadApiEndpoints();
        this.cancelEndpointForm();
      } else {
        this.error = response?.message || 'Failed to save endpoint';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to save endpoint';
      console.error('Error saving endpoint:', error);
    } finally {
      this.loading = false;
    }
  }

  prepareEndpointData(): any {
    const data: any = {
      name: this.newEndpoint.name,
      description: this.newEndpoint.description || '',
      url: this.newEndpoint.url,
      method: this.newEndpoint.method,
      timeout: this.newEndpoint.timeout || 30000,
      retryCount: this.newEndpoint.retryCount || 3,
      rateLimit: this.newEndpoint.rateLimit || 60,
      cacheEnabled: this.newEndpoint.cacheEnabled || false,
      cacheDuration: this.newEndpoint.cacheDuration || 300,
      authType: this.authentication.type,
      dataPath: this.newEndpoint.dataPath || '$'
    };

    // Headers
    data.headers = JSON.stringify({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    // Body content
    if (this.methodSupportsBody(data.method)) {
      data.bodyType = this.newEndpoint.bodyType || 'json';
      if (data.bodyType === 'json') {
        data.bodyContent = this.newEndpoint.bodyContent || null;
      } else if (data.bodyType === 'form') {
        data.bodyContent = JSON.stringify(this.formDataParams);
      } else {
        data.bodyContent = this.newEndpoint.bodyContent || null;
      }
    }

    // Authentication config
    if (this.authentication.type !== 'none') {
      data.authConfig = JSON.stringify(this.authentication);
    } else {
      data.authConfig = '{}';
    }

    // Response parser
    data.responseParser = JSON.stringify({
      dataPath: data.dataPath,
      arrayPath: data.dataPath,
      idField: 'id',
      titleField: 'title'
    });

    return data;
  }

  async deleteApiEndpoint(endpointId: number) {
    if (!confirm('Are you sure you want to delete this endpoint?')) {
      return;
    }

    try {
      this.loading = true;
      this.error = null;
      const response: ApiResponse | undefined = await this.httpService.delete(`/api-datasource/endpoints/${endpointId}`).toPromise();
      
      if (response?.success) {
        await this.loadApiEndpoints();
      } else {
        this.error = response?.message || 'Failed to delete endpoint';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to delete endpoint';
      console.error('Error deleting endpoint:', error);
    } finally {
      this.loading = false;
    }
  }

  async testApiEndpoint(endpoint: ApiEndpoint) {
    if (!endpoint.id) return;

    try {
      this.loading = true;
      this.error = null;
      const response: ApiResponse | undefined = await this.httpService.post(`/api-datasource/endpoints/${endpoint.id}/test`, {}).toPromise();
      
      if (response?.success) {
        // Refresh the endpoint to get updated test results
        await this.loadApiEndpoints();
        alert('Test completed successfully!');
      } else {
        this.error = response?.message || 'Test failed';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Test failed';
      console.error('Error testing endpoint:', error);
    } finally {
      this.loading = false;
    }
  }

  // Helper methods
  methodSupportsBody(method: string): boolean {
    return ['POST', 'PUT', 'PATCH'].includes(method);
  }

  isValidJson(jsonString: string): boolean {
    if (!jsonString) return true;
    try {
      JSON.parse(jsonString);
      return true;
    } catch {
      return false;
    }
  }

  getApiMethodColor(method: string): string {
    const colors: { [key: string]: string } = {
      'GET': 'success',
      'POST': 'primary',
      'PUT': 'warning',
      'DELETE': 'danger',
      'PATCH': 'info'
    };
    return colors[method] || 'secondary';
  }

  getAuthBadgeClass(authType: string): string {
    const classes: { [key: string]: string } = {
      'none': 'bg-secondary',
      'apiKey': 'bg-info',
      'bearer': 'bg-primary',
      'basic': 'bg-warning',
      'oauth2': 'bg-success'
    };
    return classes[authType] || 'bg-secondary';
  }

  getAuthDisplayName(authType: string): string {
    const names: { [key: string]: string } = {
      'none': 'No Auth',
      'apiKey': 'API Key',
      'bearer': 'Bearer Token',
      'basic': 'Basic Auth',
      'oauth2': 'OAuth 2.0'
    };
    return names[authType] || 'Unknown';
  }

  getAuthDetails(auth: any): string {
    if (!auth) return '';
    
    switch (auth.type) {
      case 'apiKey':
        return `Header: ${auth.apiKeyHeader || 'X-API-Key'}`;
      case 'bearer':
        return 'Token configured';
      case 'basic':
        return `User: ${auth.username || 'Not set'}`;
      case 'oauth2':
        return `Client: ${auth.oauth2Config?.clientId || 'Not set'}`;
      default:
        return '';
    }
  }

  // Form data management
  addFormDataParam() {
    this.formDataParams.push({ key: '', value: '' });
  }

  removeFormDataParam(index: number) {
    this.formDataParams.splice(index, 1);
  }

  getFormDataParams() {
    return this.formDataParams;
  }

  // OAuth 2.0 helpers
  generateOAuthUrl(endpoint: ApiEndpoint) {
    // Implementation for OAuth URL generation
    console.log('Generate OAuth URL for:', endpoint);
  }

  refreshOAuthToken(endpoint: ApiEndpoint) {
    // Implementation for token refresh
    console.log('Refresh OAuth token for:', endpoint);
  }
}
