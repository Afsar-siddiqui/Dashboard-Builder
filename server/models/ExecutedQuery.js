/**
 * ExecutedQuery Model
 * 
 * This model represents queries that have been successfully executed
 * and can be reused for widget data binding in the dashboard builder.
 */

class ExecutedQuery {
  constructor(data = {}) {
    this.id = data.id || this.generateId();
    this.name = data.name || 'Unnamed Query';
    this.description = data.description || '';
    this.query = data.query || '';
    this.connectionId = data.connectionId || '';
    this.connectionName = data.connectionName || '';
    this.databaseType = data.databaseType || '';
    this.databaseName = data.databaseName || '';
    this.resultColumns = data.resultColumns || [];
    this.resultRowCount = data.resultRowCount || 0;
    this.executionTime = data.executionTime || 0;
    this.lastExecuted = data.lastExecuted || new Date().toISOString();
    this.executionCount = data.executionCount || 1;
    this.isActive = data.isActive !== false;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
    this.createdBy = data.createdBy || 'system';
    this.tags = data.tags || [];
    this.favorite = data.favorite || false;
  }

  /**
   * Generate a unique ID for the query
   */
  generateId() {
    return 'query_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * Update the query execution statistics
   */
  updateExecutionStats(executionTime, rowCount, columns) {
    this.lastExecuted = new Date().toISOString();
    this.executionCount += 1;
    this.executionTime = executionTime;
    this.resultRowCount = rowCount;
    this.resultColumns = columns;
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Mark query as favorite
   */
  toggleFavorite() {
    this.favorite = !this.favorite;
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Add tags to the query
   */
  addTags(tags) {
    if (Array.isArray(tags)) {
      this.tags = [...new Set([...this.tags, ...tags])];
    } else if (typeof tags === 'string') {
      this.tags = [...new Set([...this.tags, tags])];
    }
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Remove tags from the query
   */
  removeTags(tags) {
    if (Array.isArray(tags)) {
      this.tags = this.tags.filter(tag => !tags.includes(tag));
    } else if (typeof tags === 'string') {
      this.tags = this.tags.filter(tag => tag !== tags);
    }
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Update query metadata
   */
  updateMetadata(updates) {
    Object.assign(this, updates);
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Get query summary for display
   */
  getSummary() {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      connectionName: this.connectionName,
      databaseType: this.databaseType,
      databaseName: this.databaseName,
      resultColumns: this.resultColumns,
      resultRowCount: this.resultRowCount,
      lastExecuted: this.lastExecuted,
      executionCount: this.executionCount,
      isActive: this.isActive,
      favorite: this.favorite,
      tags: this.tags
    };
  }

  /**
   * Validate the query object
   */
  validate() {
    const errors = [];
    
    if (!this.query || this.query.trim().length === 0) {
      errors.push('Query is required');
    }
    
    if (!this.connectionId) {
      errors.push('Connection ID is required');
    }
    
    if (!this.databaseType) {
      errors.push('Database type is required');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Convert to plain object
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      query: this.query,
      connectionId: this.connectionId,
      connectionName: this.connectionName,
      databaseType: this.databaseType,
      databaseName: this.databaseName,
      resultColumns: this.resultColumns,
      resultRowCount: this.resultRowCount,
      executionTime: this.executionTime,
      lastExecuted: this.lastExecuted,
      executionCount: this.executionCount,
      isActive: this.isActive,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      createdBy: this.createdBy,
      tags: this.tags,
      favorite: this.favorite
    };
  }
}

module.exports = ExecutedQuery;
