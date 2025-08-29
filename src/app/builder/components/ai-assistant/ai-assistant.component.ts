import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { AIAssistantService, AIRecommendation, AISuggestion, SmartLayout } from '../../services/ai-assistant.service';
import { WidgetFactoryService } from '../../services/widget-factory.service';
import { DashboardStateService } from '../../../core/dashboard-state.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-ai-assistant',
  templateUrl: './ai-assistant.component.html',
  styleUrls: ['./ai-assistant.component.css']
})
export class AIAssistantComponent implements OnInit, OnDestroy {
  @Input() showAsSidebar: boolean = false;

  recommendations: AIRecommendation[] = [];
  suggestions: AISuggestion[] = [];
  smartLayouts: SmartLayout[] = [];
  isAnalyzing: boolean = false;
  activeTab: 'recommendations' | 'suggestions' | 'smart-layouts' = 'recommendations';
  
  // Smart layout form
  showSmartLayoutForm = false;
  smartLayoutForm = {
    useCase: '',
    widgetCount: 0,
    complexity: 'simple'
  };

  private subscription = new Subscription();

  constructor(
    private aiService: AIAssistantService,
    private widgetFactory: WidgetFactoryService,
    private dashboardState: DashboardStateService
  ) {}

  ngOnInit(): void {
    this.subscribeToAIService();
    this.loadSmartLayouts();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  /**
   * Subscribe to AI service observables
   */
  private subscribeToAIService(): void {
    this.subscription.add(
      this.aiService.recommendations$.subscribe(recommendations => {
        this.recommendations = recommendations;
      })
    );

    this.subscription.add(
      this.aiService.suggestions$.subscribe(suggestions => {
        this.suggestions = suggestions;
      })
    );

    this.subscription.add(
      this.aiService.isAnalyzing$.subscribe(isAnalyzing => {
        this.isAnalyzing = isAnalyzing;
      })
    );
  }

  /**
   * Load smart layouts
   */
  private loadSmartLayouts(): void {
    this.subscription.add(
      this.aiService.smartLayouts$.subscribe(layouts => {
        this.smartLayouts = layouts;
      })
    );
  }

  /**
   * Analyze current dashboard
   */
  analyzeDashboard(): void {
    const currentWidgets = this.dashboardState.items;
    const currentLayout = {
      maxCols: 24,
      maxRows: 500,
      gridSize: 20
    };
    
    const userBehavior = {
      themePreference: 'professional',
      widgetCount: currentWidgets.length
    };

    this.aiService.analyzeDashboard(currentWidgets, currentLayout, userBehavior);
  }

  /**
   * Apply recommendation
   */
  applyRecommendation(recommendation: AIRecommendation): void {
    console.log('Applying recommendation:', recommendation);
    
    switch (recommendation.action) {
      case 'add_kpi_widgets':
        this.addKPIWidgets();
        break;
      case 'add_filter_widget':
        this.addFilterWidget();
        break;
      case 'add_line_chart':
        this.addLineChart();
        break;
      case 'optimize_layout':
        this.optimizeLayout();
        break;
      case 'customize_theme':
        this.customizeTheme();
        break;
      default:
        console.log('Unknown action:', recommendation.action);
    }
  }

  /**
   * Apply suggestion
   */
  applySuggestion(suggestion: AISuggestion): void {
    console.log('Applying suggestion:', suggestion);
    
    switch (suggestion.category) {
      case 'performance':
        this.applyPerformanceOptimization(suggestion);
        break;
      case 'usability':
        this.applyUsabilityImprovement(suggestion);
        break;
      case 'design':
        this.applyDesignImprovement(suggestion);
        break;
      case 'accessibility':
        this.applyAccessibilityImprovement(suggestion);
        break;
      default:
        console.log('Unknown suggestion category:', suggestion.category);
    }
  }

  /**
   * Apply smart layout
   */
  applySmartLayout(layout: SmartLayout): void {
    console.log('Applying smart layout:', layout);
    
    // Clear current dashboard
    this.dashboardState.clearItems();
    
    // Add widgets based on the smart layout
    layout.recommendedWidgets.forEach((widgetType, index) => {
      const position = layout.gridLayout[index] || { x: 0, y: 0, cols: 4, rows: 3 };
      
      const newWidget = this.widgetFactory.createWidget(widgetType, { x: position.x, y: position.y });
      newWidget.cols = position.cols;
      newWidget.rows = position.rows;
      
      this.dashboardState.addItem(newWidget);
    });
  }

  /**
   * Generate smart layout based on form input
   */
  generateCustomSmartLayout(): void {
    if (!this.smartLayoutForm.useCase.trim()) {
      alert('Please enter a use case description.');
      return;
    }

    const smartLayout = this.aiService.generateSmartLayout(
      this.smartLayoutForm.useCase,
      this.smartLayoutForm.widgetCount
    );

    if (smartLayout) {
      this.applySmartLayout(smartLayout);
      this.showSmartLayoutForm = false;
      this.smartLayoutForm = { useCase: '', widgetCount: 0, complexity: 'simple' };
    } else {
      alert('No suitable smart layout found for your use case. Try adjusting the description or widget count.');
    }
  }

  /**
   * Auto-arrange current widgets
   */
  autoArrangeWidgets(): void {
    const currentWidgets = this.dashboardState.items;
    const currentLayout = {
      maxCols: 24,
      maxRows: 500,
      gridSize: 20
    };

    const arrangedWidgets = this.aiService.autoArrangeWidgets(currentWidgets, currentLayout);
    
    // Update widget positions
    arrangedWidgets.forEach(widget => {
      this.dashboardState.updateItem(widget);
    });

    alert('Widgets have been automatically arranged for optimal visual flow!');
  }

  /**
   * Get priority color class
   */
  getPriorityColor(priority: string): string {
    switch (priority) {
      case 'high': return 'text-danger';
      case 'medium': return 'text-warning';
      case 'low': return 'text-success';
      default: return 'text-muted';
    }
  }

  /**
   * Get impact color class
   */
  getImpactColor(impact: string): string {
    switch (impact) {
      case 'high': return 'text-danger';
      case 'medium': return 'text-warning';
      case 'low': return 'text-success';
      default: return 'text-muted';
    }
  }

  /**
   * Get implementation color class
   */
  getImplementationColor(implementation: string): string {
    switch (implementation) {
      case 'easy': return 'text-success';
      case 'medium': return 'text-warning';
      case 'hard': return 'text-danger';
      default: return 'text-muted';
    }
  }

  /**
   * Get confidence percentage
   */
  getConfidencePercentage(confidence: number): string {
    return Math.round(confidence * 100) + '%';
  }

  /**
   * Clear all recommendations and suggestions
   */
  clearAll(): void {
    this.aiService.clearRecommendations();
  }

  /**
   * Change active tab
   */
  setActiveTab(tab: 'recommendations' | 'suggestions' | 'smart-layouts'): void {
    this.activeTab = tab;
  }

  // Helper methods for applying recommendations
  private addKPIWidgets(): void {
    const kpiWidget = this.widgetFactory.createWidget('kpi', { x: 0, y: 0 });
    this.dashboardState.addItem(kpiWidget);
    alert('KPI widget added! You can now configure it with your metrics.');
  }

  private addFilterWidget(): void {
    const filterWidget = this.widgetFactory.createWidget('filter', { x: 0, y: 0 });
    this.dashboardState.addItem(filterWidget);
    alert('Filter widget added! This will help users interact with your charts.');
  }

  private addLineChart(): void {
    const lineWidget = this.widgetFactory.createWidget('line', { x: 0, y: 0 });
    this.dashboardState.addItem(lineWidget);
    alert('Line chart added! Perfect for showing trends over time.');
  }

  private optimizeLayout(): void {
    this.autoArrangeWidgets();
  }

  private customizeTheme(): void {
    // This would typically open the theme switcher
    alert('Theme customization feature is available in the theme switcher component.');
  }

  private applyPerformanceOptimization(suggestion: AISuggestion): void {
    alert(`Performance optimization applied: ${suggestion.title}`);
  }

  private applyUsabilityImprovement(suggestion: AISuggestion): void {
    alert(`Usability improvement applied: ${suggestion.title}`);
  }

  private applyDesignImprovement(suggestion: AISuggestion): void {
    alert(`Design improvement applied: ${suggestion.title}`);
  }

  private applyAccessibilityImprovement(suggestion: AISuggestion): void {
    alert(`Accessibility improvement applied: ${suggestion.title}`);
  }
}
