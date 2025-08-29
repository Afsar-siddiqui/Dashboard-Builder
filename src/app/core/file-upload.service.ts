import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import * as XLSX from 'xlsx';

export interface FileUploadResult {
  success: boolean;
  data?: any[];
  columns?: string[];
  error?: string;
  fileName: string;
  fileSize: number;
  uploadTime: Date;
  recordCount: number;
}

export interface FileProcessingOptions {
  hasHeader: boolean;
  delimiter: string;
  encoding: string;
  maxRows: number;
  skipEmptyRows: boolean;
  sheetIndex?: number; // For Excel files
}

export interface UploadProgress {
  fileName: string;
  fileSize: number;
  bytesLoaded: number;
  percentage: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  startTime: Date;
  estimatedTimeRemaining?: number;
  speed?: number; // bytes per second
}

@Injectable({
  providedIn: 'root'
})
export class FileUploadService {
  private uploadHistorySubject = new BehaviorSubject<FileUploadResult[]>([]);
  public uploadHistory$ = this.uploadHistorySubject.asObservable();

  private uploadProgressSubject = new BehaviorSubject<UploadProgress | null>(null);
  public uploadProgress$ = this.uploadProgressSubject.asObservable();

  constructor() {}

  /**
   * Process uploaded file and return structured data with progress tracking
   */
  processFile(file: File, options: FileProcessingOptions = this.getDefaultOptions()): Observable<FileUploadResult> {
    return new Observable(observer => {
      const startTime = new Date();
      
      // Initialize progress tracking
      const progress: UploadProgress = {
        fileName: file.name,
        fileSize: file.size,
        bytesLoaded: 0,
        percentage: 0,
        status: 'uploading',
        startTime: startTime
      };
      
      this.uploadProgressSubject.next(progress);

      // Handle Excel files differently - read as ArrayBuffer
      if (file.type.includes('excel') || file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        this.processExcelFile(file, options, startTime, observer, progress);
      } else {
        // Handle text-based files (CSV, JSON)
        this.processTextFile(file, options, startTime, observer, progress);
      }
    });
  }

  /**
   * Process Excel files using ArrayBuffer with progress tracking
   */
  private processExcelFile(file: File, options: FileProcessingOptions, startTime: Date, observer: any, progress: UploadProgress): void {
    const reader = new FileReader();
    
    // Update progress to processing state
    progress.status = 'processing';
    progress.percentage = 50; // File read is 50% of the process
    this.uploadProgressSubject.next(progress);
    
    reader.onload = (e: any) => {
      try {
        const arrayBuffer = e.target.result;
        
        // Update progress to 75% - file read complete, now processing
        progress.percentage = 75;
        this.uploadProgressSubject.next(progress);
        
        const result = this.processExcel(arrayBuffer, file, options, startTime);
        
        if (result.success) {
          this.addToHistory(result);
          // Update progress to completed
          progress.status = 'completed';
          progress.percentage = 100;
          progress.bytesLoaded = file.size;
          this.uploadProgressSubject.next(progress);
        } else {
          // Update progress to error
          progress.status = 'error';
          this.uploadProgressSubject.next(progress);
        }
        
        observer.next(result);
        observer.complete();
      } catch (error) {
        const errorResult: FileUploadResult = {
          success: false,
          error: `Excel processing error: ${error}`,
          fileName: file.name,
          fileSize: file.size,
          uploadTime: startTime,
          recordCount: 0
        };
        
        // Update progress to error
        progress.status = 'error';
        this.uploadProgressSubject.next(progress);
        
        observer.next(errorResult);
        observer.complete();
      }
    };

    reader.onerror = () => {
      const errorResult: FileUploadResult = {
        success: false,
        error: 'Failed to read Excel file',
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: 0
      };
      
      // Update progress to error
      progress.status = 'error';
      this.uploadProgressSubject.next(progress);
      
      observer.next(errorResult);
      observer.complete();
    };

    reader.readAsArrayBuffer(file);
  }

