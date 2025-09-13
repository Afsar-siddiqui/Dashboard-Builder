/**
 * Create Notifications Table Script
 * 
 * This script creates the notifications table in the database
 */

const mssqlConnection = require('../database/mssqlConnection');
const fs = require('fs');
const path = require('path');

async function createNotificationsTable() {
  try {
    console.log('🔄 Creating notifications table...');
    
    // Test connection first
    const connected = await mssqlConnection.testConnection();
    if (!connected) {
      console.error('❌ Database connection failed');
      return;
    }

    // Get connection pool
    const pool = await mssqlConnection.getConnection();
    
    // Read the SQL file
    const sqlFilePath = path.join(__dirname, '../database/create_dashboard_tables.sql');
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');
    
    // Extract only the notifications table creation part
    const notificationsTableSQL = `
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
    `;

    // Execute the SQL
    const request = pool.request();
    await request.query(notificationsTableSQL);
    
    console.log('✅ Notifications table created successfully');
    
    // Test the table by inserting a sample notification
    console.log('🔄 Testing notifications table...');
    
    const testRequest = pool.request();
    testRequest.input('userId', 1); // Assuming user ID 1 exists
    testRequest.input('type', 'test');
    testRequest.input('title', 'Test Notification');
    testRequest.input('message', 'This is a test notification');
    testRequest.input('data', JSON.stringify({ test: true }));
    testRequest.input('isRead', false);
    testRequest.input('createdAt', new Date());
    
    await testRequest.query(`
      INSERT INTO notifications (user_id, type, title, message, data, is_read, created_at)
      VALUES (@userId, @type, @title, @message, @data, @isRead, @createdAt)
    `);
    
    console.log('✅ Test notification inserted successfully');
    
    // Clean up test data
    const cleanupRequest = pool.request();
    await cleanupRequest.query(`
      DELETE FROM notifications WHERE type = 'test'
    `);
    
    console.log('✅ Test data cleaned up');
    console.log('🎉 Notifications table setup completed successfully!');
    
  } catch (error) {
    if (error.message.includes('There is already an object named \'notifications\' in the database')) {
      console.log('ℹ️  Notifications table already exists');
    } else {
      console.error('❌ Error creating notifications table:', error);
    }
  } finally {
    // Close the connection
    await mssqlConnection.closeConnection();
  }
}

// Run the script
createNotificationsTable();