/**
 * Session Model
 * 
 * Represents a user session in the dashboard builder system
 */

const sql = require('mssql');

class Session {
  constructor(data = {}) {
    this.id = data.id;
    this.userId = data.user_id;
    this.sessionToken = data.session_token;
    this.refreshToken = data.refresh_token;
    this.deviceInfo = data.device_info;
    this.ipAddress = data.ip_address;
    this.userAgent = data.user_agent;
    this.expiresAt = data.expires_at;
    this.refreshExpiresAt = data.refresh_expires_at;
    this.isActive = data.is_active;
    this.createdAt = data.created_at;
    this.lastAccessedAt = data.last_accessed_at;
  }

  /**
   * Create a new session
   * @param {Object} pool - Database connection pool
   * @param {Object} sessionData - Session data
   * @returns {Promise<Session>}
   */
  static async create(pool, sessionData) {
    try {
      const request = pool.request();
      
      request.input('userId', sql.Int, sessionData.userId);
      request.input('sessionToken', sql.NVarChar(500), sessionData.sessionToken);
      request.input('refreshToken', sql.NVarChar(500), sessionData.refreshToken);
      request.input('deviceInfo', sql.NVarChar(500), sessionData.deviceInfo);
      request.input('ipAddress', sql.NVarChar(45), sessionData.ipAddress);
      request.input('userAgent', sql.NVarChar(500), sessionData.userAgent);
      request.input('expiresAt', sql.DateTime2, sessionData.expiresAt);
      request.input('refreshExpiresAt', sql.DateTime2, sessionData.refreshExpiresAt);

      const result = await request.query(`
        INSERT INTO user_sessions (user_id, session_token, refresh_token, device_info, ip_address, user_agent, expires_at, refresh_expires_at)
        OUTPUT INSERTED.*
        VALUES (@userId, @sessionToken, @refreshToken, @deviceInfo, @ipAddress, @userAgent, @expiresAt, @refreshExpiresAt)
      `);

      return new Session(result.recordset[0]);
    } catch (error) {
      console.error('Error creating session:', error);
      throw error;
    }
  }