  /**
   * Process text-based files (CSV, JSON) with progress tracking
   */
  private processTextFile(file: File, options: FileProcessingOptions, startTime: Date, observer: any, progress: UploadProgress): void {
    const reader = new FileReader();

    // Update progress to processing state
    progress.status = 'processing';
    progress.percentage = 50;
    this.uploadProgressSubject.next(progress);

    reader.onload = (e: any) => {
      try {
        const content = e.target.result;
        
        // Update progress to 75% - file read complete, now processing
        progress.percentage = 75;
        this.uploadProgressSubject.next(progress);
        
        let result: FileUploadResult;

        if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
          result = this.processCSV(content, file, options, startTime);
        } else if (file.type === 'application/json' || file.name.endsWith('.json')) {
          result = this.processJSON(content, file, startTime);
        } else {
          result = {
            success: false,
            error: 'Unsupported file type',
            fileName: file.name,
            fileSize: file.size,
            uploadTime: startTime,
            recordCount: 0
          };
        }

        if (result.success) {
          this.addToHistory(result);
          // Update progress to completed
          progress.status = 'completed';
          progress.percentage = 100;
          progress.bytesLoaded = file.size;
          this.uploadProgressSubject.next(progress);
        } else {
          // Update progress to error
          progress.status = 'error';
          this.uploadProgressSubject.next(progress);
        }

        observer.next(result);
        observer.complete();
      } catch (error) {
        const errorResult: FileUploadResult = {
          success: false,
          error: `Processing error: ${error}`,
          fileName: file.name,
          fileSize: file.size,
          uploadTime: startTime,
          recordCount: 0
        };
        
        // Update progress to error
        progress.status = 'error';
        this.uploadProgressSubject.next(progress);
        
        observer.next(errorResult);
        observer.complete();
      }
    };

    reader.onerror = () => {
      const errorResult: FileUploadResult = {
        success: false,
        error: 'Failed to read file',
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: 0
      };
      
      // Update progress to error
      progress.status = 'error';
      this.uploadProgressSubject.next(progress);
      
      observer.next(errorResult);
      observer.complete();
    };

