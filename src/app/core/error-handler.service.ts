import { Injectable } from '@angular/core';

export interface ApiError {
  status: number;
  message: string;
  details?: any;
  timestamp: Date;
}

export interface ErrorMessage {
  title: string;
  message: string;
  type: 'error' | 'warning' | 'info';
  showAlert?: boolean;
  showToast?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ErrorHandlerService {

  /**
   * Get standardized error message based on HTTP status code
   * @param statusCode - HTTP status code
   * @param customMessage - Custom error message from API response
   * @returns Standardized error message object
   */
  getErrorMessage(statusCode: number, customMessage?: string): ErrorMessage {
    let title = '';
    let message = '';
    let type: 'error' | 'warning' | 'info' = 'error';

    switch (statusCode) {
      // Client Errors (4xx)
      case 400:
        title = 'Bad Request';
        message = customMessage || 'The request was malformed or contains invalid parameters.';
        break;
      case 401:
        title = 'Unauthorized';
        message = customMessage || 'Authentication is required to access this resource.';
        break;
      case 403:
        title = 'Forbidden';
        message = customMessage || 'You do not have permission to access this resource.';
        break;
      case 404:
        title = 'Not Found';
        message = customMessage || 'The requested resource was not found.';
        break;
      case 405:
        title = 'Method Not Allowed';
        message = customMessage || 'The HTTP method is not supported for this endpoint.';
        break;
      case 408:
        title = 'Request Timeout';
        message = customMessage || 'The request timed out. Please try again.';
        break;
      case 409:
        title = 'Conflict';
        message = customMessage || 'The request conflicts with the current state of the resource.';
        break;
      case 413:
        title = 'Payload Too Large';
        message = customMessage || 'The file size exceeds the maximum allowed limit.';
        break;
      case 415:
        title = 'Unsupported Media Type';
        message = customMessage || 'The file format is not supported.';
        break;
      case 422:
        title = 'Unprocessable Entity';
        message = customMessage || 'The request data cannot be processed.';
        break;
      case 429:
        title = 'Too Many Requests';
        message = customMessage || 'Rate limit exceeded. Please try again later.';
        type = 'warning';
        break;

      // Server Errors (5xx)
      case 500:
        title = 'Internal Server Error';
        message = customMessage || 'An unexpected error occurred on the server.';
        break;
      case 501:
        title = 'Not Implemented';
        message = customMessage || 'The requested functionality is not implemented.';
        break;
      case 502:
        title = 'Bad Gateway';
        message = customMessage || 'The server received an invalid response from an upstream server.';
        break;
      case 503:
        title = 'Service Unavailable';
        message = customMessage || 'The service is temporarily unavailable. Please try again later.';
        type = 'warning';
        break;
      case 504:
        title = 'Gateway Timeout';
        message = customMessage || 'The server did not receive a timely response from an upstream server.';
        break;
      case 507:
        title = 'Insufficient Storage';
        message = customMessage || 'Server storage space has been exceeded.';
        break;

      // Network Errors
      case 0:
        title = 'Network Error';
        message = customMessage || 'Unable to connect to the server. Please check your internet connection.';
        break;

      default:
        title = `Error ${statusCode}`;
        message = customMessage || 'An unexpected error occurred.';
    }

    return {
      title,
      message,
      type,
      showAlert: true,
      showToast: true
    };
  }

  /**
   * Handle API error and return standardized error message
   * @param error - Error object from HTTP request
   * @returns Standardized error message object
   */
  handleApiError(error: any): ErrorMessage {
    let statusCode = 0;
    let customMessage = '';

    // Extract status code and message from different error formats
    if (error.status) {
      statusCode = error.status;
    } else if (error.statusCode) {
      statusCode = error.statusCode;
    }

    if (error.error?.message) {
      customMessage = error.error.message;
    } else if (error.message) {
      customMessage = error.message;
    } else if (error.error) {
      customMessage = typeof error.error === 'string' ? error.error : JSON.stringify(error.error);
    }

    return this.getErrorMessage(statusCode, customMessage);
  }

  /**
   * Get user-friendly error message for specific operations
   * @param operation - The operation that failed (e.g., 'upload', 'connection', 'query')
   * @param statusCode - HTTP status code
   * @param customMessage - Custom error message from API
   * @returns User-friendly error message
   */
  getOperationErrorMessage(operation: string, statusCode: number, customMessage?: string): ErrorMessage {
    const baseError = this.getErrorMessage(statusCode, customMessage);
    
    // Add operation-specific context
    let operationContext = '';
    switch (operation.toLowerCase()) {
      case 'upload':
        operationContext = 'File upload failed: ';
        break;
      case 'connection':
        operationContext = 'Database connection failed: ';
        break;
      case 'query':
        operationContext = 'Database query failed: ';
        break;
      case 'schema':
        operationContext = 'Schema retrieval failed: ';
        break;
      case 'api':
        operationContext = 'API request failed: ';
        break;
      case 'auth':
        operationContext = 'Authentication failed: ';
        break;
      default:
        operationContext = 'Operation failed: ';
    }

    return {
      ...baseError,
      message: operationContext + baseError.message
    };
  }

  /**
   * Get error message for database-specific errors
   * @param error - Database error object
   * @returns Database-specific error message
   */
  getDatabaseErrorMessage(error: any): ErrorMessage {
    let statusCode = 500;
    let customMessage = '';

    // Handle common database error codes
    if (error.code) {
      switch (error.code) {
        case 'ECONNREFUSED':
          statusCode = 503;
          customMessage = 'Database server is not accessible. Please check if the database is running.';
          break;
        case 'ENOTFOUND':
          statusCode = 404;
          customMessage = 'Database server not found. Please verify the host and port settings.';
          break;
        case 'ETIMEDOUT':
          statusCode = 408;
          customMessage = 'Database connection timed out. Please check your network connection.';
          break;
        case 'ER_ACCESS_DENIED_ERROR':
        case 'ELOGIN':
          statusCode = 401;
          customMessage = 'Database authentication failed. Please check your username and password.';
          break;
        case 'ER_BAD_DB_ERROR':
          statusCode = 404;
          customMessage = 'Database not found. Please verify the database name.';
          break;
        case 'ER_NO_SUCH_TABLE':
          statusCode = 404;
          customMessage = 'Table not found. Please verify the table name.';
          break;
        case 'ER_PARSE_ERROR':
          statusCode = 400;
          customMessage = 'SQL syntax error. Please check your query.';
          break;
        default:
          customMessage = error.message || 'Database operation failed.';
      }
    } else {
      customMessage = error.message || 'Database operation failed.';
    }

    return this.getErrorMessage(statusCode, customMessage);
  }

  /**
   * Get error message for file upload errors
   * @param error - File upload error object
   * @returns File upload error message
   */
  getFileUploadErrorMessage(error: any): ErrorMessage {
    let statusCode = 500;
    let customMessage = '';

    if (error.name === 'MulterError') {
      switch (error.code) {
        case 'LIMIT_FILE_SIZE':
          statusCode = 413;
          customMessage = 'File size exceeds the maximum allowed limit.';
          break;
        case 'LIMIT_FILE_COUNT':
          statusCode = 413;
          customMessage = 'Too many files uploaded at once.';
          break;
        case 'LIMIT_UNEXPECTED_FILE':
          statusCode = 400;
          customMessage = 'Unexpected file field in upload.';
          break;
        default:
          customMessage = 'File upload failed.';
      }
    } else if (error.status) {
      statusCode = error.status;
      customMessage = error.message || 'File upload failed.';
    } else {
      customMessage = error.message || 'File upload failed.';
    }

    return this.getErrorMessage(statusCode, customMessage);
  }

  /**
   * Log error for debugging purposes
   * @param error - Error object
   * @param context - Additional context information
   */
  logError(error: any, context?: string): void {
    const timestamp = new Date().toISOString();
    const errorInfo = {
      timestamp,
      context: context || 'API Call',
      error: {
        message: error.message,
        status: error.status,
        statusCode: error.statusCode,
        code: error.code,
        stack: error.stack
      }
    };

    console.error('API Error:', errorInfo);
    
    // In production, you might want to send this to a logging service
    // this.sendToLoggingService(errorInfo);
  }

  /**
   * Check if error is retryable
   * @param error - Error object
   * @returns True if the error is retryable
   */
  isRetryableError(error: any): boolean {
    const statusCode = error.status || error.statusCode || 0;
    
    // Retryable status codes
    const retryableCodes = [408, 429, 500, 502, 503, 504];
    
    // Retryable error codes
    const retryableErrorCodes = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND'];
    
    return retryableCodes.includes(statusCode) || 
           retryableErrorCodes.includes(error.code) ||
           statusCode === 0; // Network errors
  }

  /**
   * Get retry delay recommendation
   * @param error - Error object
   * @param attempt - Current retry attempt number
   * @returns Recommended delay in milliseconds
   */
  getRetryDelay(error: any, attempt: number): number {
    const baseDelay = 1000; // 1 second
    const maxDelay = 30000; // 30 seconds
    
    // Exponential backoff with jitter
    const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
    const jitter = Math.random() * 0.1 * delay; // 10% jitter
    
    return delay + jitter;
  }

  /**
   * Format error for display in UI
   * @param error - Error message object
   * @returns Formatted error string
   */
  formatErrorForDisplay(error: ErrorMessage): string {
    if (error.title && error.message) {
      return `${error.title}: ${error.message}`;
    }
    return error.message || 'An unexpected error occurred.';
  }

  /**
   * Get error icon based on error type
   * @param error - Error message object
   * @returns FontAwesome icon class
   */
  getErrorIcon(error: ErrorMessage): string {
    switch (error.type) {
      case 'error':
        return 'fas fa-exclamation-circle';
      case 'warning':
        return 'fas fa-exclamation-triangle';
      case 'info':
        return 'fas fa-info-circle';
      default:
        return 'fas fa-exclamation-circle';
    }
  }

  /**
   * Get error color class for Bootstrap
   * @param error - Error message object
   * @returns Bootstrap color class
   */
  getErrorColorClass(error: ErrorMessage): string {
    switch (error.type) {
      case 'error':
        return 'text-danger';
      case 'warning':
        return 'text-warning';
      case 'info':
        return 'text-info';
      default:
        return 'text-danger';
    }
  }
}