  /**
   * Find session by token
   * @param {Object} pool - Database connection pool
   * @param {string} token - Session token
   * @returns {Promise<Session|null>}
   */
  static async findByToken(pool, token) {
    try {
      const request = pool.request();
      request.input('token', sql.NVarChar(500), token);

      const result = await request.query(`
        SELECT * FROM user_sessions 
        WHERE session_token = @token AND is_active = 1 AND expires_at > GETDATE()
      `);

      return result.recordset.length > 0 ? new Session(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding session by token:', error);
      throw error;
    }
  }

  /**
   * Find session by refresh token
   * @param {Object} pool - Database connection pool
   * @param {string} refreshToken - Refresh token
   * @returns {Promise<Session|null>}
   */
  static async findByRefreshToken(pool, refreshToken) {
    try {
      const request = pool.request();
      request.input('refreshToken', sql.NVarChar(500), refreshToken);

      const result = await request.query(`
        SELECT * FROM user_sessions 
        WHERE refresh_token = @refreshToken AND is_active = 1 AND refresh_expires_at > GETDATE()
      `);

      return result.recordset.length > 0 ? new Session(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error finding session by refresh token:', error);
      throw error;
    }
  }

  /**
   * Get all active sessions for a user
   * @param {Object} pool - Database connection pool
   * @param {number} userId - User ID
   * @returns {Promise<Array>}
   */
  static async findByUserId(pool, userId) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, userId);

      const result = await request.query(`
        SELECT * FROM user_sessions 
        WHERE user_id = @userId AND is_active = 1 AND expires_at > GETDATE()
        ORDER BY last_accessed_at DESC
      `);

      return result.recordset.map(row => new Session(row));
    } catch (error) {
      console.error('Error finding sessions by user ID:', error);
      throw error;
    }
  }

  /**
   * Update session last accessed time
   * @param {Object} pool - Database connection pool
   * @param {string} token - Session token
   * @returns {Promise<boolean>}
   */
  static async updateLastAccessed(pool, token) {
    try {
      const request = pool.request();
      request.input('token', sql.NVarChar(500), token);

      const result = await request.query(`
        UPDATE user_sessions 
        SET last_accessed_at = GETDATE()
        WHERE session_token = @token AND is_active = 1
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error updating session last accessed:', error);
      throw error;
    }
  }

  /**
   * Refresh session tokens
   * @param {Object} pool - Database connection pool
   * @param {string} oldRefreshToken - Old refresh token
   * @param {Object} newTokens - New token data
   * @returns {Promise<Session|null>}
   */
  static async refreshTokens(pool, oldRefreshToken, newTokens) {
    try {
      const request = pool.request();
      request.input('oldRefreshToken', sql.NVarChar(500), oldRefreshToken);
      request.input('newSessionToken', sql.NVarChar(500), newTokens.sessionToken);
      request.input('newRefreshToken', sql.NVarChar(500), newTokens.refreshToken);
      request.input('newExpiresAt', sql.DateTime2, newTokens.expiresAt);
      request.input('newRefreshExpiresAt', sql.DateTime2, newTokens.refreshExpiresAt);

      const result = await request.query(`
        UPDATE user_sessions 
        SET session_token = @newSessionToken,
            refresh_token = @newRefreshToken,
            expires_at = @newExpiresAt,
            refresh_expires_at = @newRefreshExpiresAt,
            last_accessed_at = GETDATE()
        OUTPUT INSERTED.*
        WHERE refresh_token = @oldRefreshToken AND is_active = 1
      `);

      return result.recordset.length > 0 ? new Session(result.recordset[0]) : null;
    } catch (error) {
      console.error('Error refreshing session tokens:', error);
      throw error;
    }
  }

  /**
   * Deactivate session (logout)
   * @param {Object} pool - Database connection pool
   * @param {string} token - Session token
   * @returns {Promise<boolean>}
   */
  static async deactivate(pool, token) {
    try {
      const request = pool.request();
      request.input('token', sql.NVarChar(500), token);

      const result = await request.query(`
        UPDATE user_sessions 
        SET is_active = 0
        WHERE session_token = @token
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error deactivating session:', error);
      throw error;
    }
  }

  /**
   * Deactivate all sessions for a user
   * @param {Object} pool - Database connection pool
   * @param {number} userId - User ID
   * @returns {Promise<boolean>}
   */
  static async deactivateAllForUser(pool, userId) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, userId);

      const result = await request.query(`
        UPDATE user_sessions 
        SET is_active = 0
        WHERE user_id = @userId
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error deactivating all sessions for user:', error);
      throw error;
    }
  }

  /**
   * Clean up expired sessions
   * @param {Object} pool - Database connection pool
   * @returns {Promise<number>} - Number of sessions cleaned up
   */
  static async cleanupExpired(pool) {
    try {
      const request = pool.request();

      const result = await request.query(`
        UPDATE user_sessions 
        SET is_active = 0
        WHERE expires_at < GETDATE() AND is_active = 1
      `);

      return result.rowsAffected[0];
    } catch (error) {
      console.error('Error cleaning up expired sessions:', error);
      throw error;
    }
  }

  /**
   * Get session with user information
   * @param {Object} pool - Database connection pool
   * @param {string} token - Session token
   * @returns {Promise<Object|null>}
   */
  static async findWithUser(pool, token) {
    try {
      const request = pool.request();
      request.input('token', sql.NVarChar(500), token);

      const result = await request.query(`
        SELECT 
          s.*, 
          u.email, 
          u.username, 
          u.first_name, 
          u.last_name, 
          u.display_name, 
          u.avatar_url, 
          u.is_active as user_active,
          o.id as organization_id,
          o.name as organization_name,
          o.slug as organization_slug
        FROM user_sessions s
        INNER JOIN users u ON s.user_id = u.id
        LEFT JOIN user_organizations uo ON u.id = uo.user_id AND uo.is_active = 1
        LEFT JOIN organizations o ON uo.organization_id = o.id
        WHERE s.session_token = @token AND s.is_active = 1 AND s.expires_at > GETDATE() AND u.is_active = 1
      `);

      if (result.recordset.length === 0) {
        return null;
      }

      const row = result.recordset[0];
      return {
        session: new Session(row),
        user: {
          id: row.user_id,
          email: row.email,
          username: row.username,
          firstName: row.first_name,
          lastName: row.last_name,
          displayName: row.display_name,
          avatarUrl: row.avatar_url,
          isActive: row.user_active,
          organizationId: row.organization_id,
          organizationName: row.organization_name,
          organizationSlug: row.organization_slug
        }
      };
    } catch (error) {
      console.error('Error finding session with user:', error);
      throw error;
    }
  }

  /**
   * Update session tokens
   * @param {Object} pool - Database connection pool
   * @param {number} userId - User ID
   * @param {string} accessToken - New access token
   * @param {string} refreshToken - New refresh token
   * @returns {Promise<boolean>}
   */
  static async updateTokens(pool, userId, accessToken, refreshToken) {
    try {
      const request = pool.request();
      request.input('userId', sql.Int, userId);
      request.input('accessToken', sql.NVarChar(500), accessToken);
      request.input('refreshToken', sql.NVarChar(500), refreshToken);

      const result = await request.query(`
        UPDATE user_sessions 
        SET session_token = @accessToken, 
            refresh_token = @refreshToken,
            last_accessed_at = GETDATE()
        WHERE user_id = @userId AND is_active = 1
      `);

      return result.rowsAffected[0] > 0;
    } catch (error) {
      console.error('Error updating session tokens:', error);
      throw error;
    }
  }

  /**
   * Convert to JSON (exclude sensitive data)
   * @returns {Object}
   */
  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      deviceInfo: this.deviceInfo,
      ipAddress: this.ipAddress,
      userAgent: this.userAgent,
      expiresAt: this.expiresAt,
      refreshExpiresAt: this.refreshExpiresAt,
      isActive: this.isActive,
      createdAt: this.createdAt,
      lastAccessedAt: this.lastAccessedAt
    };
  }
}

module.exports = Session;
