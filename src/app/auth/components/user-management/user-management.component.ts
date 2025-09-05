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
  roleName: string;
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
    // For now, we'll create a mock users array since we don't have a getUsers API yet
    // In a real implementation, you would call this.authService.getUsers()
    this.users = [
      {
        id: 1,
        email: 'admin@example.com',
        username: 'admin',
        firstName: 'Admin',
        lastName: 'User',
        displayName: 'Admin User',
        roleName: 'super_admin',
        isActive: true,
        isVerified: true,
        createdAt: '2024-01-01T00:00:00Z',
        lastLoginAt: '2024-01-15T10:30:00Z',
        organizationId: 1
      },
      {
        id: 2,
        email: 'user@example.com',
        username: 'user',
        firstName: 'Regular',
        lastName: 'User',
        displayName: 'Regular User',
        roleName: 'viewer',
        isActive: true,
        isVerified: false,
        createdAt: '2024-01-02T00:00:00Z',
        organizationId: 1
      }
    ];
    this.totalUsers = this.users.length;
  }

  refreshUsers(): void {
    this.loadUsers();
    this.showAlert('Users refreshed successfully', 'success');
  }

  get filteredUsers(): User[] {
    if (!this.searchTerm) {
      return this.users;
    }
    return this.users.filter(user => 
      user.email.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      user.username.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      user.firstName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      user.lastName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      user.roleName.toLowerCase().includes(this.searchTerm.toLowerCase())
    );
  }

  get paginatedUsers(): User[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    return this.filteredUsers.slice(startIndex, endIndex);
  }

  get totalPages(): number {
    return Math.ceil(this.filteredUsers.length / this.itemsPerPage);
  }

  onPageChange(page: number): void {
    this.currentPage = page;
  }

  onSearchChange(): void {
    this.currentPage = 1; // Reset to first page when searching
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
        organizationId: formData.organizationId ? parseInt(formData.organizationId) : null,
        isActive: formData.isActive,
        isVerified: formData.isVerified
      };

      // Only include password if it's provided
      if (formData.password && formData.password.trim()) {
        updateData.password = formData.password;
      }

      // For now, just update the local array
      // In a real implementation, you would call this.authService.updateUser(this.editingUserId, updateData)
      const userIndex = this.users.findIndex(u => u.id === this.editingUserId);
      if (userIndex !== -1) {
        this.users[userIndex] = { ...this.users[userIndex], ...updateData };
      }

      this.isCreating = false;
      this.isEditing = false;
      this.editingUserId = null;
      this.showCreateForm = true;
      this.showAlert('User updated successfully', 'success');
    }
  }

  deleteUser(user: User): void {
    if (confirm(`Are you sure you want to delete user "${user.email}"?`)) {
      this.isDeleting = true;
      
      // For now, just remove from local array
      // In a real implementation, you would call this.authService.deleteUser(user.id)
      this.users = this.users.filter(u => u.id !== user.id);
      this.totalUsers = this.users.length;
      
      this.isDeleting = false;
      this.showAlert('User deleted successfully', 'success');
    }
  }

  cancelEdit(): void {
    this.isEditing = false;
    this.editingUserId = null;
    this.showCreateForm = true;
    this.editUserForm.reset();
  }

  toggleUserStatus(user: User): void {
    user.isActive = !user.isActive;
    // In a real implementation, you would call this.authService.updateUser(user.id, { isActive: user.isActive })
    this.showAlert(`User ${user.isActive ? 'activated' : 'deactivated'} successfully`, 'success');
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
