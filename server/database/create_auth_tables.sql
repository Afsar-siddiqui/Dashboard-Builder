-- =====================================================
-- Dashboard Builder Authentication System Database Schema
-- Similar to Power BI role-based access control
-- =====================================================

-- Users table - Core user information
CREATE TABLE users (
    id INT IDENTITY(1,1) PRIMARY KEY,
    email NVARCHAR(255) UNIQUE NOT NULL,
    username NVARCHAR(100) UNIQUE NOT NULL,
    password_hash NVARCHAR(255) NOT NULL,
    first_name NVARCHAR(100) NOT NULL,
    last_name NVARCHAR(100) NOT NULL,
    display_name NVARCHAR(200),
    avatar_url NVARCHAR(500),
    is_active BIT DEFAULT 1,
    is_verified BIT DEFAULT 0,
    email_verified_at DATETIME2,
    last_login_at DATETIME2,
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    created_by INT,
    updated_by INT,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Roles table - Define different user roles
CREATE TABLE roles (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) UNIQUE NOT NULL,
    display_name NVARCHAR(200) NOT NULL,
    description NVARCHAR(500),
    is_system_role BIT DEFAULT 0, -- System roles cannot be deleted
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    created_by INT,
    updated_by INT,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Permissions table - Define specific permissions
CREATE TABLE permissions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(100) UNIQUE NOT NULL,
    display_name NVARCHAR(200) NOT NULL,
    description NVARCHAR(500),
    resource_type NVARCHAR(100) NOT NULL, -- dashboard, datasource, user, etc.
    action NVARCHAR(100) NOT NULL, -- create, read, update, delete, share, etc.
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    created_by INT,
    updated_by INT,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Role-Permission mapping table
CREATE TABLE role_permissions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    role_id INT NOT NULL,
    permission_id INT NOT NULL,
    created_at DATETIME2 DEFAULT GETDATE(),
    created_by INT,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id),
    UNIQUE(role_id, permission_id)
);

-- User-Role mapping table
CREATE TABLE user_roles (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    role_id INT NOT NULL,
    assigned_at DATETIME2 DEFAULT GETDATE(),
    assigned_by INT,
    expires_at DATETIME2, -- Optional role expiration
    is_active BIT DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_by) REFERENCES users(id),
    UNIQUE(user_id, role_id)
);

-- User sessions table - Track active sessions
CREATE TABLE user_sessions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    session_token NVARCHAR(500) UNIQUE NOT NULL,
    refresh_token NVARCHAR(500) UNIQUE,
    device_info NVARCHAR(500),
    ip_address NVARCHAR(45),
    user_agent NVARCHAR(500),
    expires_at DATETIME2 NOT NULL,
    refresh_expires_at DATETIME2,
    is_active BIT DEFAULT 1,
    created_at DATETIME2 DEFAULT GETDATE(),
    last_accessed_at DATETIME2 DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Organizations table - Multi-tenant support
CREATE TABLE organizations (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(200) NOT NULL,
    slug NVARCHAR(100) UNIQUE NOT NULL,
    description NVARCHAR(500),
    logo_url NVARCHAR(500),
    settings NVARCHAR(MAX), -- JSON settings
    is_active BIT DEFAULT 1,
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    created_by INT,
    updated_by INT,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- User-Organization mapping table
CREATE TABLE user_organizations (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    organization_id INT NOT NULL,
    role_id INT NOT NULL, -- Role within this organization
    joined_at DATETIME2 DEFAULT GETDATE(),
    is_active BIT DEFAULT 1,
    invited_by INT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (invited_by) REFERENCES users(id),
    UNIQUE(user_id, organization_id)
);

-- Dashboards table - Link dashboards to users/organizations
CREATE TABLE dashboards (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(200) NOT NULL,
    description NVARCHAR(500),
    configuration NVARCHAR(MAX), -- JSON dashboard config
    thumbnail_url NVARCHAR(500),
    is_public BIT DEFAULT 0,
    is_active BIT DEFAULT 1,
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    created_by INT NOT NULL,
    updated_by INT,
    organization_id INT,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id),
    FOREIGN KEY (organization_id) REFERENCES organizations(id)
);

-- Dashboard sharing table - Control dashboard access
CREATE TABLE dashboard_shares (
    id INT IDENTITY(1,1) PRIMARY KEY,
    dashboard_id INT NOT NULL,
    shared_with_user_id INT,
    shared_with_role_id INT,
    shared_with_organization_id INT,
    permission_level NVARCHAR(50) NOT NULL, -- view, edit, admin
    shared_at DATETIME2 DEFAULT GETDATE(),
    shared_by INT NOT NULL,
    expires_at DATETIME2,
    is_active BIT DEFAULT 1,
    FOREIGN KEY (dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_with_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_with_role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_with_organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_by) REFERENCES users(id)
);

