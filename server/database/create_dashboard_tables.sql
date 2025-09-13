-- =====================================================
-- Dashboard Builder Multi-Tenant Dashboard Schema
-- Company-based data isolation for enterprise SaaS
-- =====================================================

-- Dashboards table - Link dashboards to organizations
CREATE TABLE dashboards (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    layout_config NVARCHAR(MAX), -- JSON string for grid layout
    widgets_config NVARCHAR(MAX), -- JSON string for widget configurations
    data_bindings NVARCHAR(MAX), -- JSON string for data bindings
    theme_config NVARCHAR(MAX), -- JSON string for theme settings
    is_public BIT DEFAULT 0,
    is_template BIT DEFAULT 0,
    is_active BIT DEFAULT 1,
    
    -- Multi-tenant isolation
    organization_id INT NOT NULL,
    created_by INT NOT NULL,
    updated_by INT,
    
    -- Timestamps
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id),
    
    -- Indexes for performance
    INDEX IX_dashboards_organization (organization_id),
    INDEX IX_dashboards_created_by (created_by),
    INDEX IX_dashboards_public (is_public),
    INDEX IX_dashboards_template (is_template)
);

-- Dashboard sharing within and across organizations
CREATE TABLE dashboard_shares (
    id INT IDENTITY(1,1) PRIMARY KEY,
    dashboard_id INT NOT NULL,
    shared_with_user_id INT, -- Share with specific user
    shared_with_organization_id INT, -- Share with entire organization
    permission_type NVARCHAR(50) NOT NULL, -- 'read', 'write', 'admin'
    shared_by INT NOT NULL,
    shared_at DATETIME2 DEFAULT GETDATE(),
    expires_at DATETIME2, -- Optional expiration
    is_active BIT DEFAULT 1,
    
    -- Foreign keys
    FOREIGN KEY (dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_with_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_with_organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_by) REFERENCES users(id),
    
    -- Constraints
    CONSTRAINT CK_dashboard_shares_target CHECK (
        (shared_with_user_id IS NOT NULL AND shared_with_organization_id IS NULL) OR
        (shared_with_user_id IS NULL AND shared_with_organization_id IS NOT NULL)
    ),
    
    -- Indexes
    INDEX IX_dashboard_shares_dashboard (dashboard_id),
    INDEX IX_dashboard_shares_user (shared_with_user_id),
    INDEX IX_dashboard_shares_org (shared_with_organization_id)
);

-- Dashboard versions/history for rollback capability
CREATE TABLE dashboard_versions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    dashboard_id INT NOT NULL,
    version_number INT NOT NULL,
    layout_config NVARCHAR(MAX),
    widgets_config NVARCHAR(MAX),
    data_bindings NVARCHAR(MAX),
    theme_config NVARCHAR(MAX),
    change_description NVARCHAR(500),
    created_at DATETIME2 DEFAULT GETDATE(),
    created_by INT NOT NULL,
    
    -- Foreign keys
    FOREIGN KEY (dashboard_id) REFERENCES dashboards(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id),
    
    -- Indexes
    INDEX IX_dashboard_versions_dashboard (dashboard_id),
    INDEX IX_dashboard_versions_number (dashboard_id, version_number)
);

-- Data sources - Company-specific data connections
CREATE TABLE data_sources (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    type NVARCHAR(100) NOT NULL, -- 'database', 'api', 'file', 'excel', etc.
    connection_config NVARCHAR(MAX), -- JSON string for connection details
    is_active BIT DEFAULT 1,
    
    -- Multi-tenant isolation
    organization_id INT NOT NULL,
    created_by INT NOT NULL,
    updated_by INT,
    
    -- Timestamps
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id),
    
    -- Indexes
    INDEX IX_data_sources_organization (organization_id),
    INDEX IX_data_sources_type (type)
);

