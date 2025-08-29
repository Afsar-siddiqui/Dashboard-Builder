import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';

export interface LinkWidgetConfig {
  title: string;
  url: string;
  description?: string;
  icon: string;
  iconColor: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  borderRadius: number;
  openInNewTab: boolean;
  showIcon: boolean;
  showDescription: boolean;
  linkType: 'external' | 'internal' | 'same-app' | 'other-app';
  targetApp?: string;
  appContext: 'current' | 'external' | 'library';
  routePath?: string;
  queryParams?: string;
  fragment?: string;
  customCSS?: string;
}

@Component({
  selector: 'app-link-widget',
  templateUrl: './link-widget.component.html',
  styleUrls: ['./link-widget.component.css']
})
export class LinkWidgetComponent implements OnInit, OnChanges {
  @Input() title: string = 'Link Widget';
  @Input() widget?: any;

  // Default configuration
  config: LinkWidgetConfig = {
    title: 'Click to Navigate',
    url: 'https://example.com',
    description: 'Navigate to external application or website',
    icon: 'fas fa-external-link-alt',
    iconColor: '#007bff',
    backgroundColor: '#ffffff',
    textColor: '#333333',
    borderColor: '#e9ecef',
    borderRadius: 8,
    openInNewTab: true,
    showIcon: true,
    showDescription: true,
    linkType: 'external',
    targetApp: '',
    appContext: 'current',
    routePath: '',
    queryParams: '',
    fragment: '',
    customCSS: ''
  };

  constructor() {}

  ngOnInit() {
    this.updateProperties();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widget']) {
      this.updateProperties();
    }
  }

  updateProperties() {
    if (this.widget) {
      // Update title if provided
      if (this.widget.title) {
        this.title = this.widget.title;
      }

      // Update configuration from widget properties
      this.config = {
        ...this.config,
        ...this.widget
      };
    }
  }

  onLinkClick(event: Event) {
    event.preventDefault();
    
    switch (this.config.appContext) {
      case 'current':
        this.handleCurrentAppNavigation();
        break;
      case 'external':
        this.handleExternalAppNavigation();
        break;
      case 'library':
        this.handleLibraryNavigation();
        break;
      default:
        this.handleDefaultNavigation();
    }
  }

  private handleCurrentAppNavigation() {
    // Navigation within the same application
    if (this.config.linkType === 'same-app' && this.config.routePath) {
      // Use Angular Router for internal navigation
      const url = this.buildInternalUrl();
      if (this.config.openInNewTab) {
        window.open(url, '_blank');
      } else {
        // For internal navigation, we can emit an event or use Router
        window.location.href = url;
      }
    } else {
      this.handleDefaultNavigation();
    }
  }

  private handleExternalAppNavigation() {
    // Navigation to completely different application
    if (this.config.url) {
      if (this.config.openInNewTab) {
        window.open(this.config.url, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = this.config.url;
      }
    }
  }

  private handleLibraryNavigation() {
    // When dashboard is used as library in another app
    // Emit event to parent application to handle navigation
    const navigationEvent = new CustomEvent('dashboardNavigate', {
      detail: {
        linkType: this.config.linkType,
        url: this.config.url,
        routePath: this.config.routePath,
        targetApp: this.config.targetApp,
        queryParams: this.config.queryParams,
        fragment: this.config.fragment,
        openInNewTab: this.config.openInNewTab
      },
      bubbles: true
    });
    
    // Dispatch event to parent application
    window.dispatchEvent(navigationEvent);
    
    // Fallback to default behavior if parent doesn't handle it
    setTimeout(() => {
      this.handleDefaultNavigation();
    }, 100);
  }

  private handleDefaultNavigation() {
    if (this.config.url) {
      if (this.config.openInNewTab) {
        window.open(this.config.url, '_blank');
      } else {
        window.location.href = this.config.url;
      }
    }
  }

  private buildInternalUrl(): string {
    let url = this.config.routePath || '/';
    
    // Add query parameters if provided
    if (this.config.queryParams) {
      const params = this.config.queryParams.startsWith('?') ? 
        this.config.queryParams : `?${this.config.queryParams}`;
      url += params;
    }
    
    // Add fragment if provided
    if (this.config.fragment) {
      const fragment = this.config.fragment.startsWith('#') ? 
        this.config.fragment : `#${this.config.fragment}`;
      url += fragment;
    }
    
    return url;
  }

  getWidgetStyle(): any {
    return {
      backgroundColor: this.config.backgroundColor,
      color: this.config.textColor,
      borderColor: this.config.borderColor,
      borderRadius: `${this.config.borderRadius}px`,
      border: `2px solid ${this.config.borderColor}`,
      cursor: 'pointer',
      transition: 'all 0.3s ease'
    };
  }

  getIconStyle(): any {
    return {
      color: this.config.iconColor,
      fontSize: this.config.showIcon ? '1.5rem' : '0'
    };
  }

  getDescriptionStyle(): any {
    return {
      color: this.config.textColor,
      opacity: 0.8,
      fontSize: '0.875rem'
    };
  }

  getLinkTypeIcon(): string {
    switch (this.config.linkType) {
      case 'external':
        return 'fas fa-external-link-alt';
      case 'internal':
        return 'fas fa-link';
      case 'same-app':
        return 'fas fa-home';
      case 'other-app':
        return 'fas fa-rocket';
      default:
        return 'fas fa-link';
    }
  }

  getLinkTypeLabel(): string {
    switch (this.config.linkType) {
      case 'external':
        return 'External Website';
      case 'internal':
        return 'Internal Page';
      case 'same-app':
        return 'Same Application';
      case 'other-app':
        return 'Other Application';
      default:
        return 'Link';
    }
  }

  getAppContextLabel(): string {
    switch (this.config.appContext) {
      case 'current':
        return 'Current App';
      case 'external':
        return 'External App';
      case 'library':
        return 'Library Mode';
      default:
        return 'Default';
    }
  }

  getAppContextIcon(): string {
    switch (this.config.appContext) {
      case 'current':
        return 'fas fa-home';
      case 'external':
        return 'fas fa-external-link-alt';
      case 'library':
        return 'fas fa-cube';
      default:
        return 'fas fa-link';
    }
  }
} 