import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpService, ApiResponse } from '../../../core/http.service';
import { AuthService } from '../../../core/auth.service';

interface FileUpload {
  id?: number;
  name: string;
  description?: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadPath: string;
  isProcessed: boolean;
  processingStatus?: string;
  processingError?: string;
  processedAt?: string;
  organizationId?: number;
  createdBy?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface UploadProgress {
  fileName: string;
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
}

@Component({
  selector: 'app-file-upload-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './file-upload-management.component.html',
  styleUrls: ['./file-upload-management.component.css']
})
export class FileUploadManagementComponent implements OnInit {
  fileUploads: FileUpload[] = [];
  showUploadForm = false;
  isEditing = false;
  editingUploadId?: number;
  loading = false;
  error: string | null = null;
  uploading = false;

  // Form data
  newUpload: Partial<FileUpload> = {
    isProcessed: false
  };

  // File upload
  selectedFiles: File[] = [];
  uploadProgress: UploadProgress[] = [];

  // Supported file types
  supportedFileTypes = [
    { value: 'csv', label: 'CSV Files', icon: 'fas fa-file-csv', extensions: ['.csv'] },
    { value: 'excel', label: 'Excel Files', icon: 'fas fa-file-excel', extensions: ['.xlsx', '.xls'] },
    { value: 'json', label: 'JSON Files', icon: 'fas fa-file-code', extensions: ['.json'] },
    { value: 'xml', label: 'XML Files', icon: 'fas fa-file-code', extensions: ['.xml'] },
    { value: 'pdf', label: 'PDF Files', icon: 'fas fa-file-pdf', extensions: ['.pdf'] },
    { value: 'image', label: 'Image Files', icon: 'fas fa-file-image', extensions: ['.jpg', '.jpeg', '.png', '.gif'] }
  ];

  constructor(
    private httpService: HttpService,
    private authService: AuthService
  ) {}

  ngOnInit() {
    this.loadFileUploads();
  }

  async loadFileUploads() {
    try {
      this.loading = true;
      this.error = null;
      const response = await this.httpService.get<FileUpload[]>('/file-uploads').toPromise();
      this.fileUploads = response?.data || [];
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to load file uploads';
      console.error('Error loading file uploads:', error);
    } finally {
      this.loading = false;
    }
  }

  showNewUploadForm() {
    this.showUploadForm = true;
    this.isEditing = false;
    this.editingUploadId = undefined;
    this.resetForm();
  }

  editUpload(upload: FileUpload) {
    this.showUploadForm = true;
    this.isEditing = true;
    this.editingUploadId = upload.id;
    this.newUpload = { ...upload };
  }

  cancelUploadForm() {
    this.showUploadForm = false;
    this.isEditing = false;
    this.editingUploadId = undefined;
    this.resetForm();
  }

  resetForm() {
    this.newUpload = {
      isProcessed: false
    };
    this.selectedFiles = [];
    this.uploadProgress = [];
  }

  onFileSelected(event: any) {
    const files = Array.from(event.target.files) as File[];
    this.selectedFiles = [...this.selectedFiles, ...files];
  }

  removeFile(index: number) {
    this.selectedFiles.splice(index, 1);
  }

