-- =====================================================
-- API Endpoints Management Table
-- For managing API data sources and endpoints
-- =====================================================

-- API endpoints table for storing API configurations
CREATE TABLE api_endpoints (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    url NVARCHAR(1000) NOT NULL,
    method NVARCHAR(10) NOT NULL DEFAULT 'GET', -- GET, POST, PUT, DELETE, PATCH
    headers NVARCHAR(MAX), -- JSON string for custom headers
    body_type NVARCHAR(20) DEFAULT 'json', -- json, form, raw
    body_content NVARCHAR(MAX), -- Request body content
    timeout INT DEFAULT 30000, -- Timeout in milliseconds
    retry_count INT DEFAULT 3,
    rate_limit INT DEFAULT 60, -- Requests per minute
    cache_enabled BIT DEFAULT 0,
    cache_duration INT DEFAULT 300, -- Cache duration in seconds
    
    -- Authentication configuration
    auth_type NVARCHAR(20) DEFAULT 'none', -- none, apiKey, bearer, basic, oauth2
    auth_config NVARCHAR(MAX), -- JSON string for auth configuration
    
    -- Response processing
    response_parser NVARCHAR(MAX), -- JSON string for response parsing rules
    data_path NVARCHAR(500), -- JSONPath to extract data from response
    
    -- Status and metadata
    is_active BIT DEFAULT 1,
    last_tested DATETIME2,
    last_success DATETIME2,
    last_error NVARCHAR(MAX),
    test_count INT DEFAULT 0,
    success_count INT DEFAULT 0,
    error_count INT DEFAULT 0,
    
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
    
    -- Constraints
    CONSTRAINT CK_api_endpoints_method CHECK (method IN ('GET', 'POST', 'PUT', 'DELETE', 'PATCH')),
    CONSTRAINT CK_api_endpoints_body_type CHECK (body_type IN ('json', 'form', 'raw')),
    CONSTRAINT CK_api_endpoints_auth_type CHECK (auth_type IN ('none', 'apiKey', 'bearer', 'basic', 'oauth2')),
    CONSTRAINT CK_api_endpoints_timeout CHECK (timeout > 0),
    CONSTRAINT CK_api_endpoints_retry_count CHECK (retry_count >= 0),
    CONSTRAINT CK_api_endpoints_rate_limit CHECK (rate_limit > 0),
    
    -- Indexes for performance
    INDEX IX_api_endpoints_organization (organization_id),
    INDEX IX_api_endpoints_created_by (created_by),
    INDEX IX_api_endpoints_active (is_active),
    INDEX IX_api_endpoints_method (method),
    INDEX IX_api_endpoints_auth_type (auth_type)
);

-- API endpoint test results for monitoring and debugging
CREATE TABLE api_endpoint_tests (
    id INT IDENTITY(1,1) PRIMARY KEY,
    endpoint_id INT NOT NULL,
    test_type NVARCHAR(20) NOT NULL, -- 'manual', 'scheduled', 'health_check'
    status_code INT,
    response_time INT, -- Response time in milliseconds
    response_size INT, -- Response size in bytes
    success BIT NOT NULL,
    error_message NVARCHAR(MAX),
    response_headers NVARCHAR(MAX), -- JSON string
    response_body NVARCHAR(MAX), -- Truncated response body
    test_data NVARCHAR(MAX), -- JSON string for test parameters used
    created_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (endpoint_id) REFERENCES api_endpoints(id) ON DELETE CASCADE,
    
    -- Indexes
    INDEX IX_api_endpoint_tests_endpoint (endpoint_id),
    INDEX IX_api_endpoint_tests_success (success),
    INDEX IX_api_endpoint_tests_created (created_at),
    INDEX IX_api_endpoint_tests_type (test_type)
);