-- Audit log table - Track all important actions
CREATE TABLE audit_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT,
    action NVARCHAR(100) NOT NULL,
    resource_type NVARCHAR(100) NOT NULL,
    resource_id INT,
    details NVARCHAR(MAX), -- JSON details
    ip_address NVARCHAR(45),
    user_agent NVARCHAR(500),
    created_at DATETIME2 DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- =====================================================
-- Insert default system roles
-- =====================================================

INSERT INTO roles (name, display_name, description, is_system_role) VALUES
('super_admin', 'Super Administrator', 'Full system access with all permissions', 1),
('admin', 'Administrator', 'Organization administrator with most permissions', 1),
('power_user', 'Power User', 'Advanced user with create/edit permissions', 1),
('viewer', 'Viewer', 'Read-only access to dashboards and data', 1),
('guest', 'Guest', 'Limited access for external users', 1);

-- =====================================================
-- Insert default permissions
-- =====================================================

-- User management permissions
INSERT INTO permissions (name, display_name, description, resource_type, action) VALUES
('user.create', 'Create Users', 'Create new user accounts', 'user', 'create'),
('user.read', 'View Users', 'View user information', 'user', 'read'),
('user.update', 'Update Users', 'Update user information', 'user', 'update'),
('user.delete', 'Delete Users', 'Delete user accounts', 'user', 'delete'),
('user.manage_roles', 'Manage User Roles', 'Assign and remove user roles', 'user', 'manage_roles');

-- Dashboard permissions
INSERT INTO permissions (name, display_name, description, resource_type, action) VALUES
('dashboard.create', 'Create Dashboards', 'Create new dashboards', 'dashboard', 'create'),
('dashboard.read', 'View Dashboards', 'View dashboard content', 'dashboard', 'read'),
('dashboard.update', 'Edit Dashboards', 'Edit dashboard configuration', 'dashboard', 'update'),
('dashboard.delete', 'Delete Dashboards', 'Delete dashboards', 'dashboard', 'delete'),
('dashboard.share', 'Share Dashboards', 'Share dashboards with others', 'dashboard', 'share'),
('dashboard.publish', 'Publish Dashboards', 'Publish dashboards publicly', 'dashboard', 'publish');

-- Data source permissions
INSERT INTO permissions (name, display_name, description, resource_type, action) VALUES
('datasource.create', 'Create Data Sources', 'Create new data source connections', 'datasource', 'create'),
('datasource.read', 'View Data Sources', 'View data source configurations', 'datasource', 'read'),
('datasource.update', 'Update Data Sources', 'Update data source configurations', 'datasource', 'update'),
('datasource.delete', 'Delete Data Sources', 'Delete data source connections', 'datasource', 'delete'),
('datasource.test', 'Test Data Sources', 'Test data source connections', 'datasource', 'test');

-- Organization permissions
INSERT INTO permissions (name, display_name, description, resource_type, action) VALUES
('organization.create', 'Create Organizations', 'Create new organizations', 'organization', 'create'),
('organization.read', 'View Organizations', 'View organization information', 'organization', 'read'),
('organization.update', 'Update Organizations', 'Update organization settings', 'organization', 'update'),
('organization.delete', 'Delete Organizations', 'Delete organizations', 'organization', 'delete'),
('organization.manage_members', 'Manage Organization Members', 'Add/remove organization members', 'organization', 'manage_members');

-- System permissions
INSERT INTO permissions (name, display_name, description, resource_type, action) VALUES
('system.admin', 'System Administration', 'Full system administration access', 'system', 'admin'),
('system.audit', 'View Audit Logs', 'View system audit logs', 'system', 'audit'),
('system.settings', 'Manage System Settings', 'Update system-wide settings', 'system', 'settings');

-- =====================================================
-- Assign permissions to roles
-- =====================================================

-- Super Admin gets all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'super_admin';

-- Admin gets most permissions except system admin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'admin' AND p.name != 'system.admin';

-- Power User gets dashboard and datasource permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'power_user' 
AND (p.resource_type IN ('dashboard', 'datasource') OR p.name = 'user.read');

-- Viewer gets read permissions only
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'viewer' 
AND p.action = 'read';

-- Guest gets limited read permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'guest' 
AND p.name IN ('dashboard.read', 'datasource.read');

-- =====================================================
-- Create default organization
-- =====================================================

INSERT INTO organizations (name, slug, description, created_by) VALUES
('Default Organization', 'default', 'Default organization for the dashboard builder', 1);

-- =====================================================
-- Create indexes for better performance
-- =====================================================

CREATE INDEX IX_users_email ON users(email);
CREATE INDEX IX_users_username ON users(username);
CREATE INDEX IX_users_is_active ON users(is_active);
CREATE INDEX IX_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IX_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IX_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX IX_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IX_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IX_dashboard_shares_dashboard_id ON dashboard_shares(dashboard_id);
CREATE INDEX IX_dashboard_shares_shared_with_user_id ON dashboard_shares(shared_with_user_id);