    reader.readAsText(file, options.encoding);
  }

  /**
   * Simulate upload progress for large files (useful for network uploads)
   */
  simulateUploadProgress(file: File, options: FileProcessingOptions = this.getDefaultOptions()): Observable<FileUploadResult> {
    return new Observable(observer => {
      const startTime = new Date();
      
      // Initialize progress tracking
      const progress: UploadProgress = {
        fileName: file.name,
        fileSize: file.size,
        bytesLoaded: 0,
        percentage: 0,
        status: 'uploading',
        startTime: startTime
      };
      
      this.uploadProgressSubject.next(progress);

      // Simulate upload progress
      const interval = setInterval(() => {
        if (progress.percentage < 90) {
          progress.percentage += Math.random() * 10;
          progress.bytesLoaded = Math.floor((progress.percentage / 100) * file.size);
          
          // Calculate speed and estimated time
          const elapsed = Date.now() - startTime.getTime();
          progress.speed = progress.bytesLoaded / (elapsed / 1000);
          progress.estimatedTimeRemaining = Math.floor((file.size - progress.bytesLoaded) / progress.speed);
          
          this.uploadProgressSubject.next(progress);
        } else {
          clearInterval(interval);
          
          // Update to processing state
          progress.status = 'processing';
          progress.percentage = 95;
          this.uploadProgressSubject.next(progress);
          
          // Process the file
          setTimeout(() => {
            this.processFile(file, options).subscribe(result => {
              if (result.success) {
                progress.status = 'completed';
                progress.percentage = 100;
                progress.bytesLoaded = file.size;
              } else {
                progress.status = 'error';
              }
              this.uploadProgressSubject.next(progress);
              observer.next(result);
              observer.complete();
            });
          }, 500);
        }
      }, 100);
    });
  }

  /**
   * Get current upload progress
   */
  getCurrentProgress(): UploadProgress | null {
    return this.uploadProgressSubject.value;
  }

  /**
   * Clear current upload progress
   */
  clearProgress(): void {
    this.uploadProgressSubject.next(null);
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Format time for display
   */
  formatTime(seconds: number): string {
    if (seconds < 60) return `${Math.floor(seconds)}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
    return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  }

  /**
   * Process CSV content
   */
  private processCSV(content: string, file: File, options: FileProcessingOptions, startTime: Date): FileUploadResult {
    const lines = content.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      return {
        success: false,
        error: 'Empty CSV file',
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: 0
      };
    }

    let data: any[] = [];
    let columns: string[] = [];

    if (options.hasHeader) {
      columns = this.parseCSVLine(lines[0], options.delimiter);
      data = lines.slice(1).map(line => this.parseCSVLine(line, options.delimiter));
    } else {
      // Generate column names if no header
      const firstDataLine = this.parseCSVLine(lines[0], options.delimiter);
      columns = firstDataLine.map((_, index) => `Column_${index + 1}`);
      data = lines.map(line => this.parseCSVLine(line, options.delimiter));
    }

    // Apply options
    if (options.maxRows > 0) {
      data = data.slice(0, options.maxRows);
    }

    if (options.skipEmptyRows) {
      data = data.filter(row => row.some((cell: any) => cell.trim() !== ''));
    }

    // Convert to objects
    const processedData = data.map(row => {
      const obj: any = {};
      columns.forEach((col, index) => {
        obj[col] = this.parseValue(row[index]);
      });
      return obj;
    });

    return {
      success: true,
      data: processedData,
      columns,
      fileName: file.name,
      fileSize: file.size,
      uploadTime: startTime,
      recordCount: processedData.length
    };
  }

  /**
   * Process Excel content using ArrayBuffer with xlsx library
   * 
   * This implementation provides full Excel parsing for .xlsx and .xls files
   * using the xlsx library for robust Excel support
   */
  private processExcel(arrayBuffer: ArrayBuffer, file: File, options: FileProcessingOptions, startTime: Date): FileUploadResult {
    try {
      // Use xlsx library to parse Excel files with proper date handling
      const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
      
      // Get sheet names
      const sheetNames = workbook.SheetNames;
      
      if (sheetNames.length === 0) {
        return {
          success: false,
          error: 'No sheets found in Excel file',
          fileName: file.name,
          fileSize: file.size,
          uploadTime: startTime,
          recordCount: 0
        };
      }

      // Get the specified sheet or first sheet
      const sheetIndex = options.sheetIndex || 0;
      const sheetName = sheetNames[sheetIndex] || sheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      if (!worksheet) {
        return {
          success: false,
          error: `Sheet '${sheetName}' not found in Excel file`,
          fileName: file.name,
          fileSize: file.size,
          uploadTime: startTime,
          recordCount: 0
        };
      }

      // Convert sheet to JSON with options
      let rawData = XLSX.utils.sheet_to_json(worksheet);
      
      if (!Array.isArray(rawData)) {
        rawData = [rawData];
      }

      if (rawData.length === 0) {
        return {
          success: false,
          error: 'No data found in Excel sheet',
          fileName: file.name,
          fileSize: file.size,
          uploadTime: startTime,
          recordCount: 0
        };
      }

      // Extract columns from first row
      let columns: string[];
      if (options.hasHeader && rawData.length > 0) {
        const firstRow = rawData[0] as Record<string, any>;
        columns = Object.keys(firstRow);
        // Remove header row from data
        rawData = rawData.slice(1);
      } else {
        // Generate column names if no header
        const firstRow = rawData[0] as Record<string, any>;
        columns = Object.keys(firstRow).map((_, index) => `Column_${index + 1}`);
      }

      // Apply processing options
      let processedData = rawData;

      // Apply max rows limit
      if (options.maxRows > 0) {
        processedData = processedData.slice(0, options.maxRows);
      }

      // Skip empty rows if specified
      if (options.skipEmptyRows) {
        processedData = processedData.filter(row => {
          const rowObj = row as Record<string, any>;
          return Object.values(rowObj).some(value => 
            value !== null && value !== undefined && value !== ''
          );
        });
      }

      // Parse values to appropriate types
      processedData = processedData.map(row => {
        const parsedRow: Record<string, any> = {};
        const rowObj = row as Record<string, any>;
        columns.forEach(col => {
          parsedRow[col] = this.parseExcelValue(rowObj[col]);
        });
        return parsedRow;
      });

      return {
        success: true,
        data: processedData,
        columns,
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: processedData.length
      };

    } catch (error) {
      return {
        success: false,
        error: `Excel parsing failed: ${error}`,
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: 0
      };
    }
  }

  /**
   * Parse Excel cell value to appropriate type
   */
  private parseExcelValue(value: any): any {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    // If it's already a Date object (from xlsx parsing)
    if (value instanceof Date) {
      return value;
    }

    // If it's already a number
    if (typeof value === 'number') {
      // Check if it might be an Excel serial date
      // Excel dates start from January 1, 1900 (serial number 1)
      // Be more conservative: only convert if it's in a reasonable date range
      // and if it's not an integer (most IDs are integers)
      // Also avoid converting very large numbers that are likely IDs
      if (value > 1 && value < 100000 && !Number.isInteger(value) && value < 10000) {
        // This could be an Excel serial date, try to convert it
        try {
          // Excel dates are days since January 1, 1900
          // Note: Excel incorrectly treats 1900 as a leap year, so we need to adjust
          const excelEpoch = new Date(1900, 0, 1);
          const date = new Date(excelEpoch.getTime() + (value - 1) * 24 * 60 * 60 * 1000);
          
          // Validate the date (should be reasonable)
          if (date.getFullYear() >= 1900 && date.getFullYear() <= 2100) {
            return date;
          }
        } catch (e) {
          // If date conversion fails, return as number
        }
      }
      return value;
    }

    // If it's already a boolean
    if (typeof value === 'boolean') {
      return value;
    }

    // Convert string to appropriate type
    const stringValue = String(value);

    // Try to parse as number
    const num = Number(stringValue);
    if (!isNaN(num) && stringValue.trim() !== '') {
      return num;
    }

    // Try to parse as boolean
    if (stringValue.toLowerCase() === 'true') return true;
    if (stringValue.toLowerCase() === 'false') return false;

    // Try to parse as date
    const date = new Date(stringValue);
    if (!isNaN(date.getTime())) {
      return date;
    }

    // Return as string
    return stringValue;
  }

  /**
   * Process JSON content
   */
  private processJSON(content: string, file: File, startTime: Date): FileUploadResult {
    try {
      const parsed = JSON.parse(content);
      let data: any[];
      let columns: string[] = [];

      if (Array.isArray(parsed)) {
        data = parsed;
        if (data.length > 0) {
          columns = Object.keys(data[0]);
        }
      } else if (parsed.data && Array.isArray(parsed.data)) {
        data = parsed.data;
        if (data.length > 0) {
          columns = Object.keys(data[0]);
        }
      } else {
        // Single object or other structure
        data = [parsed];
        columns = Object.keys(parsed);
      }

      return {
        success: true,
        data,
        columns,
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: data.length
      };
    } catch (error) {
      return {
        success: false,
        error: `Invalid JSON: ${error}`,
        fileName: file.name,
        fileSize: file.size,
        uploadTime: startTime,
        recordCount: 0
      };
    }
  }

  /**
   * Parse CSV line with proper handling of quoted fields
   */
  private parseCSVLine(line: string, delimiter: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    result.push(current.trim());
    return result.map(field => field.replace(/^"|"$/g, '')); // Remove surrounding quotes
  }

  /**
   * Parse value to appropriate type
   */
  private parseValue(value: string): any {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    // Try to parse as number
    const num = Number(value);
    if (!isNaN(num) && value.trim() !== '') {
      return num;
    }

    // Try to parse as boolean
    if (value.toLowerCase() === 'true') return true;
    if (value.toLowerCase() === 'false') return false;

    // Try to parse as date
    const date = new Date(value);
    if (!isNaN(date.getTime())) {
      return date;
    }

    // Return as string
    return value;
  }

  /**
   * Get default processing options
   */
  getDefaultOptions(): FileProcessingOptions {
    return {
      hasHeader: true,
      delimiter: ',',
      encoding: 'UTF-8',
      maxRows: 1000,
      skipEmptyRows: true,
      sheetIndex: 0
    };
  }

  /**
   * Add result to upload history
   */
  private addToHistory(result: FileUploadResult): void {
    const current = this.uploadHistorySubject.value;
    const updated = [result, ...current].slice(0, 50); // Keep last 50 uploads
    this.uploadHistorySubject.next(updated);
  }

  /**
   * Get upload history
   */
  getUploadHistory(): FileUploadResult[] {
    return this.uploadHistorySubject.value;
  }

  /**
   * Clear upload history
   */
  clearUploadHistory(): void {
    this.uploadHistorySubject.next([]);
  }

  /**
   * Export data to CSV
   */
  exportToCSV(data: any[], columns: string[], filename: string = 'export.csv'): void {
    const csvContent = this.convertToCSV(data, columns);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Export data to Excel (.xlsx) format using xlsx library
   */
  exportToExcel(data: any[], columns: string[], filename: string = 'export.xlsx'): void {
    try {
      // Create workbook and worksheet
      const workbook = XLSX.utils.book_new();
      
      // Convert data to worksheet format
      const worksheetData = data.map(row => {
        const rowData: any[] = [];
        columns.forEach(col => {
          rowData.push(row[col] || '');
        });
        return rowData;
      });

      // Add header row if data exists
      if (data.length > 0) {
        worksheetData.unshift(columns);
      }

      // Create worksheet
      const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');

      // Generate Excel file
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      
      // Create blob and download
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
    } catch (error) {
      console.error('Excel export failed:', error);
      // Fallback to CSV export
      this.exportToCSV(data, columns, filename.replace('.xlsx', '.csv'));
    }
  }

  /**
   * Convert data to CSV format
   */
  private convertToCSV(data: any[], columns: string[]): string {
    const header = columns.join(',');
    const rows = data.map(row => 
      columns.map(col => {
        const value = row[col];
        if (value === null || value === undefined) return '';
        const stringValue = String(value);
        // Escape quotes and wrap in quotes if contains comma or quote
        if (stringValue.includes(',') || stringValue.includes('"')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      }).join(',')
    );
    
    return [header, ...rows].join('\n');
  }

  /**
   * Get available sheets from Excel file
   */
  getExcelSheets(file: File): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        try {
          const workbook = XLSX.read(e.target.result, { type: 'array' });
          resolve(workbook.SheetNames);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read Excel file'));
      reader.readAsArrayBuffer(file);
    });
  }
}
