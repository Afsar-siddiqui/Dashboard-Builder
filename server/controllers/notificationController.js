/**
 * Notification Controller
 * 
 * Handles notification-related business logic and API endpoints
 */

const sql = require('mssql');

class NotificationController {
  constructor() {
    this.databasePool = null;
  }

  setDatabasePool(pool) {
    this.databasePool = pool;
  }

  /**
   * Get all notifications for the current user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getNotifications(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const isRead = req.query.isRead;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE user_id = @userId';
      const request = this.databasePool.request();
      request.input('userId', sql.Int, userId);
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, limit);

      if (isRead !== undefined) {
        whereClause += ' AND is_read = @isRead';
        request.input('isRead', sql.Bit, isRead === 'true');
      }

      // Get notifications
      const notificationsResult = await request.query(`
        SELECT id, user_id, type, title, message, data, is_read, created_at, read_at
        FROM notifications 
        ${whereClause}
        ORDER BY created_at DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

      // Get total count
      const countRequest = this.databasePool.request();
      countRequest.input('userId', sql.Int, userId);
      if (isRead !== undefined) {
        countRequest.input('isRead', sql.Bit, isRead === 'true');
      }

      const countResult = await countRequest.query(`
        SELECT COUNT(*) as total
        FROM notifications 
        ${whereClause}
      `);

      const total = countResult.recordset[0].total;
      const totalPages = Math.ceil(total / limit);

      // Parse JSON data for each notification
      const notifications = notificationsResult.recordset.map(notification => ({
        ...notification,
        data: notification.data ? JSON.parse(notification.data) : null
      }));

      res.json({
        success: true,
        data: notifications,
        pagination: {
          total,
          page,
          limit,
          totalPages
        }
      });
    } catch (error) {
      console.error('Error getting notifications:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get notifications',
        error: error.message
      });
    }
  }

  /**
   * Mark notification as read
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async markAsRead(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const notificationId = parseInt(req.params.id);
      const userId = req.user?.id;

      if (!notificationId || isNaN(notificationId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid notification ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const request = this.databasePool.request();
      request.input('notificationId', sql.Int, notificationId);
      request.input('userId', sql.Int, userId);
      request.input('readAt', sql.DateTime2, new Date());

      const result = await request.query(`
        UPDATE notifications 
        SET is_read = 1, read_at = @readAt
        WHERE id = @notificationId AND user_id = @userId
      `);

      if (result.rowsAffected[0] > 0) {
        res.json({
          success: true,
          message: 'Notification marked as read'
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Notification not found or access denied'
        });
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to mark notification as read',
        error: error.message
      });
    }
  }

  /**
   * Mark all notifications as read
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async markAllAsRead(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const request = this.databasePool.request();
      request.input('userId', sql.Int, userId);
      request.input('readAt', sql.DateTime2, new Date());

      await request.query(`
        UPDATE notifications 
        SET is_read = 1, read_at = @readAt
        WHERE user_id = @userId AND is_read = 0
      `);

      res.json({
        success: true,
        message: 'All notifications marked as read'
      });
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to mark all notifications as read',
        error: error.message
      });
    }
  }

  /**
   * Delete notification
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async deleteNotification(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const notificationId = parseInt(req.params.id);
      const userId = req.user?.id;

      if (!notificationId || isNaN(notificationId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid notification ID'
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const request = this.databasePool.request();
      request.input('notificationId', sql.Int, notificationId);
      request.input('userId', sql.Int, userId);

      const result = await request.query(`
        DELETE FROM notifications 
        WHERE id = @notificationId AND user_id = @userId
      `);

      if (result.rowsAffected[0] > 0) {
        res.json({
          success: true,
          message: 'Notification deleted successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Notification not found or access denied'
        });
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete notification',
        error: error.message
      });
    }
  }

  /**
   * Get unread notification count
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getUnreadCount(req, res) {
    try {
      if (!this.databasePool) {
        return res.status(503).json({
          success: false,
          message: 'Database connection not available'
        });
      }

      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const request = this.databasePool.request();
      request.input('userId', sql.Int, userId);

      const result = await request.query(`
        SELECT COUNT(*) as count
        FROM notifications 
        WHERE user_id = @userId AND is_read = 0
      `);

      const count = result.recordset[0].count;

      res.json({
        success: true,
        count: count
      });
    } catch (error) {
      console.error('Error getting unread count:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get unread count',
        error: error.message
      });
    }
  }
}

module.exports = new NotificationController();

