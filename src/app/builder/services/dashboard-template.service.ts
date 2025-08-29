import { Injectable } from '@angular/core';
import { GridsterItem } from 'angular-gridster2';

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  category: 'sales' | 'analytics' | 'operations' | 'finance' | 'marketing' | 'hr' | 'custom';
  thumbnail: string;
  tags: string[];
  widgets: TemplateWidget[];
  layout: {
    maxCols: number;
    maxRows: number;
    gridSize: number;
  };
  theme: string;
  dataSources: string[];
  isPopular?: boolean;
  isNew?: boolean;
}

export interface TemplateWidget {
  type: string;
  x: number;
  y: number;
  cols: number;
  rows: number;
  properties: any;
  data?: any;
  title: string;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardTemplateService {
  private templates: DashboardTemplate[] = [];

  constructor() {
    this.initializeTemplates();
  }

  /**
   * Initialize default dashboard templates
   */
  private initializeTemplates(): void {
    // Sales Dashboard Template
    this.templates.push({
      id: 'sales-dashboard',
      name: 'Sales Performance Dashboard',
      description: 'Comprehensive sales metrics with KPIs, charts, and regional breakdowns',
      category: 'sales',
      thumbnail: 'assets/templates/sales-dashboard.png',
      tags: ['sales', 'revenue', 'performance', 'kpi'],
      layout: { maxCols: 24, maxRows: 500, gridSize: 20 },
      theme: 'professional',
      dataSources: ['sales_db', 'crm_system'],
      isPopular: true,
      widgets: [
        {
          type: 'kpi',
          x: 0, y: 0, cols: 4, rows: 2,
          title: 'Total Revenue',
          properties: {
            showIcon: true,
            icon: 'fas fa-dollar-sign',
            iconColor: '#28a745',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '$',
            suffix: 'M',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 4, y: 0, cols: 4, rows: 2,
          title: 'Sales Growth',
          properties: {
            showIcon: true,
            icon: 'fas fa-chart-line',
            iconColor: '#007bff',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 8, y: 0, cols: 4, rows: 2,
          title: 'New Customers',
          properties: {
            showIcon: true,
            icon: 'fas fa-users',
            iconColor: '#ffc107',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '',
            decimalPlaces: 0
          }
        },
        {
          type: 'kpi',
          x: 12, y: 0, cols: 4, rows: 2,
          title: 'Conversion Rate',
          properties: {
            showIcon: true,
            icon: 'fas fa-percentage',
            iconColor: '#dc3545',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'bar',
          x: 0, y: 2, cols: 12, rows: 4,
          title: 'Monthly Sales Trend',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Month',
            yAxisLabel: 'Revenue ($M)',
            barStyle: 'rounded',
            barWidth: 60,
            seriesColors: ['#007bff']
          }
        },
        {
          type: 'pie',
          x: 12, y: 2, cols: 12, rows: 4,
          title: 'Sales by Region',
          properties: {
            showLegend: true,
            seriesColors: ['#007bff', '#28a745', '#ffc107', '#dc3545', '#6f42c1']
          }
        },
        {
          type: 'table',
          x: 0, y: 6, cols: 16, rows: 4,
          title: 'Top Performing Sales Reps',
          properties: {
            showHeaders: true,
            enablePagination: true,
            rowsPerPage: 10,
            enableSorting: true
          }
        },
        {
          type: 'filter',
          x: 16, y: 6, cols: 8, rows: 4,
          title: 'Sales Filters',
          properties: {
            filterType: 'dropdown',
            placeholder: 'Select filters...',
            multiple: true,
            showCounts: true
          }
        }
      ]
    });

    // Analytics Dashboard Template
    this.templates.push({
      id: 'analytics-dashboard',
      name: 'Business Analytics Dashboard',
      description: 'Data-driven insights with advanced charts and real-time metrics',
      category: 'analytics',
      thumbnail: 'assets/templates/analytics-dashboard.png',
      tags: ['analytics', 'insights', 'data', 'metrics'],
      layout: { maxCols: 24, maxRows: 500, gridSize: 20 },
      theme: 'dark',
      dataSources: ['analytics_db', 'web_analytics'],
      isNew: true,
      widgets: [
        {
          type: 'kpi',
          x: 0, y: 0, cols: 6, rows: 2,
          title: 'Total Sessions',
          properties: {
            showIcon: true,
            icon: 'fas fa-eye',
            iconColor: '#17a2b8',
            backgroundColor: '#343a40',
            textColor: '#ffffff',
            value: 0,
            prefix: '',
            suffix: 'K',
            decimalPlaces: 0
          }
        },
        {
          type: 'kpi',
          x: 6, y: 0, cols: 6, rows: 2,
          title: 'Bounce Rate',
          properties: {
            showIcon: true,
            icon: 'fas fa-undo',
            iconColor: '#ffc107',
            backgroundColor: '#343a40',
            textColor: '#ffffff',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 12, y: 0, cols: 6, rows: 2,
          title: 'Avg. Session Duration',
          properties: {
            showIcon: true,
            icon: 'fas fa-clock',
            iconColor: '#28a745',
            backgroundColor: '#343a40',
            textColor: '#ffffff',
            value: 0,
            prefix: '',
            suffix: 'min',
            decimalPlaces: 0
          }
        },
        {
          type: 'kpi',
          x: 18, y: 0, cols: 6, rows: 2,
          title: 'Conversion Rate',
          properties: {
            showIcon: true,
            icon: 'fas fa-target',
            iconColor: '#dc3545',
            backgroundColor: '#343a40',
            textColor: '#ffffff',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 2
          }
        },
        {
          type: 'line',
          x: 0, y: 2, cols: 16, rows: 4,
          title: 'Traffic Trends',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Time',
            yAxisLabel: 'Sessions',
            lineStyle: 'smooth',
            lineWidth: 3,
            smoothLines: true,
            showPoints: true,
            seriesColors: ['#17a2b8', '#28a745', '#ffc107']
          }
        },
        {
          type: 'heatmap',
          x: 16, y: 2, cols: 8, rows: 4,
          title: 'Hourly Activity Heatmap',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Hour',
            yAxisLabel: 'Day',
            colorScheme: 'viridis',
            showValues: true
          }
        },
        {
          type: 'scatter',
          x: 0, y: 6, cols: 12, rows: 4,
          title: 'User Behavior Analysis',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Page Views',
            yAxisLabel: 'Time on Site',
            pointSize: 8,
            showPoints: true,
            showTrendLine: true
          }
        },
        {
          type: 'gauge',
          x: 12, y: 6, cols: 6, rows: 4,
          title: 'Performance Score',
          properties: {
            min: 0,
            max: 100,
            threshold: { warning: 70, critical: 90 },
            colors: { normal: '#28a745', warning: '#ffc107', critical: '#dc3545' }
          }
        },
        {
          type: 'filter',
          x: 18, y: 6, cols: 6, rows: 4,
          title: 'Analytics Filters',
          properties: {
            filterType: 'dropdown',
            placeholder: 'Select filters...',
            multiple: true,
            showCounts: true
          }
        }
      ]
    });

    // Operations Dashboard Template
    this.templates.push({
      id: 'operations-dashboard',
      name: 'Operations Management Dashboard',
      description: 'Monitor operational efficiency, resource utilization, and process metrics',
      category: 'operations',
      thumbnail: 'assets/templates/operations-dashboard.png',
      tags: ['operations', 'efficiency', 'resources', 'processes'],
      layout: { maxCols: 24, maxRows: 500, gridSize: 20 },
      theme: 'default',
      dataSources: ['operations_db', 'erp_system'],
      widgets: [
        {
          type: 'kpi',
          x: 0, y: 0, cols: 4, rows: 2,
          title: 'Production Efficiency',
          properties: {
            showIcon: true,
            icon: 'fas fa-industry',
            iconColor: '#28a745',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 4, y: 0, cols: 4, rows: 2,
          title: 'Resource Utilization',
          properties: {
            showIcon: true,
            icon: 'fas fa-cogs',
            iconColor: '#007bff',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 8, y: 0, cols: 4, rows: 2,
          title: 'Downtime',
          properties: {
            showIcon: true,
            icon: 'fas fa-exclamation-triangle',
            iconColor: '#ffc107',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: 'hrs',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 12, y: 0, cols: 4, rows: 2,
          title: 'Quality Score',
          properties: {
            showIcon: true,
            icon: 'fas fa-award',
            iconColor: '#6f42c1',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'area',
          x: 0, y: 2, cols: 16, rows: 4,
          title: 'Production Trends',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Time',
            yAxisLabel: 'Output',
            lineStyle: 'smooth',
            lineWidth: 3,
            smoothLines: true,
            showPoints: false,
            seriesColors: ['#28a745', '#007bff']
          }
        },
        {
          type: 'progress',
          x: 16, y: 2, cols: 8, rows: 4,
          title: 'Task Completion',
          properties: {
            showValue: true,
            showPercentage: true,
            showLabel: true,
            progressStyle: 'default',
            colorScheme: 'auto'
          }
        },
        {
          type: 'table',
          x: 0, y: 6, cols: 16, rows: 4,
          title: 'Equipment Status',
          properties: {
            showHeaders: true,
            enablePagination: true,
            rowsPerPage: 8,
            enableSorting: true
          }
        },
        {
          type: 'filter',
          x: 16, y: 6, cols: 8, rows: 4,
          title: 'Operations Filters',
          properties: {
            filterType: 'dropdown',
            placeholder: 'Select filters...',
            multiple: true,
            showCounts: true
          }
        }
      ]
    });

    // Finance Dashboard Template
    this.templates.push({
      id: 'finance-dashboard',
      name: 'Financial Performance Dashboard',
      description: 'Track financial metrics, cash flow, and budget performance',
      category: 'finance',
      thumbnail: 'assets/templates/finance-dashboard.png',
      tags: ['finance', 'budget', 'cash-flow', 'revenue'],
      layout: { maxCols: 24, maxRows: 500, gridSize: 20 },
      theme: 'professional',
      dataSources: ['finance_db', 'accounting_system'],
      widgets: [
        {
          type: 'kpi',
          x: 0, y: 0, cols: 6, rows: 2,
          title: 'Total Revenue',
          properties: {
            showIcon: true,
            icon: 'fas fa-dollar-sign',
            iconColor: '#28a745',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '$',
            suffix: 'M',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 6, y: 0, cols: 6, rows: 2,
          title: 'Net Profit',
          properties: {
            showIcon: true,
            icon: 'fas fa-chart-line',
            iconColor: '#007bff',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '$',
            suffix: 'M',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 12, y: 0, cols: 6, rows: 2,
          title: 'Cash Flow',
          properties: {
            showIcon: true,
            icon: 'fas fa-money-bill-wave',
            iconColor: '#28a745',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '$',
            suffix: 'K',
            decimalPlaces: 0
          }
        },
        {
          type: 'kpi',
          x: 18, y: 0, cols: 6, rows: 2,
          title: 'Budget Variance',
          properties: {
            showIcon: true,
            icon: 'fas fa-balance-scale',
            iconColor: '#ffc107',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'line',
          x: 0, y: 2, cols: 12, rows: 4,
          title: 'Revenue vs Expenses',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Month',
            yAxisLabel: 'Amount ($K)',
            lineStyle: 'smooth',
            lineWidth: 3,
            smoothLines: true,
            showPoints: true,
            seriesColors: ['#28a745', '#dc3545']
          }
        },
        {
          type: 'donut',
          x: 12, y: 2, cols: 12, rows: 4,
          title: 'Expense Breakdown',
          properties: {
            showLegend: true,
            innerRadius: 60,
            seriesColors: ['#007bff', '#28a745', '#ffc107', '#dc3545', '#6f42c1']
          }
        },
        {
          type: 'bar',
          x: 0, y: 6, cols: 16, rows: 4,
          title: 'Monthly Budget Performance',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Month',
            yAxisLabel: 'Budget ($K)',
            barStyle: 'rounded',
            barWidth: 60,
            seriesColors: ['#007bff', '#28a745']
          }
        },
        {
          type: 'filter',
          x: 16, y: 6, cols: 8, rows: 4,
          title: 'Finance Filters',
          properties: {
            filterType: 'dropdown',
            placeholder: 'Select filters...',
            multiple: true,
            showCounts: true
          }
        }
      ]
    });

    // Marketing Dashboard Template
    this.templates.push({
      id: 'marketing-dashboard',
      name: 'Marketing Campaign Dashboard',
      description: 'Monitor campaign performance, ROI, and marketing metrics',
      category: 'marketing',
      thumbnail: 'assets/templates/marketing-dashboard.png',
      tags: ['marketing', 'campaigns', 'roi', 'leads'],
      layout: { maxCols: 24, maxRows: 500, gridSize: 20 },
      theme: 'colorful',
      dataSources: ['marketing_db', 'crm_system'],
      widgets: [
        {
          type: 'kpi',
          x: 0, y: 0, cols: 4, rows: 2,
          title: 'Campaign ROI',
          properties: {
            showIcon: true,
            icon: 'fas fa-chart-pie',
            iconColor: '#28a745',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 4, y: 0, cols: 4, rows: 2,
          title: 'Lead Generation',
          properties: {
            showIcon: true,
            icon: 'fas fa-user-plus',
            iconColor: '#007bff',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '',
            decimalPlaces: 0
          }
        },
        {
          type: 'kpi',
          x: 8, y: 0, cols: 4, rows: 2,
          title: 'Conversion Rate',
          properties: {
            showIcon: true,
            icon: 'fas fa-percentage',
            iconColor: '#ffc107',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 2
          }
        },
        {
          type: 'kpi',
          x: 12, y: 0, cols: 4, rows: 2,
          title: 'Cost per Lead',
          properties: {
            showIcon: true,
            icon: 'fas fa-dollar-sign',
            iconColor: '#dc3545',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '$',
            suffix: '',
            decimalPlaces: 2
          }
        },
        {
          type: 'line',
          x: 0, y: 2, cols: 16, rows: 4,
          title: 'Campaign Performance',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Date',
            yAxisLabel: 'Performance',
            lineStyle: 'smooth',
            lineWidth: 3,
            smoothLines: true,
            showPoints: true,
            seriesColors: ['#007bff', '#28a745', '#ffc107']
          }
        },
        {
          type: 'scatter',
          x: 16, y: 2, cols: 8, rows: 4,
          title: 'Lead Quality vs Cost',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Cost per Lead',
            yAxisLabel: 'Lead Quality Score',
            pointSize: 8,
            showPoints: true,
            showTrendLine: true
          }
        },
        {
          type: 'table',
          x: 0, y: 6, cols: 16, rows: 4,
          title: 'Campaign Details',
          properties: {
            showHeaders: true,
            enablePagination: true,
            rowsPerPage: 8,
            enableSorting: true
          }
        },
        {
          type: 'filter',
          x: 16, y: 6, cols: 8, rows: 4,
          title: 'Marketing Filters',
          properties: {
            filterType: 'dropdown',
            placeholder: 'Select filters...',
            multiple: true,
            showCounts: true
          }
        }
      ]
    });

    // HR Dashboard Template
    this.templates.push({
      id: 'hr-dashboard',
      name: 'Human Resources Dashboard',
      description: 'Track employee metrics, performance, and HR analytics',
      category: 'hr',
      thumbnail: 'assets/templates/hr-dashboard.png',
      tags: ['hr', 'employees', 'performance', 'recruitment'],
      layout: { maxCols: 24, maxRows: 500, gridSize: 20 },
      theme: 'default',
      dataSources: ['hr_db', 'payroll_system'],
      widgets: [
        {
          type: 'kpi',
          x: 0, y: 0, cols: 4, rows: 2,
          title: 'Total Employees',
          properties: {
            showIcon: true,
            icon: 'fas fa-users',
            iconColor: '#007bff',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '',
            decimalPlaces: 0
          }
        },
        {
          type: 'kpi',
          x: 4, y: 0, cols: 4, rows: 2,
          title: 'Turnover Rate',
          properties: {
            showIcon: true,
            icon: 'fas fa-exchange-alt',
            iconColor: '#ffc107',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '%',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 8, y: 0, cols: 4, rows: 2,
          title: 'Avg. Performance',
          properties: {
            showIcon: true,
            icon: 'fas fa-star',
            iconColor: '#28a745',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '/5',
            decimalPlaces: 1
          }
        },
        {
          type: 'kpi',
          x: 12, y: 0, cols: 4, rows: 2,
          title: 'Open Positions',
          properties: {
            showIcon: true,
            icon: 'fas fa-briefcase',
            iconColor: '#6f42c1',
            backgroundColor: '#ffffff',
            textColor: '#333333',
            value: 0,
            prefix: '',
            suffix: '',
            decimalPlaces: 0
          }
        },
        {
          type: 'bar',
          x: 0, y: 2, cols: 12, rows: 4,
          title: 'Department Headcount',
          properties: {
            showAxisLabels: true,
            xAxisLabel: 'Department',
            yAxisLabel: 'Employees',
            barStyle: 'rounded',
            barWidth: 60,
            seriesColors: ['#007bff', '#28a745', '#ffc107', '#dc3545']
          }
        },
        {
          type: 'pie',
          x: 12, y: 2, cols: 12, rows: 4,
          title: 'Employee Distribution',
          properties: {
            showLegend: true,
            seriesColors: ['#007bff', '#28a745', '#ffc107', '#dc3545', '#6f42c1']
          }
        },
        {
          type: 'table',
          x: 0, y: 6, cols: 16, rows: 4,
          title: 'Employee Performance',
          properties: {
            showHeaders: true,
            enablePagination: true,
            rowsPerPage: 10,
            enableSorting: true
          }
        },
        {
          type: 'filter',
          x: 16, y: 6, cols: 8, rows: 4,
          title: 'HR Filters',
          properties: {
            filterType: 'dropdown',
            placeholder: 'Select filters...',
            multiple: true,
            showCounts: true
          }
        }
      ]
    });
  }

  /**
   * Get all available templates
   */
  getAllTemplates(): DashboardTemplate[] {
    return [...this.templates];
  }

  /**
   * Get templates by category
   */
  getTemplatesByCategory(category: string): DashboardTemplate[] {
    return this.templates.filter(template => template.category === category);
  }

  /**
   * Get popular templates
   */
  getPopularTemplates(): DashboardTemplate[] {
    return this.templates.filter(template => template.isPopular);
  }

  /**
   * Get new templates
   */
  getNewTemplates(): DashboardTemplate[] {
    return this.templates.filter(template => template.isNew);
  }

  /**
   * Get template by ID
   */
  getTemplateById(id: string): DashboardTemplate | undefined {
    return this.templates.find(template => template.id === id);
  }

  /**
   * Search templates by tags or name
   */
  searchTemplates(query: string): DashboardTemplate[] {
    const searchTerm = query.toLowerCase();
    return this.templates.filter(template => 
      template.name.toLowerCase().includes(searchTerm) ||
      template.description.toLowerCase().includes(searchTerm) ||
      template.tags.some(tag => tag.toLowerCase().includes(searchTerm))
    );
  }

  /**
   * Get template categories
   */
  getTemplateCategories(): string[] {
    const categories = new Set(this.templates.map(template => template.category));
    return Array.from(categories);
  }

  /**
   * Apply template to dashboard
   */
  applyTemplate(templateId: string, dashboardState: any): boolean {
    console.log('Applying template:', templateId);
    
    const template = this.getTemplateById(templateId);
    if (!template) {
      console.error('Template not found:', templateId);
      return false;
    }

    console.log('Found template:', template);
    console.log('Dashboard state:', dashboardState);

    try {
      // Clear existing dashboard
      console.log('Clearing existing dashboard...');
      dashboardState.clearItems();

      // Apply template widgets
      console.log('Applying widgets:', template.widgets.length);
      template.widgets.forEach((widget, index) => {
        console.log(`Creating widget ${index + 1}:`, widget);
        
        const newWidget = {
          id: this.generateWidgetId(),
          type: widget.type,
          x: widget.x,
          y: widget.y,
          cols: widget.cols,
          rows: widget.rows,
          properties: { ...widget.properties },
          data: widget.data || [],
          label: widget.title, // Use label instead of title for DashboardStateService
          title: widget.title
        };

        console.log('New widget object:', newWidget);
        dashboardState.addItem(newWidget);
      });

      // Note: Gridster config and theme updates would need to be handled by the shell component
      // since the DashboardStateService doesn't manage these directly
      console.log('Template applied successfully. Gridster config and theme updates may need manual configuration.');

      return true;
    } catch (error) {
      console.error('Error applying template:', error);
      return false;
    }
  }

  /**
   * Create custom template from current dashboard
   */
  createCustomTemplate(
    name: string,
    description: string,
    category: string,
    widgets: any[],
    layout: any,
    theme: string
  ): string {
    const templateId = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const customTemplate: DashboardTemplate = {
      id: templateId,
      name,
      description,
      category: category as any,
      thumbnail: 'assets/templates/custom-template.png',
      tags: ['custom', category],
      layout,
      theme,
      dataSources: [],
      widgets: widgets.map(widget => ({
        type: widget.type,
        x: widget.x,
        y: widget.y,
        cols: widget.cols,
        rows: widget.rows,
        properties: { ...widget.properties },
        data: widget.data || [],
        title: widget.title || widget.label || 'Widget'
      }))
    };

    this.templates.push(customTemplate);
    return templateId;
  }

  /**
   * Delete custom or imported template
   * 
   * Allows deletion of templates created by the user (custom_) or imported
   * from external files (imported_). Built-in templates are protected.
   * 
   * @param templateId - The ID of the template to delete
   * @returns True if template was deleted successfully, false otherwise
   */
  deleteCustomTemplate(templateId: string): boolean {
    const index = this.templates.findIndex(template => template.id === templateId);
    if (index !== -1 && (templateId.startsWith('custom_') || templateId.startsWith('imported_'))) {
      this.templates.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Export template configuration
   */
  exportTemplate(templateId: string): string {
    const template = this.getTemplateById(templateId);
    if (!template) {
      return '';
    }
    return JSON.stringify(template, null, 2);
  }

  /**
   * Import template configuration
   */
  importTemplate(config: string): boolean {
    try {
      const template = JSON.parse(config);
      if (this.validateTemplate(template)) {
        // Ensure unique ID
        template.id = `imported_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.templates.push(template);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to import template:', error);
      return false;
    }
  }

  /**
   * Validate template structure
   */
  private validateTemplate(template: any): boolean {
    return template &&
           template.id &&
           template.name &&
           template.category &&
           template.widgets &&
           Array.isArray(template.widgets) &&
           template.layout;
  }

  /**
   * Generate unique widget ID
   */
  private generateWidgetId(): string {
    return `widget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get template count
   */
  getTemplateCount(): number {
    return this.templates.length;
  }

  /**
   * Get template count by category
   */
  getTemplateCountByCategory(category: string): number {
    return this.templates.filter(template => template.category === category).length;
  }
}
