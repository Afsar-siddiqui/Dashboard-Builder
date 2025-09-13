# Database Query Scripts

This directory contains scripts for running queries against the `dashboard_builder` database.

## Available Scripts

### 1. Interactive Query Runner (`run-query.js`)
An interactive script that allows you to run queries in a REPL-like environment.

```bash
node scripts/run-query.js
```

**Features:**
- Interactive command-line interface
- Built-in commands for common operations
- Direct SQL query execution
- Real-time results display

**Built-in Commands:**
- `help` - Show available commands
- `tables` - List all database tables
- `users` - Show all users with roles and organizations
- `organizations` - Show all organizations
- `dashboards` - Show all dashboards
- `user-orgs` - Show user-organization mappings
- `stats` - Show database statistics
- `clear` - Clear the screen
- `exit` - Exit the script

### 2. Simple Query Runner (`query.js`)
Run a single SQL query from the command line.

```bash
node scripts/query.js "SELECT * FROM users WHERE is_active = 1"
```

**Usage:**
```bash
# Show all users
node scripts/query.js "SELECT * FROM users"

# Count dashboards by organization
node scripts/query.js "SELECT o.name, COUNT(d.id) as dashboard_count FROM organizations o LEFT JOIN dashboards d ON o.id = d.organization_id GROUP BY o.name"

# Find inactive users
node scripts/query.js "SELECT * FROM users WHERE last_login_at < DATEADD(day, -30, GETDATE())"
```

### 3. Common Queries (`common-queries.js`)
Pre-defined useful queries for common database operations.

```bash
# List available queries
node scripts/common-queries.js

# Run a specific query
node scripts/common-queries.js users
node scripts/common-queries.js dashboards
node scripts/common-queries.js stats
```

**Available Queries:**
- `users` - All users with roles and organizations
- `organizations` - All organizations with user counts
- `dashboards` - All dashboards with metadata
- `user-orgs` - User-organization mappings
- `dashboard-shares` - Dashboard sharing information
- `stats` - Database statistics
- `recent-activity` - Recent user activity
- `inactive-users` - Users who haven't logged in recently
- `dashboard-usage` - Dashboard usage analytics
- `data-sources` - All data sources

## Database Configuration

All scripts use the following database configuration:
- **Server**: localhost
- **Database**: dashboard_builder
- **User**: sa
- **Password**: 1234

To modify the configuration, edit the `config` object in each script file.

## Examples

### Check Database Health
```bash
node scripts/common-queries.js stats
```

### Find Users Without Organizations
```bash
node scripts/query.js "SELECT u.* FROM users u LEFT JOIN user_organizations uo ON u.id = uo.user_id WHERE uo.user_id IS NULL"
```

### Show Dashboard Activity
```bash
node scripts/common-queries.js recent-activity
```

### Interactive Mode
```bash
node scripts/run-query.js
SQL> SELECT COUNT(*) as total_dashboards FROM dashboards
SQL> SELECT * FROM organizations
SQL> exit
```

## Troubleshooting

### Connection Issues
If you get connection errors:
1. Ensure SQL Server is running
2. Check the database credentials
3. Verify the database exists
4. Check firewall settings

### Permission Issues
Make sure the database user has appropriate permissions:
- SELECT on all tables
- INSERT/UPDATE/DELETE for data modification
- EXECUTE for stored procedures

### Query Errors
- Check SQL syntax
- Verify table and column names
- Ensure proper data types
- Check foreign key constraints

## Security Notes

⚠️ **Important Security Considerations:**
- These scripts contain database credentials in plain text
- Only use in development environments
- For production, use environment variables or secure configuration
- Never commit credentials to version control
- Consider using connection strings or encrypted configuration files

## Contributing

To add new queries to `common-queries.js`:
1. Add the query to the `queries` object
2. Use descriptive names
3. Include proper error handling
4. Test the query before committing
5. Update this README with the new query name
