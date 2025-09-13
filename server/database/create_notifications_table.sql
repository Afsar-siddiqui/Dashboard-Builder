-- Create notifications table for dashboard sharing and other notifications
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='notifications' AND xtype='U')
BEGIN
    CREATE TABLE notifications (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        type NVARCHAR(50) NOT NULL,
        title NVARCHAR(255) NOT NULL,
        message NVARCHAR(1000) NOT NULL,
        data NVARCHAR(MAX), -- JSON data for additional notification details
        is_read BIT NOT NULL DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        read_at DATETIME2 NULL,
        
        -- Foreign key constraints
        CONSTRAINT FK_notifications_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        
        -- Indexes for performance
        INDEX IX_notifications_user_id (user_id),
        INDEX IX_notifications_type (type),
        INDEX IX_notifications_is_read (is_read),
        INDEX IX_notifications_created_at (created_at)
    );
    
    PRINT 'Notifications table created successfully';
END
ELSE
BEGIN
    PRINT 'Notifications table already exists';
END

