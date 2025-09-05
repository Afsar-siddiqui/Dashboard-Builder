-- Create executed_queries table for storing query execution history
-- This table will be used by the dashboard builder to show available queries

USE dashboard_builder;
GO

-- Drop table if it exists
IF OBJECT_ID('executed_queries', 'U') IS NOT NULL
    DROP TABLE executed_queries;
GO

-- Create executed_queries table
CREATE TABLE executed_queries (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(500) NOT NULL,
    description NVARCHAR(1000),
    query NVARCHAR(MAX) NOT NULL,
    connectionId INT DEFAULT 0,
    connectionName NVARCHAR(500),
    databaseType VARCHAR(50) NOT NULL,
    databaseName NVARCHAR(255),
    resultColumns NVARCHAR(MAX), -- JSON string of column names
    resultRowCount INT DEFAULT 0,
    executionTime INT DEFAULT 0, -- in milliseconds
    lastExecuted DATETIME2 DEFAULT GETDATE(),
    executionCount INT DEFAULT 1,
    isActive BIT DEFAULT 1,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE(),
    createdBy VARCHAR(255) DEFAULT 'system',
    tags NVARCHAR(MAX), -- JSON string of tags
    favorite BIT DEFAULT 0
);
GO

-- Create indexes for better performance
CREATE INDEX IX_executed_queries_connectionId ON executed_queries(connectionId);
CREATE INDEX IX_executed_queries_databaseType ON executed_queries(databaseType);
CREATE INDEX IX_executed_queries_lastExecuted ON executed_queries(lastExecuted DESC);
CREATE INDEX IX_executed_queries_isActive ON executed_queries(isActive);
CREATE INDEX IX_executed_queries_favorite ON executed_queries(favorite);
GO

-- Add foreign key constraint to database_connections table if it exists
IF OBJECT_ID('database_connections', 'U') IS NOT NULL
BEGIN
    ALTER TABLE executed_queries 
    ADD CONSTRAINT FK_executed_queries_connectionId 
    FOREIGN KEY (connectionId) REFERENCES database_connections(id);
END
GO

-- Insert some sample data for testing

GO
