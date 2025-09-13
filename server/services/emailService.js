/**
 * Email Service
 * 
 * Handles sending emails for various system notifications
 * Uses Nodemailer with SMTP configuration
 */

const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = null;
    this.isConfigured = false;
  }

  /**
   * Initialize email service with configuration
   * @param {Object} config - Email configuration
   */
  initialize(config) {
    try {
      // Check if email credentials are provided
      const smtpUser = config.user || process.env.SMTP_USER;
      const smtpPass = config.pass || process.env.SMTP_PASS;
      
      if (!smtpUser || !smtpPass) {
        console.warn('⚠️ Email service not configured: Missing SMTP credentials');
        console.warn('   Set SMTP_USER and SMTP_PASS environment variables to enable email notifications');
        this.isConfigured = false;
        return;
      }

      this.transporter = nodemailer.createTransport({
        host: config.host || process.env.SMTP_HOST || 'smtp.gmail.com',
        port: config.port || process.env.SMTP_PORT || 587,
        secure: config.secure || process.env.SMTP_SECURE === 'true' || false,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      // Verify connection
      this.transporter.verify((error, success) => {
        if (error) {
          console.error('❌ Email service verification failed:', error.message);
          console.warn('   Email notifications will be disabled. Check your SMTP configuration.');
          this.isConfigured = false;
        } else {
          console.log('✅ Email service is ready to send messages');
          this.isConfigured = true;
        }
      });

      this.fromEmail = config.from || process.env.SMTP_FROM || 'noreply@dashboardbuilder.com';
      this.fromName = config.fromName || process.env.SMTP_FROM_NAME || 'Dashboard Builder';
    } catch (error) {
      console.error('❌ Error initializing email service:', error);
      this.isConfigured = false;
    }
  }

  /**
   * Send email
   * @param {Object} options - Email options
   * @returns {Promise<boolean>} Success status
   */
  async sendEmail(options) {
    if (!this.isConfigured || !this.transporter) {
      console.warn('⚠️ Email service not configured, skipping email send');
      return false;
    }

    try {
      const mailOptions = {
        from: `"${this.fromName}" <${this.fromEmail}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log('✅ Email sent successfully:', result.messageId);
      return true;
    } catch (error) {
      console.error('❌ Error sending email:', error);
      return false;
    }
  }

  /**
   * Send dashboard shared notification email
   * @param {Object} options - Email options
   * @returns {Promise<boolean>} Success status
   */
  async sendDashboardSharedEmail(options) {
    const {
      to,
      toName,
      dashboardName,
      sharedByName,
      sharedByEmail,
      permissionType,
      shareMessage,
      dashboardUrl,
      isRoleBased = false,
      roleName = null
    } = options;

    const subject = isRoleBased 
      ? `Dashboard "${dashboardName}" shared with your role (${roleName})`
      : `Dashboard "${dashboardName}" shared with you`;

    const html = this.generateDashboardSharedEmailHTML({
      toName,
      dashboardName,
      sharedByName,
      sharedByEmail,
      permissionType,
      shareMessage,
      dashboardUrl,
      isRoleBased,
      roleName
    });

    const text = this.generateDashboardSharedEmailText({
      toName,
      dashboardName,
      sharedByName,
      sharedByEmail,
      permissionType,
      shareMessage,
      dashboardUrl,
      isRoleBased,
      roleName
    });

    return await this.sendEmail({
      to,
      subject,
      html,
      text
    });
  }

  /**
   * Generate HTML email template for dashboard sharing
   * @param {Object} data - Email data
   * @returns {string} HTML content
   */
  generateDashboardSharedEmailHTML(data) {
    const {
      toName,
      dashboardName,
      sharedByName,
      sharedByEmail,
      permissionType,
      shareMessage,
      dashboardUrl,
      isRoleBased,
      roleName
    } = data;

    const permissionText = permissionType === 'write' ? 'edit' : 'view';
    const roleText = isRoleBased ? ` with your role (${roleName})` : '';

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard Shared</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
        .content { background: #ffffff; padding: 30px; border: 1px solid #e9ecef; }
        .footer { background: #f8f9fa; padding: 20px; border-radius: 0 0 8px 8px; text-align: center; font-size: 14px; color: #6c757d; }
        .button { display: inline-block; background: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .button:hover { background: #0056b3; }
        .permission-badge { display: inline-block; background: ${permissionType === 'write' ? '#28a745' : '#17a2b8'}; color: white; padding: 4px 8px; border-radius: 3px; font-size: 12px; font-weight: bold; }
        .message-box { background: #f8f9fa; border-left: 4px solid #007bff; padding: 15px; margin: 20px 0; }
        .divider { border-top: 1px solid #e9ecef; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📊 Dashboard Shared</h1>
        </div>
        
        <div class="content">
            <h2>Hello ${toName}!</h2>
            
            <p><strong>${sharedByName}</strong> (${sharedByEmail}) has shared a dashboard${roleText} with you.</p>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
                <h3 style="margin-top: 0;">📈 ${dashboardName}</h3>
                <p><strong>Permission:</strong> <span class="permission-badge">${permissionText.toUpperCase()}</span></p>
                ${isRoleBased ? `<p><strong>Shared with role:</strong> ${roleName}</p>` : ''}
            </div>
            
            ${shareMessage ? `
            <div class="message-box">
                <strong>Message from ${sharedByName}:</strong><br>
                "${shareMessage}"
            </div>
            ` : ''}
            
            <p>You can now access this dashboard and ${permissionText} it according to your permissions.</p>
            
            <div style="text-align: center;">
                <a href="${dashboardUrl || '#'}" class="button">View Dashboard</a>
            </div>
            
            <div class="divider"></div>
            
            <p><small>
                This notification was sent because a dashboard was shared with you${isRoleBased ? ' through your role' : ''}. 
                If you believe this is an error, please contact your administrator.
            </small></p>
        </div>
        
        <div class="footer">
            <p>Dashboard Builder System</p>
            <p>This is an automated message, please do not reply to this email.</p>
        </div>
    </div>
</body>
</html>`;
  }

  /**
   * Generate text email template for dashboard sharing
   * @param {Object} data - Email data
   * @returns {string} Text content
   */
  generateDashboardSharedEmailText(data) {
    const {
      toName,
      dashboardName,
      sharedByName,
      sharedByEmail,
      permissionType,
      shareMessage,
      dashboardUrl,
      isRoleBased,
      roleName
    } = data;

    const permissionText = permissionType === 'write' ? 'edit' : 'view';
    const roleText = isRoleBased ? ` with your role (${roleName})` : '';

    return `
DASHBOARD SHARED

Hello ${toName}!

${sharedByName} (${sharedByEmail}) has shared a dashboard${roleText} with you.

Dashboard: ${dashboardName}
Permission: ${permissionText.toUpperCase()}
${isRoleBased ? `Shared with role: ${roleName}` : ''}

${shareMessage ? `Message from ${sharedByName}: "${shareMessage}"` : ''}

You can now access this dashboard and ${permissionText} it according to your permissions.

${dashboardUrl ? `View Dashboard: ${dashboardUrl}` : ''}

---
Dashboard Builder System
This is an automated message, please do not reply to this email.
`;
  }

  /**
   * Send test email
   * @param {string} to - Recipient email
   * @returns {Promise<boolean>} Success status
   */
  async sendTestEmail(to) {
    return await this.sendEmail({
      to,
      subject: 'Dashboard Builder - Test Email',
      html: '<h1>Test Email</h1><p>This is a test email from Dashboard Builder system.</p>',
      text: 'Test Email\n\nThis is a test email from Dashboard Builder system.'
    });
  }
}

module.exports = new EmailService();
