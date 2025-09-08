import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService, CreateUserRequest } from '../../../core/auth.service';

interface Role {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
}

interface User {
  id: number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  displayName?: string;
  roleName?: string;
  isActive: boolean;
  isVerified: boolean;
  createdAt: string;
  lastLoginAt?: string;
  organizationId?: number;
}

@Component({
  selector: 'app-user-management',
  templateUrl: './user-management.component.html',
  styleUrls: ['./user-management.component.css']
})
export class UserManagementComponent implements OnInit {
  createUserForm: FormGroup;
  editUserForm: FormGroup;
  availableRoles: Role[] = [];
  selectedRole: Role | null = null;
  users: User[] = [];
  isCreating = false;
  isEditing = false;
  isDeleting = false;
  hidePassword = true;
  hideEditPassword = true;
  alertMessage = '';
  alertType = '';
  editingUserId: number | null = null;
  showCreateForm = false;
  searchTerm = '';
  currentPage = 1;
  itemsPerPage = 10;
  totalUsers = 0;
  private searchTimeout: any;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService
  ) {
    this.createUserForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      username: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      firstName: ['', [Validators.required]],
      lastName: ['', [Validators.required]],
      displayName: [''],
      roleName: ['', [Validators.required]],
      organizationId: [''],
      isActive: [true],
      isVerified: [false]
    });

    this.editUserForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      username: ['', [Validators.required]],
      password: ['', [Validators.minLength(6)]],
      firstName: ['', [Validators.required]],
      lastName: ['', [Validators.required]],
      displayName: [''],
      roleName: ['', [Validators.required]],
      organizationId: [''],
      isActive: [true],
      isVerified: [false]
    });
  }

  ngOnInit(): void {
    console.log('UserManagementComponent - Initializing...');
    this.loadRoles();
    this.loadUsers();
    
    // Watch for role changes
    this.createUserForm.get('roleName')?.valueChanges.subscribe(roleName => {
      this.selectedRole = this.availableRoles.find(role => role.name === roleName) || null;
    });

    this.editUserForm.get('roleName')?.valueChanges.subscribe(roleName => {
      this.selectedRole = this.availableRoles.find(role => role.name === roleName) || null;
    });
  }

  loadRoles(): void {
    console.log('UserManagementComponent - Loading roles...');
    this.authService.getRoles().subscribe({
      next: (response) => {
        console.log('UserManagementComponent - Roles loaded:', response);
        if (response.success && response.data && response.data.roles) {
          this.availableRoles = response.data.roles;
        } else {
          console.error('UserManagementComponent - Invalid roles response:', response);
          this.showAlert('Failed to load roles', 'danger');
        }
      },
      error: (error) => {
        console.error('UserManagementComponent - Error loading roles:', error);
        this.showAlert('Failed to load roles', 'danger');
      }
    });
  }

  loadUsers(): void {
    console.log('UserManagementComponent - Loading users...');
    
    // Build query parameters for pagination and search
    const params = new URLSearchParams();
    params.set('page', this.currentPage.toString());
    params.set('limit', this.itemsPerPage.toString());
    if (this.searchTerm) {
      params.set('search', this.searchTerm);
    }
    
    const url = `/auth/users?${params.toString()}`;
    console.log('UserManagementComponent - API URL:', url);
    
    this.authService.getAll(url).subscribe({
      next: (response) => {
        console.log('UserManagementComponent - Users loaded:', response);
        if (response.success && response.data) {
          this.users = response.data;
          
          // Update pagination info from server response
          if (response.pagination) {
            this.totalUsers = response.pagination.total;
            this.currentPage = response.pagination.page;
            this.itemsPerPage = response.pagination.limit;
          } else {
            // Fallback to client-side pagination if server doesn't provide pagination info
            this.totalUsers = this.users.length;
          }
        } else {
          this.users = [];
          this.totalUsers = 0;
        }
      },
      error: (error) => {
        console.error('UserManagementComponent - Error loading users:', error);
        this.showAlert('Failed to load users', 'danger');
        this.users = [];
        this.totalUsers = 0;
      }
    });
  }

  refreshUsers(): void {
    this.loadUsers();
    this.showAlert('Users refreshed successfully', 'success');
  }

  get filteredUsers(): User[] {
    // With server-side search, we just return the users as they come from the server
    // The server already handles filtering based on the search term
    return this.users;
  }

  get paginatedUsers(): User[] {
    // With server-side pagination, we just return the users as they come from the server
    // The server already handles pagination, so we don't need to slice the array
    return this.users;
  }

  get totalPages(): number {
    return Math.ceil(this.totalUsers / this.itemsPerPage);
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadUsers(); // Reload data from server with new page
  }

  onSearchChange(): void {
    this.currentPage = 1; // Reset to first page when searching
    // Debounce search to avoid too many API calls
    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.loadUsers(); // Reload data from server with search term
    }, 500); // 500ms delay
  }

  onItemsPerPageChange(): void {
    this.currentPage = 1; // Reset to first page when changing items per page
    this.loadUsers(); // Reload data from server with new limit
  }

  editUser(user: User): void {
    this.editingUserId = user.id;
    this.isEditing = true;
    this.showCreateForm = false;
    
    this.editUserForm.patchValue({
      email: user.email,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      displayName: user.displayName || '',
      roleName: user.roleName,
      organizationId: user.organizationId || '',
      isActive: user.isActive,
      isVerified: user.isVerified
    });

    // Clear password field for editing
    this.editUserForm.get('password')?.setValue('');
  }

  onUpdateUser(): void {
    if (this.editUserForm.valid && this.editingUserId) {
      this.isCreating = true;
      
      const formData = this.editUserForm.value;
      const updateData: any = {
        email: formData.email,
        username: formData.username,
        firstName: formData.firstName,
        lastName: formData.lastName,
        displayName: formData.displayName,
        roleName: formData.roleName,
        //organizationId: formData.organizationId ? parseInt(formData.organizationId) : null,
        isActive: formData.isActive,
        isVerified: formData.isVerified
      };

      // Only include password if it's provided
      if (formData.password && formData.password.trim()) {
        updateData.password = formData.password;
      }

      // Call the API to update user
      this.authService.updateUser(this.editingUserId, updateData).subscribe({
        next: (response) => {
          console.log('User updated:', response);
          if (response.success) {
            // Update the user in the local array with the complete response data
            const userIndex = this.users.findIndex(u => u.id === this.editingUserId);
            if (userIndex !== -1) {
              this.users[userIndex] = response.data; // response.data is a single user object with role info
            }
            
            this.showAlert(response.message || 'User updated successfully', 'success');
            this.resetForm();
          } else {
            this.showAlert('Failed to update user', 'danger');
          }
          this.isCreating = false;
          this.isEditing = false;
          this.editingUserId = null;
          this.showCreateForm = true;
        },
        error: (error) => {
          console.error('Error updating user:', error);
          this.showAlert('Failed to update user', 'danger');
          this.isCreating = false;
        }
      });
    }
  }

  deleteUser(user: User): void {
    if (confirm(`Are you sure you want to delete user "${user.email}"?`)) {
      this.isDeleting = true;
      
      // Call the API to delete user
      this.authService.delete(`/auth/users/${user.id}`).subscribe({
        next: (response) => {
          console.log('User deleted:', response);
          if (response.success) {
            // Remove from local array
            this.users = this.users.filter(u => u.id !== user.id);
            this.totalUsers = this.users.length;
            
            this.showAlert(response.message || 'User deleted successfully', 'success');
          } else {
            this.showAlert('Failed to delete user', 'danger');
          }
          this.isDeleting = false;
        },
        error: (error) => {
          console.error('Error deleting user:', error);
          this.showAlert('Failed to delete user', 'danger');
          this.isDeleting = false;
        }
      });
    }
  }

  cancelEdit(): void {
    this.isEditing = false;
    this.editingUserId = null;
    this.showCreateForm = true;
    this.editUserForm.reset();
  }

  toggleUserStatus(user: User): void {
    const newStatus = !user.isActive;
    
    // Call the API to update user status
    this.authService.put(`/auth/users/${user.id}`, { isActive: newStatus }).subscribe({
      next: (response) => {
        console.log('User status updated:', response);
        if (response.success) {
          user.isActive = newStatus;
          this.showAlert(`User ${user.isActive ? 'activated' : 'deactivated'} successfully`, 'success');
        } else {
          this.showAlert('Failed to update user status', 'danger');
        }
      },
      error: (error) => {
        console.error('Error updating user status:', error);
        this.showAlert('Failed to update user status', 'danger');
      }
    });
  }

  toggleCreateForm(): void {
    this.showCreateForm = !this.showCreateForm;
    if (this.showCreateForm) {
      this.cancelEdit();
    }
  }

  getRolePermissions(roleName: string): string[] {
    const rolePermissions: { [key: string]: string[] } = {
      'super_admin': [
        'user.create', 'user.read', 'user.update', 'user.delete', 'user.manage_roles',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete',
        'system.admin', 'system.settings', 'system.audit'
      ],
      'admin': [
        'user.create', 'user.read', 'user.update', 'user.delete',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete'
      ],
      'power_user': [
        'user.read', 'user.update',
        'dashboard.create', 'dashboard.read', 'dashboard.update', 'dashboard.delete'
      ],
      'viewer': [
        'user.read',
        'dashboard.read'
      ],
      'guest': [
        'dashboard.read'
      ]
    };

    return rolePermissions[roleName] || [];
  }

  onCreateUser(): void {
    if (this.createUserForm.valid) {
      this.isCreating = true;
      
      const formData = this.createUserForm.value;
      const userData: CreateUserRequest = {
        email: formData.email,
        username: formData.username,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        displayName: formData.displayName || undefined,
        roleName: formData.roleName,
        organizationId: formData.organizationId ? parseInt(formData.organizationId) : undefined,
        isActive: formData.isActive,
        isVerified: formData.isVerified
      };

      this.authService.createUser(userData).subscribe({
        next: (response) => {
          console.log('UserManagementComponent - User created:', response);
          this.isCreating = false;
          if (response.success) {
            this.showAlert('User created successfully', 'success');
            this.resetForm();
            this.loadUsers(); // Refresh the users list
          } else {
            this.showAlert('Failed to create user', 'danger');
          }
        },
        error: (error) => {
          console.error('UserManagementComponent - Error creating user:', error);
          this.isCreating = false;
          this.showAlert('Failed to create user', 'danger');
        }
      });
    } else {
      this.showAlert('Please fill in all required fields', 'warning');
    }
  }

  resetForm(): void {
    this.createUserForm.reset();
    this.createUserForm.patchValue({
      isActive: true,
      isVerified: false
    });
    this.selectedRole = null;
  }

  togglePasswordVisibility(): void {
    this.hidePassword = !this.hidePassword;
  }

  showAlert(message: string, type: string): void {
    this.alertMessage = message;
    this.alertType = type;
    
    // Auto-hide alert after 5 seconds
    setTimeout(() => {
      this.clearAlert();
    }, 5000);
  }

  clearAlert(): void {
    this.alertMessage = '';
    this.alertType = '';
  }
}