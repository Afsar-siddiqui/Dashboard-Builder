import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ConfigService } from './config.service';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class HttpService {
  
  private readonly API_BASE_URL: string;
  private readonly TOKEN_KEY = 'dashboard_builder_token';
  private readonly REFRESH_TOKEN_KEY = 'dashboard_builder_refresh_token';

  constructor(
    private http: HttpClient,
    private configService: ConfigService
  ) {
    // Initialize API URL from configuration
    this.API_BASE_URL = `${this.configService.apiUrl}`;
  }

    /**
   * Get stored token
   */
    getStoredToken(): string | null {
        return localStorage.getItem(this.TOKEN_KEY);
    }

    /**
     * Get stored refresh token
     */
    getStoredRefreshToken(): string | null {
    return localStorage.getItem(this.REFRESH_TOKEN_KEY);
    }





  /**
   * Perform GET request
   * @param url - API endpoint URL
   * @param options - Request options
   * @returns Observable of API response
   */
  get<T = any>(url: string): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.get(`${this.API_BASE_URL}${url}`, {headers});
  }

  /**
   * Perform POST request
   * @param url - API endpoint URL
   * @param body - Request body
   * @param options - Request options
   * @returns Observable of API response
   */
  post<T = any>(url: string, body?: any): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.post(`${this.API_BASE_URL}${url}`, body, {headers});
  }

  /**
   * Perform PUT request
   * @param url - API endpoint URL
   * @param body - Request body
   * @param options - Request options
   * @returns Observable of API response
   */
  put<T = any>(url: string, body?: any): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.put<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, {headers});
  }

  /**
   * Perform DELETE request
   * @param url - API endpoint URL
   * @param options - Request options
   * @returns Observable of API response
   */
  delete<T = any>(url: string): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.delete<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, {headers});
  }

  /**
   * Perform PATCH request
   * @param url - API endpoint URL
   * @param body - Request body
   * @param options - Request options
   * @returns Observable of API response
   */
  patch<T = any>(url: string, body?: any): Observable<any> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.patch<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, {headers});
  }

  /**
 * Upload file with FormData
 * @param url - API endpoint URL
 * @param formData - FormData containing file(s) and other fields
 * @param options - Extra Http options (params, observe, reportProgress, etc.)
 * @returns Observable of API response
 */
uploadFile<T = any>(url: string, formData: FormData, options: { params?: any; reportProgress?: boolean; observe?: any } = {}): Observable<any> {
    const token = this.getStoredToken();
  
    // Prepare headers (don’t set Content-Type for FormData)
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
  
    const uploadOptions = {...options, headers: headers};
  
    return this.http.post<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, formData, uploadOptions);
  }
  

  /**
   * Download file
   * @param url - API endpoint URL
   * @param options - Request options
   * @returns Observable of Blob
   */
  downloadFile(url: string): Observable<Blob> {
    const token = this.getStoredToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);
    return this.http.get(`${this.API_BASE_URL}${url}`, { ...{headers}, responseType: 'blob' });
  }



  /**
   * Make a request with custom headers (overrides default headers)
   * @param method - HTTP method
   * @param url - API endpoint URL
   * @param body - Request body (optional)
   * @param customHeaders - Custom headers to use instead of defaults
   * @param options - Additional request options
   * @returns Observable of API response
   */
  requestWithCustomHeaders<T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
    url: string,
    body?: any,
    customHeaders?: { [key: string]: string },
    options?: any
  ): Observable<any> {
    const headers = new HttpHeaders(customHeaders);
    const requestOptions = { ...options, headers };
    
    switch (method.toUpperCase()) {
      case 'GET':
        return this.http.get<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, requestOptions);
      case 'POST':
        return this.http.post<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, requestOptions);
      case 'PUT':
        return this.http.put<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, requestOptions);
      case 'DELETE':
        return this.http.delete<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, requestOptions);
      case 'PATCH':
        return this.http.patch<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, requestOptions);
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }
  }

  /**
   * Make a request without authentication headers
   * @param method - HTTP method
   * @param url - API endpoint URL
   * @param body - Request body (optional)
   * @param options - Request options
   * @returns Observable of API response
   */
  requestWithoutAuth<T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
    url: string,
    body?: any,
    options?: any
  ): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });
    const requestOptions = { ...options, headers };
    
    switch (method.toUpperCase()) {
      case 'GET':
        return this.http.get<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, requestOptions);
      case 'POST':
        return this.http.post<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, requestOptions);
      case 'PUT':
        return this.http.put<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, requestOptions);
      case 'DELETE':
        return this.http.delete<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, requestOptions);
      case 'PATCH':
        return this.http.patch<ApiResponse<T>>(`${this.API_BASE_URL}${url}`, body, requestOptions);
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }
  }

}