  async uploadFiles() {
    if (this.selectedFiles.length === 0) {
      this.error = 'Please select files to upload';
      return;
    }

    try {
      this.uploading = true;
      this.error = null;
      this.uploadProgress = [];

      // Initialize progress for each file
      this.selectedFiles.forEach(file => {
        this.uploadProgress.push({
          fileName: file.name,
          progress: 0,
          status: 'uploading'
        });
      });

      // Upload files one by one
      for (let i = 0; i < this.selectedFiles.length; i++) {
        const file = this.selectedFiles[i];
        const progressIndex = this.uploadProgress.findIndex(p => p.fileName === file.name);
        
        try {
          // Simulate progress
          this.uploadProgress[progressIndex].progress = 25;
          this.uploadProgress[progressIndex].status = 'uploading';

          const formData = new FormData();
          formData.append('file', file);
          formData.append('name', this.newUpload.name || file.name);
          formData.append('description', this.newUpload.description || '');

          this.uploadProgress[progressIndex].progress = 50;

          const response: ApiResponse | undefined = await this.httpService.uploadFile('/file-uploads', formData).toPromise();
          
          this.uploadProgress[progressIndex].progress = 100;
          this.uploadProgress[progressIndex].status = 'completed';

          // Add to file uploads list
          if (response?.success) {
            this.fileUploads.unshift(response.data);
          }

        } catch (error: any) {
          this.uploadProgress[progressIndex].status = 'error';
          this.uploadProgress[progressIndex].error = error.error?.message || 'Upload failed';
          console.error('Error uploading file:', error);
        }
      }

      // Refresh the list
      await this.loadFileUploads();

    } catch (error: any) {
      this.error = error.error?.message || 'Failed to upload files';
      console.error('Error uploading files:', error);
    } finally {
      this.uploading = false;
    }
  }

  async deleteFileUpload(uploadId: number) {
    if (!confirm('Are you sure you want to delete this file upload?')) {
      return;
    }

    try {
      this.loading = true;
      this.error = null;
      const response: ApiResponse | undefined = await this.httpService.delete(`/file-uploads/${uploadId}`).toPromise();
      
      if (response?.success) {
        await this.loadFileUploads();
      } else {
        this.error = response?.message || 'Failed to delete file upload';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to delete file upload';
      console.error('Error deleting file upload:', error);
    } finally {
      this.loading = false;
    }
  }

  async processFile(upload: FileUpload) {
    if (!upload.id) return;

    try {
      this.loading = true;
      this.error = null;
      const response: ApiResponse | undefined = await this.httpService.post(`/file-uploads/${upload.id}/process`, {}).toPromise();
      
      if (response?.success) {
        await this.loadFileUploads();
        alert('File processing started successfully!');
      } else {
        this.error = response?.message || 'Failed to process file';
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to process file';
      console.error('Error processing file:', error);
    } finally {
      this.loading = false;
    }
  }

  async downloadFile(upload: FileUpload) {
    if (!upload.id) return;

    try {
      const response = await this.httpService.downloadFile(`/file-uploads/${upload.id}/download`).toPromise();
      // Handle file download
      if (response) {
        const blob = new Blob([response], { type: upload.fileType });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = upload.fileName;
        link.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (error: any) {
      this.error = error.error?.message || 'Failed to download file';
      console.error('Error downloading file:', error);
    }
  }

  // Helper methods
  getFileTypeIcon(fileType: string): string {
    const typeInfo = this.supportedFileTypes.find(t => t.value === fileType);
    return typeInfo?.icon || 'fas fa-file';
  }

  getFileTypeLabel(fileType: string): string {
    const typeInfo = this.supportedFileTypes.find(t => t.value === fileType);
    return typeInfo?.label || fileType;
  }

  getFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  getProcessingStatusClass(upload: FileUpload): string {
    if (upload.processingError) {
      return 'text-danger';
    } else if (upload.isProcessed) {
      return 'text-success';
    } else if (upload.processingStatus === 'processing') {
      return 'text-warning';
    } else {
      return 'text-muted';
    }
  }

  getProcessingStatusText(upload: FileUpload): string {
    if (upload.processingError) {
      return 'Processing Failed';
    } else if (upload.isProcessed) {
      return 'Processed';
    } else if (upload.processingStatus === 'processing') {
      return 'Processing...';
    } else {
      return 'Not Processed';
    }
  }

  getProgressBarClass(status: string): string {
    switch (status) {
      case 'completed':
        return 'bg-success';
      case 'error':
        return 'bg-danger';
      case 'processing':
        return 'bg-warning';
      default:
        return 'bg-primary';
    }
  }

  clearUploadProgress() {
    this.uploadProgress = [];
  }
}
