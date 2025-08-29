import { Component, OnInit, OnDestroy } from '@angular/core';
import { DashboardTemplateService, DashboardTemplate } from '../../services/dashboard-template.service';
import { DashboardStateService } from '../../../core/dashboard-state.service';
import { Subscription } from 'rxjs';

// === NEW INTERFACES FOR ENHANCED FUNCTIONALITY ===

/**
 * Interface for tracking template operations for undo/redo functionality
 */
export interface TemplateOperation {
  id: string;
  type: 'create' | 'delete' | 'import' | 'export' | 'apply';
  templateId: string;
  templateData?: DashboardTemplate;
  timestamp: Date;
  description: string;
}

/**
 * Interface for template statistics and metadata
 */
export interface TemplateStats {
  widgetCount: number;
  complexity: 'simple' | 'moderate' | 'complex';
  estimatedLoadTime: number;
  dataSourceCount: number;
  lastUsed?: Date;
  usageCount: number;
  rating: number;
}

/**
 * Interface for widget breakdown analysis
 */
export interface WidgetBreakdown {
  type: string;
  count: number;
  percentage: number;
  icon: string;
}

/**
 * Interface for validation results
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  suggestions: string[];
}

/**
 * Template Library Component for Dashboard Builder
 * 
 * This component provides a comprehensive interface for managing dashboard templates,
 * including built-in templates, custom templates, and template operations like
 * preview, apply, export, import, and deletion.
 * 
 * Key Features:
 * - Browse and search dashboard templates by category
 * - Preview templates before applying
 * - Create custom templates from current dashboard
 * - Import/export templates for sharing
 * - Template management (delete custom templates)
 * - Category-based organization and filtering
 * 
 * Usage:
 * ```html
 * <app-template-library></app-template-library>
 * ```
 */
@Component({
  selector: 'app-template-library',
  templateUrl: './template-library.component.html',
  styleUrls: ['./template-library.component.css']
})
export class TemplateLibraryComponent implements OnInit, OnDestroy {
  /** Array of all available dashboard templates */
  templates: DashboardTemplate[] = [];
  
  /** Filtered templates based on search and category selection */
  filteredTemplates: DashboardTemplate[] = [];
  
  /** Available template categories for filtering */
  categories: string[] = [];
  
  /** Currently selected category filter (defaults to 'all') */
  selectedCategory: string = 'all';
  
  /** Current search query for filtering templates */
  searchQuery: string = '';
  
  /** Flag to show/hide the custom template creation form */
  showCreateForm = false;
  
  /** Currently selected template for preview or operations */
  selectedTemplate: DashboardTemplate | null = null;
  
  /** Flag to show/hide template preview modal */
  showPreview = false;

  /** Form data for creating custom templates */
  customTemplate = {
    name: '',
    description: '',
    category: 'custom'
  };

  // === NEW ESSENTIAL PROPERTIES ===
  
  /** Loading states for better user experience */
  isLoading = false;
  isImporting = false;
  isExporting = false;
  isDeleting = false;
  isCreating = false;
  
  /** Template selection for bulk operations */
  selectedTemplates: Set<string> = new Set();
  
  /** Operation history for undo/redo functionality */
  operationHistory: TemplateOperation[] = [];
  currentOperationIndex: number = -1;
  
  /** User preferences and favorites */
  favoriteTemplates: Set<string> = new Set();
  recentTemplates: string[] = [];
  
  /** Search and filter enhancements */
  widgetTypeFilter: string = '';
  complexityFilter: 'simple' | 'moderate' | 'complex' | 'all' = 'all';
  minWidgets: number = 0;
  maxWidgets: number = 100;
  
  /** Template statistics and metadata */
  templateStats: { [key: string]: TemplateStats } = {};
  
  /** Error and success message management */
  currentMessage: { type: 'success' | 'error' | 'info', text: string, details?: string } | null = null;
  messageTimeout: any = null;

  /** Subscription management for cleanup */
  private subscription = new Subscription();

  /**
   * Constructor initializes the template library component
   * 
   * @param templateService - Service for managing dashboard templates
   * @param dashboardState - Service for managing current dashboard state
   */
  constructor(
    private templateService: DashboardTemplateService,
    private dashboardState: DashboardStateService
  ) {}

  /**
   * Lifecycle hook that is called after data-bound properties are initialized
   * 
   * Loads all available templates and categories when the component initializes.
   * Sets up the initial state for the template library.
   * 
   * Usage: Automatically called by Angular, no manual invocation needed.
   */
  ngOnInit(): void {
    this.loadTemplates();
    this.loadCategories();
    this.loadUserPreferences();
  }

  /**
   * Lifecycle hook that is called when the component is destroyed
   * 
   * Unsubscribes from all subscriptions to prevent memory leaks.
   * Ensures proper cleanup of resources.
   * 
   * Usage: Automatically called by Angular, no manual invocation needed.
   */
  ngOnDestroy(): void {
    this.subscription.unsubscribe();
    this.clearMessageTimeout();
  }