-- API endpoint schedules for automated testing
CREATE TABLE api_endpoint_schedules (
    id INT IDENTITY(1,1) PRIMARY KEY,
    endpoint_id INT NOT NULL,
    schedule_name NVARCHAR(255) NOT NULL,
    cron_expression NVARCHAR(100) NOT NULL, -- Cron expression for scheduling
    is_active BIT DEFAULT 1,
    last_run DATETIME2,
    next_run DATETIME2,
    run_count INT DEFAULT 0,
    success_count INT DEFAULT 0,
    failure_count INT DEFAULT 0,
    created_at DATETIME2 DEFAULT GETDATE(),
    updated_at DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (endpoint_id) REFERENCES api_endpoints(id) ON DELETE CASCADE,
    
    -- Indexes
    INDEX IX_api_endpoint_schedules_endpoint (endpoint_id),
    INDEX IX_api_endpoint_schedules_active (is_active),
    INDEX IX_api_endpoint_schedules_next_run (next_run)
);

-- API endpoint data cache for caching responses
CREATE TABLE api_endpoint_cache (
    id INT IDENTITY(1,1) PRIMARY KEY,
    endpoint_id INT NOT NULL,
    cache_key NVARCHAR(500) NOT NULL, -- Unique cache key
    response_data NVARCHAR(MAX) NOT NULL, -- Cached response data
    response_headers NVARCHAR(MAX), -- Cached response headers
    expires_at DATETIME2 NOT NULL,
    created_at DATETIME2 DEFAULT GETDATE(),
    access_count INT DEFAULT 0,
    last_accessed DATETIME2 DEFAULT GETDATE(),
    
    -- Foreign keys
    FOREIGN KEY (endpoint_id) REFERENCES api_endpoints(id) ON DELETE CASCADE,
    
    -- Unique constraint
    UNIQUE(endpoint_id, cache_key),
    
    -- Indexes
    INDEX IX_api_endpoint_cache_endpoint (endpoint_id),
    INDEX IX_api_endpoint_cache_expires (expires_at),
    INDEX IX_api_endpoint_cache_key (cache_key)
);

-- Sample data inserts (commented out to avoid foreign key conflicts)
-- Uncomment and modify these after you have organizations and users data

/*
-- Insert sample API endpoint for testing
INSERT INTO api_endpoints (
    name, description, url, method, headers, body_type, body_content,
    timeout, retry_count, rate_limit, cache_enabled, cache_duration,
    auth_type, auth_config, response_parser, data_path,
    organization_id, created_by
) VALUES (
    'Sample JSON API',
    'Sample API endpoint for testing JSON data retrieval',
    'https://jsonplaceholder.typicode.com/posts',
    'GET',
    '{"Content-Type": "application/json", "Accept": "application/json"}',
    'json',
    NULL,
    30000,
    3,
    60,
    1,
    300,
    'none',
    '{}',
    '{"dataPath": "$", "arrayPath": "$", "idField": "id", "titleField": "title"}',
    '$',
    1, -- Replace with actual organization_id
    1  -- Replace with actual user_id
);

-- Insert sample OAuth2 API endpoint
INSERT INTO api_endpoints (
    name, description, url, method, headers, body_type, body_content,
    timeout, retry_count, rate_limit, cache_enabled, cache_duration,
    auth_type, auth_config, response_parser, data_path,
    organization_id, created_by
) VALUES (
    'GitHub API',
    'GitHub API endpoint for repository data',
    'https://api.github.com/user/repos',
    'GET',
    '{"Accept": "application/vnd.github.v3+json"}',
    'json',
    NULL,
    30000,
    3,
    30,
    1,
    600,
    'oauth2',
    '{"clientId": "", "clientSecret": "", "authorizationUrl": "https://github.com/login/oauth/authorize", "tokenUrl": "https://github.com/login/oauth/access_token", "scope": "repo"}',
    '{"dataPath": "$", "arrayPath": "$", "idField": "id", "nameField": "name"}',
    '$',
    1, -- Replace with actual organization_id
    1  -- Replace with actual user_id
);
*/
