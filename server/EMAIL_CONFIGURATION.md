# Email Configuration Guide

This guide explains how to configure email notifications for dashboard sharing.

## Environment Variables

Add these variables to your `.env` file:

```env
# Email Configuration (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=noreply@dashboardbuilder.com
SMTP_FROM_NAME=Dashboard Builder

# Frontend URL for dashboard links
FRONTEND_URL=http://localhost:4200
```

## Gmail Configuration

To use Gmail as your SMTP provider:

1. **Enable 2-Factor Authentication** on your Google account
2. **Generate an App Password**:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a password for "Mail"
   - Use this password as `SMTP_PASS`
3. **Set your Gmail address** as `SMTP_USER`

## Other SMTP Providers

### Outlook/Hotmail
```env
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_SECURE=false
```

### Yahoo Mail
```env
SMTP_HOST=smtp.mail.yahoo.com
SMTP_PORT=587
SMTP_SECURE=false
```

### Custom SMTP Server
```env
SMTP_HOST=your-smtp-server.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_username
SMTP_PASS=your_password
```

## Testing Email Configuration

You can test the email configuration by calling the test endpoint:

```bash
POST /api/dashboards/test-email
{
  "to": "test@example.com"
}
```

## Email Templates

The system includes two email templates:

1. **User-specific sharing**: Sent when dashboard is shared with specific users
2. **Role-based sharing**: Sent when dashboard is shared with roles

Both templates include:
- Dashboard name and description
- Sharer information
- Permission level (read/write)
- Direct link to dashboard
- Custom message from sharer

## Troubleshooting

### Common Issues

1. **"Email service not configured"**
   - Check that all SMTP environment variables are set
   - Verify SMTP credentials are correct

2. **"Authentication failed"**
   - For Gmail: Use App Password, not regular password
   - Check username format (email address)

3. **"Connection timeout"**
   - Check SMTP host and port
   - Verify firewall settings
   - Try different port (465 for SSL, 587 for TLS)

### Debug Mode

Enable debug logging by setting:
```env
NODE_ENV=development
```

This will show detailed email sending logs in the console.