  // === NEW ESSENTIAL METHODS ===

  /**
   * Shows a success message to the user
   * 
   * @param message - The success message to display
   * @param duration - How long to show the message (default: 3000ms)
   */
  showSuccessMessage(message: string, duration: number = 3000): void {
    this.showMessage('success', message, undefined, duration);
  }

  /**
   * Shows an error message to the user
   * 
   * @param message - The error message to display
   * @param details - Optional detailed error information
   * @param duration - How long to show the message (default: 5000ms)
   */
  showErrorMessage(message: string, details?: string, duration: number = 5000): void {
    this.showMessage('error', message, details, duration);
  }

  /**
   * Shows an info message to the user
   * 
   * @param message - The info message to display
   * @param duration - How long to show the message (default: 3000ms)
   */
  showInfoMessage(message: string, duration: number = 3000): void {
    this.showMessage('info', message, undefined, duration);
  }

  /**
   * Internal method to show messages with timeout
   */
  private showMessage(type: 'success' | 'error' | 'info', text: string, details?: string, duration: number = 3000): void {
    this.clearMessageTimeout();
    this.currentMessage = { type, text, details };
    
    this.messageTimeout = setTimeout(() => {
      this.currentMessage = null;
    }, duration);
  }

  /**
   * Clears the current message timeout
   */
  private clearMessageTimeout(): void {
    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
      this.messageTimeout = null;
    }
  }

  /**
   * Shows a confirmation dialog
   * 
   * @param title - Dialog title
   * @param message - Confirmation message
   * @returns Promise that resolves to true if confirmed, false if cancelled
   */
  showConfirmationDialog(title: string, message: string): Promise<boolean> {
    return new Promise((resolve) => {
      const confirmed = confirm(`${title}\n\n${message}`);
      resolve(confirmed);
    });
  }

  /**
   * Loads user preferences from localStorage
   */
  private loadUserPreferences(): void {
    try {
      const favorites = localStorage.getItem('template_favorites');
      if (favorites) {
        this.favoriteTemplates = new Set(JSON.parse(favorites));
      }
      
      const recent = localStorage.getItem('template_recent');
      if (recent) {
        this.recentTemplates = JSON.parse(recent);
      }
    } catch (error) {
      console.warn('Failed to load user preferences:', error);
    }
  }

  /**
   * Saves user preferences to localStorage
   */
  private saveUserPreferences(): void {
    try {
      localStorage.setItem('template_favorites', JSON.stringify([...this.favoriteTemplates]));
      localStorage.setItem('template_recent', JSON.stringify(this.recentTemplates));
    } catch (error) {
      console.warn('Failed to save user preferences:', error);
    }
  }

  /**
   * Toggles favorite status for a template
   * 
   * @param template - The template to toggle favorite status for
   */
  toggleFavorite(template: DashboardTemplate): void {
    if (this.favoriteTemplates.has(template.id)) {
      this.favoriteTemplates.delete(template.id);
      this.showInfoMessage('Removed from favorites');
    } else {
      this.favoriteTemplates.add(template.id);
      this.showSuccessMessage('Added to favorites');
    }
    this.saveUserPreferences();
  }

  /**
   * Checks if a template is marked as favorite
   * 
   * @param template - The template to check
   * @returns True if template is favorited
   */
  isFavorite(template: DashboardTemplate): boolean {
    return this.favoriteTemplates.has(template.id);
  }

  /**
   * Gets all favorite templates
   * 
   * @returns Array of favorite templates
   */
  getFavoriteTemplates(): DashboardTemplate[] {
    return this.templates.filter(t => this.favoriteTemplates.has(t.id));
  }

  /**
   * Gets recently used templates
   * 
   * @returns Array of recently used templates
   */
  getRecentTemplates(): DashboardTemplate[] {
    return this.templates.filter(t => this.recentTemplates.includes(t.id));
  }

  /**
   * Tracks template usage for recent templates feature
   * 
   * @param templateId - ID of the template being used
   */
  trackTemplateUsage(templateId: string): void {
    // Remove from recent if already exists
    this.recentTemplates = this.recentTemplates.filter(id => id !== templateId);
    
    // Add to beginning of recent list
    this.recentTemplates.unshift(templateId);
    
    // Keep only last 10 recent templates
    if (this.recentTemplates.length > 10) {
      this.recentTemplates = this.recentTemplates.slice(0, 10);
    }
    
    this.saveUserPreferences();
  }

  /**
   * Checks template compatibility with current dashboard
   * 
   * @param template - The template to check
   * @returns True if template is compatible
   */
  checkTemplateCompatibility(template: DashboardTemplate): boolean {
    // Basic compatibility check - can be enhanced later
    return template && template.widgets && template.widgets.length > 0;
  }

  /**
   * Validates template data structure
   * 
   * @param template - The template to validate
   * @returns Validation result with errors and suggestions
   */
  validateTemplateData(template: DashboardTemplate): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const suggestions: string[] = [];

    if (!template.name || template.name.trim().length === 0) {
      errors.push('Template name is required');
    }

    if (!template.widgets || template.widgets.length === 0) {
      errors.push('Template must contain at least one widget');
    }

    if (template.widgets && template.widgets.length > 20) {
      warnings.push('Template has many widgets which may impact performance');
      suggestions.push('Consider reducing widget count or using lazy loading');
    }

    if (!template.layout) {
      errors.push('Template layout configuration is missing');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestions
    };
  }

  /**
   * Gets template statistics and metadata
   * 
   * @param template - The template to analyze
   * @returns Template statistics object
   */
  getTemplateStats(template: DashboardTemplate): TemplateStats {
    if (this.templateStats[template.id]) {
      return this.templateStats[template.id];
    }

    const widgetCount = template.widgets?.length || 0;
    const complexity = this.calculateComplexity(widgetCount);
    const estimatedLoadTime = this.estimateLoadTime(widgetCount, complexity);
    const dataSourceCount = template.dataSources?.length || 0;

    const stats: TemplateStats = {
      widgetCount,
      complexity,
      estimatedLoadTime,
      dataSourceCount,
      usageCount: 0,
      rating: 0
    };

    this.templateStats[template.id] = stats;
    return stats;
  }

  /**
   * Calculates template complexity based on widget count
   * 
   * @param widgetCount - Number of widgets in template
   * @returns Complexity level
   */
  private calculateComplexity(widgetCount: number): 'simple' | 'moderate' | 'complex' {
    if (widgetCount <= 3) return 'simple';
    if (widgetCount <= 8) return 'moderate';
    return 'complex';
  }

  /**
   * Estimates template load time based on complexity
   * 
   * @param widgetCount - Number of widgets
   * @param complexity - Template complexity
   * @returns Estimated load time in milliseconds
   */
  private estimateLoadTime(widgetCount: number, complexity: 'simple' | 'moderate' | 'complex'): number {
    const baseTime = 200; // Base load time
    const widgetTime = widgetCount * 50; // Time per widget
    const complexityMultiplier = complexity === 'simple' ? 1 : complexity === 'moderate' ? 1.5 : 2;
    
    return Math.round((baseTime + widgetTime) * complexityMultiplier);
  }

  /**
   * Gets widget breakdown for a template
   * 
   * @param template - The template to analyze
   * @returns Array of widget breakdown information
   */
  getWidgetBreakdown(template: DashboardTemplate): WidgetBreakdown[] {
    if (!template.widgets) return [];

    const widgetCounts: { [key: string]: number } = {};
    const totalWidgets = template.widgets.length;

    template.widgets.forEach(widget => {
      widgetCounts[widget.type] = (widgetCounts[widget.type] || 0) + 1;
    });

    return Object.entries(widgetCounts).map(([type, count]) => ({
      type,
      count,
      percentage: Math.round((count / totalWidgets) * 100),
      icon: this.getWidgetIcon(type)
    }));
  }

  /**
   * Enhanced search by widget type
   * 
   * @param widgetType - The widget type to search for
   * @returns Array of templates containing the specified widget type
   */
  searchByWidgetType(widgetType: string): DashboardTemplate[] {
    if (!widgetType.trim()) return this.templates;
    
    return this.templates.filter(template => 
      template.widgets?.some(widget => 
        widget.type.toLowerCase().includes(widgetType.toLowerCase())
      )
    );
  }

  /**
   * Enhanced search by complexity level
   * 
   * @param complexity - The complexity level to filter by
   * @returns Array of templates matching the complexity
   */
  searchByComplexity(complexity: 'simple' | 'moderate' | 'complex'): DashboardTemplate[] {
    return this.templates.filter(template => {
      const stats = this.getTemplateStats(template);
      return stats.complexity === complexity;
    });
  }

  /**
   * Filter templates by widget count range
   * 
   * @param min - Minimum widget count
   * @param max - Maximum widget count
   * @returns Array of templates within the widget count range
   */
  filterByWidgetCount(min: number, max: number): DashboardTemplate[] {
    return this.templates.filter(template => {
      const widgetCount = template.widgets?.length || 0;
      return widgetCount >= min && widgetCount <= max;
    });
  }

  /**
   * Enhanced filter application with new search criteria
   */
  applyFilters(): void {
    let filtered = [...this.templates];

    // Apply category filter
    if (this.selectedCategory !== 'all') {
      filtered = filtered.filter(template => template.category === this.selectedCategory);
    }

    // Apply widget type search
    if (this.widgetTypeFilter.trim()) {
      filtered = filtered.filter(template => 
        template.widgets?.some(widget => 
          widget.type.toLowerCase().includes(this.widgetTypeFilter.toLowerCase())
        )
      );
    }

    // Apply complexity filter
    if (this.complexityFilter !== 'all') {
      filtered = filtered.filter(template => {
        const stats = this.getTemplateStats(template);
        return stats.complexity === this.complexityFilter;
      });
    }

    // Apply widget count filter
    filtered = filtered.filter(template => {
      const widgetCount = template.widgets?.length || 0;
      return widgetCount >= this.minWidgets && widgetCount <= this.maxWidgets;
    });

    // Apply search filter
    if (this.searchQuery.trim()) {
      const searchResults = this.templateService.searchTemplates(this.searchQuery);
      filtered = filtered.filter(template => 
        searchResults.some(result => result.id === template.id)
      );
    }

    this.filteredTemplates = filtered;
  }

  // === RESTORED ESSENTIAL METHODS ===

  /**
   * Loads all available dashboard templates from the template service
   * 
   * Retrieves the complete list of templates and applies current filters
   * to update the filtered templates display. This method is called
   * during initialization and after template operations.
   * 
   * Usage:
   * ```typescript
   * // Refresh templates after creating/deleting
   * this.loadTemplates();
   * 
   * // Force reload of templates
   * this.loadTemplates();
   * ```
   */
  loadTemplates(): void {
    this.isLoading = true;
    try {
      this.templates = this.templateService.getAllTemplates();
      this.applyFilters();
    } catch (error) {
      this.showErrorMessage('Failed to load templates', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * Loads all available template categories for filtering
   * 
   * Retrieves the list of categories from the template service to populate
   * the category filter dropdown. Categories include built-in types like
   * 'sales', 'analytics', 'operations', etc.
   * 
   * Usage: Automatically called in ngOnInit, no manual invocation needed.
   */
  loadCategories(): void {
    try {
      this.categories = this.templateService.getTemplateCategories();
    } catch (error) {
      this.showErrorMessage('Failed to load categories', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Handles category filter changes and updates the template display
   * 
   * Called when user selects a different category from the dropdown.
   * Updates the selected category and reapplies filters to show
   * only templates from the selected category.
   * 
   * @param category - The selected category name (e.g., 'sales', 'analytics')
   * 
   * Usage:
   * ```typescript
   * // Handle category selection change
   * this.onCategoryChange('finance');
   * 
   * // In template:
   * <select (change)="onCategoryChange($event.target.value)">
   *   <option value="sales">Sales</option>
   *   <option value="finance">Finance</option>
   * </select>
   * ```
   */
  onCategoryChange(category: string): void {
    this.selectedCategory = category;
    this.applyFilters();
  }

  /**
   * Handles search query changes and updates the template display
   * 
   * Called when the search input changes to filter templates by name,
   * description, or other searchable fields. Automatically applies
   * the search filter along with any active category filter.
   * 
   * Usage:
   * ```typescript
   * // Handle search input changes
   * this.onSearchChange();
   * 
   * // In template:
   * <input type="text" [(ngModel)]="searchQuery" (input)="onSearchChange()">
   * ```
   */
  onSearchChange(): void {
    this.applyFilters();
  }

  /**
   * Clears the current search query and resets the template display
   * 
   * Removes the search filter to show all templates (subject to category filter).
   * Useful for providing a "clear search" button or reset functionality.
   * 
   * Usage:
   * ```typescript
   * // Clear search and show all templates
   * this.clearSearch();
   * 
   * // In template:
   * <button (click)="clearSearch()">Clear Search</button>
   * ```
   */
  clearSearch(): void {
    this.searchQuery = '';
    this.widgetTypeFilter = '';
    this.complexityFilter = 'all';
    this.minWidgets = 0;
    this.maxWidgets = 100;
    this.applyFilters();
  }

  /**
   * Opens the template preview modal for a selected template
   * 
   * Sets the selected template and shows the preview modal so users can
   * examine the template's layout, widgets, and configuration before
   * deciding to apply it to their dashboard.
   * 
   * @param template - The DashboardTemplate object to preview
   * 
   * Usage:
   * ```typescript
   * // Preview a specific template
   * this.previewTemplate(this.templates[0]);
   * 
   * // In template:
   * <div *ngFor="let template of filteredTemplates" 
   *      (click)="previewTemplate(template)">
   *   {{ template.name }}
   * </div>
   * ```
   */
  previewTemplate(template: DashboardTemplate): void {
    this.selectedTemplate = template;
    this.showPreview = true;
    
    // Track template usage for recent templates
    this.trackTemplateUsage(template.id);
  }

  /**
   * Closes the template preview modal and resets selection
   * 
   * Hides the preview modal and clears the selected template reference.
   * Called when user closes the preview or after applying a template.
   * 
   * Usage:
   * ```typescript
   * // Close preview modal
   * this.closePreview();
   * 
   * // In template:
   * <button (click)="closePreview()">Close</button>
   * ```
   */
  closePreview(): void {
    this.showPreview = false;
    this.selectedTemplate = null;
  }

  /**
   * Applies a selected template to the current dashboard
   * 
   * Replaces the current dashboard configuration with the selected template.
   * Shows a confirmation dialog to prevent accidental template application.
   * Updates the dashboard state and closes the preview modal on success.
   * 
   * @param template - The DashboardTemplate to apply to the current dashboard
   * 
   * Usage:
   * ```typescript
   * // Apply a template to current dashboard
   * this.applyTemplate(this.selectedTemplate);
   * 
   * // In template:
   * <button (click)="applyTemplate(template)">Apply Template</button>
   * ```
   */
  applyTemplate(template: DashboardTemplate): void {
    if (confirm(`Are you sure you want to apply the "${template.name}" template? This will replace your current dashboard.`)) {
      const success = this.templateService.applyTemplate(template.id, this.dashboardState);
      
      if (success) {
        this.closePreview();
        // You could emit an event here to notify the parent component
        console.log(`Template "${template.name}" applied successfully!`);
      } else {
        alert('Failed to apply template. Please try again.');
      }
    }
  }

  /**
   * Creates a custom template from the current dashboard configuration
   * 
   * Captures the current dashboard state (widgets, layout, theme) and creates
   * a new custom template that can be reused later. Validates the template
   * name and handles errors gracefully.
   * 
   * Template Creation Process:
   * 1. Validates template name
   * 2. Captures current dashboard state
   * 3. Creates template via service
   * 4. Refreshes template list
   * 5. Resets form and shows success message
   * 
   * Usage:
   * ```typescript
   * // Create custom template from current dashboard
   * this.customTemplate.name = 'My Sales Dashboard';
   * this.customTemplate.description = 'Custom dashboard for sales team';
   * this.createCustomTemplate();
   * 
   * // In template:
   * <button (click)="createCustomTemplate()">Save as Template</button>
   * ```
   */
  createCustomTemplate(): void {
    if (!this.customTemplate.name.trim()) {
      alert('Please enter a template name.');
      return;
    }

    try {
      const currentItems = this.dashboardState.items;
      const currentLayout = { maxCols: 24, maxRows: 500, gridSize: 20 }; // Default layout
      const currentTheme = 'default'; // You could get this from theme service

      const templateId = this.templateService.createCustomTemplate(
        this.customTemplate.name,
        this.customTemplate.description,
        this.customTemplate.category,
        currentItems,
        currentLayout,
        currentTheme
      );

      if (templateId) {
        this.showCreateForm = false;
        this.customTemplate = { name: '', description: '', category: 'custom' };
        this.loadTemplates(); // Refresh the list
        alert('Custom template created successfully!');
      } else {
        alert('Failed to create custom template.');
      }
    } catch (error) {
      console.error('Error creating custom template:', error);
      alert('Error creating custom template. Please try again.');
    }
  }

  /**
   * Exports a template configuration to a JSON file
   * 
   * Downloads the template configuration as a JSON file that can be shared
   * with other users or imported into other dashboard builder instances.
   * Generates a filename based on the template name.
   * 
   * @param template - The DashboardTemplate to export
   * 
   * Export Process:
   * 1. Retrieves template configuration from service
   * 2. Creates downloadable blob with JSON content
   * 3. Generates filename from template name
   * 4. Triggers file download
   * 5. Cleans up blob URL
   * 
   * Usage:
   * ```typescript
   * // Export a template to file
   * this.exportTemplate(this.selectedTemplate);
   * 
   * // In template:
   * <button (click)="exportTemplate(template)">Export</button>
   * ```
   */
  exportTemplate(template: DashboardTemplate): void {
    const config = this.templateService.exportTemplate(template.id);
    if (config) {
      const blob = new Blob([config], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${template.name.replace(/\s+/g, '-').toLowerCase()}-template.json`;
      a.click();
      window.URL.revokeObjectURL(url);
    } else {
      alert('Failed to export template.');
    }
  }

  /**
   * Gets the count of templates in a specific category
   * 
   * Returns the number of templates available in the specified category.
   * Useful for displaying category statistics or badge counts in the UI.
   * 
   * @param category - The category name to count templates for
   * @returns Number of templates in the specified category
   * 
   * Usage:
   * ```typescript
   * // Get count for sales category
   * const salesCount = this.getTemplateCountByCategory('sales');
   * 
   * // In template:
   * <span class="badge">{{ getTemplateCountByCategory('sales') }}</span>
   * ```
   */
  getTemplateCountByCategory(category: string): number {
    return this.templateService.getTemplateCountByCategory(category);
  }

  /**
   * Retrieves popular templates based on usage statistics
   * 
   * Returns a list of templates that are most frequently used or
   * highly rated by users. Useful for highlighting recommended
   * templates in the UI.
   * 
   * @returns Array of popular DashboardTemplate objects
   * 
   * Usage:
   * ```typescript
   * // Get popular templates for featured section
   * const popularTemplates = this.getPopularTemplates();
   * 
   * // In template:
   * <div class="featured-section">
   *   <h3>Popular Templates</h3>
   *   <div *ngFor="let template of getPopularTemplates()">
   *     {{ template.name }}
   *   </div>
   * </div>
   * ```
   */
  getPopularTemplates(): DashboardTemplate[] {
    return this.templateService.getPopularTemplates();
  }

  /**
   * Retrieves recently added or new templates
   * 
   * Returns a list of templates that are newly added to the library.
   * Useful for showcasing fresh content and encouraging exploration
   * of new template options.
   * 
   * @returns Array of new DashboardTemplate objects
   * 
   * Usage:
   * ```typescript
   * // Get new templates for "What's New" section
   * const newTemplates = this.getNewTemplates();
   * 
   * // In template:
   * <div class="new-section">
   *   <h3>What's New</h3>
   *   <div *ngFor="let template of getNewTemplates()">
   *     {{ template.name }}
   *   </div>
   * </div>
   * ```
   */
  getNewTemplates(): DashboardTemplate[] {
    return this.templateService.getNewTemplates();
  }

  /**
   * Gets the appropriate FontAwesome icon for a template category
   * 
   * Maps category names to visual icons that represent the category
   * type. Provides visual consistency and improves user experience
   * in the template library interface.
   * 
   * @param category - The category name to get icon for
   * @returns FontAwesome icon class name
   * 
   * Supported Categories:
   * - sales: chart-line icon
   * - analytics: chart-bar icon
   * - operations: cogs icon
   * - finance: dollar-sign icon
   * - marketing: bullhorn icon
   * - hr: users icon
   * - custom: palette icon
   * 
   * Usage:
   * ```typescript
   * // Get icon for sales category
   * const icon = this.getCategoryIcon('sales'); // Returns 'fas fa-chart-line'
   * 
   * // In template:
   * <i [class]="getCategoryIcon(template.category)"></i>
   * ```
   */
  getCategoryIcon(category: string): string {
    const iconMap: { [key: string]: string } = {
      'sales': 'fas fa-chart-line',
      'analytics': 'fas fa-chart-bar',
      'operations': 'fas fa-cogs',
      'finance': 'fas fa-dollar-sign',
      'marketing': 'fas fa-bullhorn',
      'hr': 'fas fa-users',
      'custom': 'fas fa-palette'
    };
    return iconMap[category] || 'fas fa-chart-pie';
  }

  /**
   * Gets the appropriate color for a template category
   * 
   * Maps category names to hex color codes that provide visual
   * distinction between different template types. Enhances the
   * user interface with consistent color coding.
   * 
   * @param category - The category name to get color for
   * @returns Hex color code as string
   * 
   * Color Scheme:
   * - sales: Green (#28a745)
   * - analytics: Blue (#17a2b8)
   * - operations: Primary Blue (#007bff)
   * - finance: Purple (#6f42c1)
   * - marketing: Orange (#fd7e14)
   * - hr: Pink (#e83e8c)
   * - custom: Gray (#6c757d)
   * 
   * Usage:
   * ```typescript
   * // Get color for finance category
   * const color = this.getCategoryColor('finance'); // Returns '#6f42c1'
   * 
   * // In template:
   * <div [style.background-color]="getCategoryColor(template.category)">
   *   {{ template.name }}
   * </div>
   * ```
   */
  getCategoryColor(category: string): string {
    const colorMap: { [key: string]: string } = {
      'sales': '#28a745',
      'analytics': '#17a2b8',
      'operations': '#007bff',
      'finance': '#6f42c1',
      'marketing': '#fd7e14',
      'hr': '#e83e8c',
      'custom': '#6c757d'
    };
    return colorMap[category] || '#6c757d';
  }

  /**
   * Checks if a template is a custom template created by the user or imported by the user
   * 
   * Determines whether a template can be modified, exported, or deleted by checking
   * if it's a custom template (ID starts with 'custom_') or an imported template
   * (ID starts with 'imported_'). Built-in templates are protected from modification.
   * 
   * @param template - The DashboardTemplate to check
   * @returns True if template is custom or imported, false if built-in
   * 
   * Template Types:
   * - custom_*: User-created templates from current dashboard
   * - imported_*: Templates imported from external files
   * - built-in: System-provided templates (protected)
   * 
   * Usage:
   * ```typescript
   * // Check if template can be managed by user
   * if (this.isCustomTemplate(template)) {
   *   this.showDeleteButton = true;
   *   this.showExportButton = true;
   * }
   * 
   * // In template:
   * <button *ngIf="isCustomTemplate(template)" 
   *         (click)="deleteCustomTemplate(template)">
   *   Delete Template
   * </button>
   * 
   * <button *ngIf="isCustomTemplate(template)" 
   *         (click)="exportTemplate(template)">
   *   Export Template
   * </button>
   * ```
   */
  isCustomTemplate(template: DashboardTemplate): boolean {
    return template.id.startsWith('custom_') || template.id.startsWith('imported_');
  }

  /**
   * Checks if a template is specifically a user-created custom template
   * 
   * Distinguishes between templates created from the current dashboard
   * and templates imported from external files. Useful for showing
   * different UI options or labels.
   * 
   * @param template - The DashboardTemplate to check
   * @returns True if template was created by user, false if imported or built-in
   * 
   * Usage:
   * ```typescript
   * // Check if template was created by user
   * if (this.isUserCreatedTemplate(template)) {
   *   this.showEditButton = true; // Allow editing user-created templates
   * }
   * 
   * // In template:
   * <span *ngIf="isUserCreatedTemplate(template)" class="badge badge-primary">
   *   Created by You
   * </span>
   * <span *ngIf="!isUserCreatedTemplate(template) && isCustomTemplate(template)" class="badge badge-info">
   *   Imported
   * </span>
   * ```
   */
  isUserCreatedTemplate(template: DashboardTemplate): boolean {
    return template.id.startsWith('custom_');
  }

  /**
   * Checks if a template is an imported template from external file
   * 
   * Identifies templates that were imported by the user from JSON files
   * or other external sources. These templates can be managed but not
   * edited in the same way as user-created templates.
   * 
   * @param template - The DashboardTemplate to check
   * @returns True if template was imported, false if created by user or built-in
   * 
   * Usage:
   * ```typescript
   * // Check if template was imported
   * if (this.isImportedTemplate(template)) {
   *   this.showImportInfo = true;
   *   this.showReimportOption = true;
   * }
   * 
   * // In template:
   * <div *ngIf="isImportedTemplate(template)" class="import-info">
   *   <small>Imported on {{ template.importDate | date }}</small>
   * </div>
   * ```
   */
  isImportedTemplate(template: DashboardTemplate): boolean {
    return template.id.startsWith('imported_');
  }

  /**
   * Gets the template type label for display purposes
   * 
   * Returns a human-readable label describing the template's origin
   * and management capabilities. Useful for UI tooltips and labels.
   * 
   * @param template - The DashboardTemplate to get label for
   * @returns String describing the template type
   * 
   * Template Type Labels:
   * - "Built-in": System-provided templates (protected)
   * - "Created by You": User-created templates (fully manageable)
   * - "Imported": External templates (exportable/deletable)
   * 
   * Usage:
   * ```typescript
   * // Get template type label
   * const typeLabel = this.getTemplateTypeLabel(template);
   * 
   * // In template:
   * <span class="template-type">{{ getTemplateTypeLabel(template) }}</span>
   * ```
   */
  getTemplateTypeLabel(template: DashboardTemplate): string {
    if (this.isUserCreatedTemplate(template)) {
      return 'Created by You';
    } else if (this.isImportedTemplate(template)) {
      return 'Imported';
    } else {
      return 'Built-in';
    }
  }

  /**
   * Gets the appropriate icon for the template type
   * 
   * Returns a FontAwesome icon that represents the template's origin
   * and management capabilities. Provides visual distinction between
   * different template types.
   * 
   * @param template - The DashboardTemplate to get icon for
   * @returns FontAwesome icon class name
   * 
   * Template Type Icons:
   * - Built-in: shield-alt (protected, system-provided)
   * - Created by You: user-edit (user-created, editable)
   * - Imported: download (imported, manageable)
   * 
   * Usage:
   * ```typescript
   * // Get template type icon
   * const typeIcon = this.getTemplateTypeIcon(template);
   * 
   * // In template:
   * <i [class]="getTemplateTypeIcon(template)" 
   *    [title]="getTemplateTypeLabel(template)"></i>
   * ```
   */
  getTemplateTypeIcon(template: DashboardTemplate): string {
    if (this.isUserCreatedTemplate(template)) {
      return 'fas fa-user-edit';
    } else if (this.isImportedTemplate(template)) {
      return 'fas fa-download';
    } else {
      return 'fas fa-shield-alt';
    }
  }

  /**
   * Gets the thumbnail image URL for a template
   * 
   * Returns the path to the template's thumbnail image for display
   * in the template library. Falls back to a placeholder image if
   * no thumbnail is available.
   * 
   * @param template - The DashboardTemplate to get thumbnail for
   * @returns URL string for the template thumbnail image
   * 
   * Usage:
   * ```typescript
   * // Get thumbnail for template display
   * const thumbnail = this.getTemplateThumbnail(template);
   * 
   * // In template:
   * <img [src]="getTemplateThumbnail(template)" [alt]="template.name">
   * ```
   */
  getTemplateThumbnail(template: DashboardTemplate): string {
    // For now, return a placeholder. In a real app, you'd have actual thumbnail images
    return template.thumbnail || 'assets/templates/placeholder.png';
  }

  /**
   * Gets the appropriate FontAwesome icon for a widget type
   * 
   * Maps widget type names to visual icons that represent the widget
   * functionality. Used for displaying widget icons in template previews
   * and descriptions.
   * 
   * @param widgetType - The widget type to get icon for
   * @returns FontAwesome icon class name
   * 
   * Supported Widget Types:
   * - kpi: chart-pie icon
   * - bar: chart-bar icon
   * - line: chart-line icon
   * - area: chart-area icon
   * - pie: chart-pie icon
   * - donut: circle-notch icon
   * - scatter: braille icon
   * - heatmap: th icon
   * - gauge: tachometer-alt icon
   * - table: table icon
   * - filter: filter icon
   * - progress: tasks icon
   * - link: external-link-alt icon
   * 
   * Usage:
   * ```typescript
   * // Get icon for bar chart widget
   * const icon = this.getWidgetIcon('bar'); // Returns 'fas fa-chart-bar'
   * 
   * // In template:
   * <i [class]="getWidgetIcon(widget.type)"></i>
   * ```
   */
  getWidgetIcon(widgetType: string): string {
    const iconMap: { [key: string]: string } = {
      'kpi': 'fas fa-chart-pie',
      'bar': 'fas fa-chart-bar',
      'line': 'fas fa-chart-line',
      'area': 'fas fa-chart-area',
      'pie': 'fas fa-chart-pie',
      'donut': 'fas fa-circle-notch',
      'scatter': 'fas fa-braille',
      'heatmap': 'fas fa-th',
      'gauge': 'fas fa-tachometer-alt',
      'table': 'fas fa-table',
      'filter': 'fas fa-filter',
      'progress': 'fas fa-tasks',
      'link': 'fas fa-external-link-alt'
    };
    return iconMap[widgetType] || 'fas fa-chart-pie';
  }

  /**
   * Deletes a custom or imported template from the template library
   * 
   * Removes a template that was created by the user or imported from
   * external files. Built-in templates cannot be deleted for safety.
   * Shows confirmation dialog and refreshes the template list after
   * successful deletion.
   * 
   * @param template - The DashboardTemplate to delete
   * 
   * Safety Features:
   * - Only allows deletion of custom and imported templates
   * - Shows confirmation dialog before deletion
   * - Prevents deletion of built-in templates
   * - Provides clear feedback on deletion success/failure
   * 
   * Usage:
   * ```typescript
   * // Delete a custom or imported template
   * this.deleteCustomTemplate(this.selectedTemplate);
   * 
   * // In template:
   * <button *ngIf="isCustomTemplate(template)" 
   *         (click)="deleteCustomTemplate(template)"
   *         class="btn btn-danger btn-sm">
   *   <i class="fas fa-trash"></i> Delete
   * </button>
   * ```
   */
  deleteCustomTemplate(template: DashboardTemplate): void {
    if (this.isCustomTemplate(template)) {
      const templateType = this.getTemplateTypeLabel(template);
      if (confirm(`Are you sure you want to delete the "${template.name}" template? This ${templateType.toLowerCase()} template will be permanently removed.`)) {
        const success = this.templateService.deleteCustomTemplate(template.id);
        if (success) {
          this.loadTemplates(); // Refresh the list
          alert('Template deleted successfully!');
        } else {
          alert('Failed to delete template. Please try again.');
        }
      }
    } else {
      alert('Built-in templates cannot be deleted.');
    }
  }

  /**
   * Imports a template configuration from a JSON file
   * 
   * Reads a template file selected by the user and imports it into the
   * template library. The imported template gets an 'imported_' prefix
   * to distinguish it from built-in and user-created templates.
   * Supports sharing templates between different dashboard builder instances.
   * 
   * @param event - File input change event containing the selected file
   * 
   * Import Process:
   * 1. Reads the selected file as text
   * 2. Passes configuration to template service (service adds 'imported_' prefix)
   * 3. Refreshes template list on success
   * 4. Shows success/error messages
   * 5. Imported templates become manageable (exportable/deletable)
   * 
   * Usage:
   * ```typescript
   * // Handle file selection for import
   * this.importTemplate(fileEvent);
   * 
   * // In template:
   * <input type="file" accept=".json" (change)="importTemplate($event)">
   * 
   * // After import, template becomes manageable:
   * <button *ngIf="isCustomTemplate(importedTemplate)" 
   *         (click)="exportTemplate(importedTemplate)">
   *   Export
   * </button>
   * ```
   */
  importTemplate(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const config = e.target.result;
        // Service automatically adds 'imported_' prefix
        const success = this.templateService.importTemplate(config);
        
        if (success) {
          this.loadTemplates(); // Refresh the list
          alert('Template imported successfully! You can now export or delete this template.');
        } else {
          alert('Failed to import template. Please check the file format.');
        }
      };
      reader.readAsText(file);
    }
  }
}