-- Data source sharing within organizations
CREATE TABLE data_source_shares (
    id INT IDENTITY(1,1) PRIMARY KEY,
    data_source_id INT NOT NULL,
    shared_with_user_id INT,
    shared_with_organization_id INT,
    permission_type NVARCHAR(50) NOT NULL,
    shared_by INT NOT NULL,
    shared_at DATETIME2 DEFAULT GETDATE(),
    is_active BIT DEFAULT 1,

    -- Foreign keys
    CONSTRAINT FK_data_source_shares_source 
        FOREIGN KEY (data_source_id) REFERENCES data_sources(id) ON DELETE CASCADE,

    CONSTRAINT FK_data_source_shares_user 
        FOREIGN KEY (shared_with_user_id) REFERENCES users(id),

    CONSTRAINT FK_data_source_shares_org 
        FOREIGN KEY (shared_with_organization_id) REFERENCES organizations(id),

    CONSTRAINT FK_data_source_shares_sharedby 
        FOREIGN KEY (shared_by) REFERENCES users(id)
);

-- Indexes
CREATE INDEX IX_data_source_shares_source ON data_source_shares(data_source_id);
CREATE INDEX IX_data_source_shares_user ON data_source_shares(shared_with_user_id);


-- Widget library - Company-specific widget templates
CREATE TABLE widget_templates (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    type NVARCHAR(100) NOT NULL,
    config_template NVARCHAR(MAX), -- JSON template
    icon_url NVARCHAR(500),
    is_public BIT DEFAULT 0, -- Global templates
    is_active BIT DEFAULT 1,
    
    -- Multi-tenant isolation
    organization_id INT, -- NULL for global templates
    created_by INT NOT NULL,
    
    -- Timestamps
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id),
    
    -- Indexes
    INDEX IX_widget_templates_organization (organization_id),
    INDEX IX_widget_templates_public (is_public),
    INDEX IX_widget_templates_type (type)
);

-- Audit logs for compliance and tracking
CREATE TABLE audit_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    organization_id INT NOT NULL,
    action NVARCHAR(100) NOT NULL, -- 'create', 'update', 'delete', 'share', etc.
    resource_type NVARCHAR(100) NOT NULL, -- 'dashboard', 'datasource', 'user', etc.
    resource_id INT,
    old_values NVARCHAR(MAX), -- JSON string
    new_values NVARCHAR(MAX), -- JSON string
    ip_address NVARCHAR(45),
    user_agent NVARCHAR(500),
    created_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (organization_id) REFERENCES organizations(id),
    
    -- Indexes
    INDEX IX_audit_logs_user (user_id),
    INDEX IX_audit_logs_organization (organization_id),
    INDEX IX_audit_logs_action (action),
    INDEX IX_audit_logs_resource (resource_type, resource_id),
    INDEX IX_audit_logs_created (created_at)
);

-- Notifications table for user notifications
CREATE TABLE notifications (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    type NVARCHAR(50) NOT NULL, -- 'dashboard_shared', 'dashboard_updated', 'comment_added', etc.
    title NVARCHAR(255) NOT NULL,
    message NVARCHAR(1000) NOT NULL,
    data NVARCHAR(MAX), -- JSON data for additional context
    is_read BIT DEFAULT 0,
    created_at DATETIME2 DEFAULT GETDATE(),
    read_at DATETIME2 NULL,
    
    -- Foreign keys
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    
    -- Indexes
    INDEX IX_notifications_user (user_id),
    INDEX IX_notifications_type (type),
    INDEX IX_notifications_read (is_read),
    INDEX IX_notifications_created (created_at)
);

-- Organization settings for customization
CREATE TABLE organization_settings (
    id INT IDENTITY(1,1) PRIMARY KEY,
    organization_id INT NOT NULL,
    setting_key NVARCHAR(100) NOT NULL,
    setting_value NVARCHAR(MAX),
    setting_type NVARCHAR(50) DEFAULT 'string', -- 'string', 'number', 'boolean', 'json'
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Unique constraint
    UNIQUE(organization_id, setting_key),
    
    -- Indexes
    INDEX IX_org_settings_organization (organization_id)
);

-- Insert default organization settings
INSERT INTO organization_settings (organization_id, setting_key, setting_value, setting_type) VALUES
(1, 'max_dashboards', '100', 'number'),
(1, 'max_data_sources', '50', 'number'),
(1, 'allow_public_dashboards', 'true', 'boolean'),
(1, 'default_theme', '{"primaryColor": "#007bff", "secondaryColor": "#6c757d"}', 'json'),
(1, 'dashboard_auto_save', 'true', 'boolean'),
(1, 'dashboard_auto_save_interval', '30', 'number'); -- seconds
