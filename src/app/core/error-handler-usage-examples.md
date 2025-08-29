# ErrorHandlerService Usage Examples

This service provides standardized error handling for API calls across your Angular application.

## Basic Usage

### 1. Inject the Service

```typescript
import { ErrorHandlerService, ErrorMessage } from '../../../core/error-handler.service';

constructor(private errorHandler: ErrorHandlerService) {}
```

### 2. Handle API Errors

```typescript
// In your component or service
this.httpClient.get('/api/data').subscribe({
  next: (response) => {
    // Handle success
  },
  error: (error) => {
    // Get standardized error message
    const errorMessage = this.errorHandler.handleApiError(error);
    
    // Display error to user
    alert(this.errorHandler.formatErrorForDisplay(errorMessage));
    
    // Or use the structured error object
    console.log('Error Title:', errorMessage.title);
    console.log('Error Message:', errorMessage.message);
    console.log('Error Type:', errorMessage.type);
  }
});
```

## Advanced Usage

### 1. Operation-Specific Error Messages

```typescript
// For database connections
const errorMessage = this.errorHandler.getOperationErrorMessage(
  'connection', 
  error.status, 
  error.error?.message
);

// For file uploads
const errorMessage = this.errorHandler.getOperationErrorMessage(
  'upload', 
  error.status, 
  error.error?.message
);

// For database queries
const errorMessage = this.errorHandler.getOperationErrorMessage(
  'query', 
  error.status, 
  error.error?.message
);
```

### 2. Database-Specific Error Handling

```typescript
// Handle database errors with specific error codes
const errorMessage = this.errorHandler.getDatabaseErrorMessage(error);

// Example database error codes handled:
// - ECONNREFUSED: Database server not accessible
// - ENOTFOUND: Database server not found
// - ETIMEDOUT: Connection timeout
// - ER_ACCESS_DENIED_ERROR: Authentication failed
// - ER_BAD_DB_ERROR: Database not found
// - ER_NO_SUCH_TABLE: Table not found
// - ER_PARSE_ERROR: SQL syntax error
```

### 3. File Upload Error Handling

```typescript
// Handle file upload errors
const errorMessage = this.errorHandler.getFileUploadErrorMessage(error);

// Example file upload errors handled:
// - LIMIT_FILE_SIZE: File too large
// - LIMIT_FILE_COUNT: Too many files
// - LIMIT_UNEXPECTED_FILE: Unexpected file field
```

### 4. Error Logging and Retry Logic

```typescript
// Log error for debugging
this.errorHandler.logError(error, 'User Login');

// Check if error is retryable
if (this.errorHandler.isRetryableError(error)) {
  const delay = this.errorHandler.getRetryDelay(error, retryAttempt);
  console.log(`Retrying in ${delay}ms...`);
  
  setTimeout(() => {
    // Retry the operation
    this.retryOperation();
  }, delay);
}
```

### 5. UI Integration

```typescript
// Get error icon for display
const iconClass = this.errorHandler.getErrorIcon(errorMessage);

// Get error color class for Bootstrap
const colorClass = this.errorHandler.getErrorColorClass(errorMessage);

// Format error for display
const displayText = this.errorHandler.formatErrorForDisplay(errorMessage);
```

## Complete Example Component

```typescript
import { Component } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ErrorHandlerService, ErrorMessage } from '../../../core/error-handler.service';

@Component({
  selector: 'app-example',
  template: `
    <div *ngIf="errorMessage" 
         [class]="'alert alert-' + (errorMessage.type === 'error' ? 'danger' : errorMessage.type === 'warning' ? 'warning' : 'info')">
      <i [class]="getErrorIcon(errorMessage)"></i>
      <strong>{{ errorMessage.title }}</strong>: {{ errorMessage.message }}
    </div>
    
    <button (click)="loadData()" [disabled]="isLoading">
      {{ isLoading ? 'Loading...' : 'Load Data' }}
    </button>
  `
})
export class ExampleComponent {
  isLoading = false;
  errorMessage: ErrorMessage | null = null;

  constructor(
    private http: HttpClient,
    private errorHandler: ErrorHandlerService
  ) {}

  loadData() {
    this.isLoading = true;
    this.errorMessage = null;

    this.http.get('/api/data').subscribe({
      next: (response) => {
        this.isLoading = false;
        console.log('Data loaded:', response);
      },
      error: (error) => {
        this.isLoading = false;
        
        // Get standardized error message
        this.errorMessage = this.errorHandler.handleApiError(error);
        
        // Log error for debugging
        this.errorHandler.logError(error, 'Data Loading');
        
        // Check if retryable
        if (this.errorHandler.isRetryableError(error)) {
          console.log('This error is retryable');
        }
      }
    });
  }

  getErrorIcon(error: ErrorMessage): string {
    return this.errorHandler.getErrorIcon(error);
  }
}
```

## Error Message Structure

```typescript
interface ErrorMessage {
  title: string;           // Error title (e.g., "Bad Request")
  message: string;         // Detailed error message
  type: 'error' | 'warning' | 'info';  // Error severity
  showAlert?: boolean;     // Whether to show alert
  showToast?: boolean;     // Whether to show toast
}
```

## Supported HTTP Status Codes

- **4xx Client Errors**: 400, 401, 403, 404, 405, 408, 409, 413, 415, 422, 429
- **5xx Server Errors**: 500, 501, 502, 503, 504, 507
- **Network Errors**: 0 (connection issues)

## Benefits

1. **Consistent Error Handling**: All API errors are handled the same way
2. **User-Friendly Messages**: Clear, actionable error messages
3. **Developer-Friendly**: Structured error objects with context
4. **Retry Logic**: Built-in support for retryable errors
5. **Logging**: Automatic error logging for debugging
6. **UI Integration**: Ready-to-use error display methods
7. **Extensible**: Easy to add new error types and messages
