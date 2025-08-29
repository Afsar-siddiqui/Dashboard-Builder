import { Injectable, Renderer2, RendererFactory2 } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface ColorScheme {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  warning: string;
  error: string;
  info: string;
}

export interface Theme {
  name: string;
  isDark: boolean;
  colorScheme: ColorScheme;
  borderRadius: number;
  shadow: string;
  transition: string;
}

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private renderer: Renderer2;
  private availableThemes: Theme[] = [];
  private currentThemeSubject = new BehaviorSubject<Theme | null>(null);

  public currentTheme$: Observable<Theme | null> = this.currentThemeSubject.asObservable();

  constructor(rendererFactory: RendererFactory2) {
    this.renderer = rendererFactory.createRenderer(null, null);
    this.initializeThemes();
    this.currentThemeSubject.next(this.getDefaultTheme());
    this.loadSavedTheme();
  }

  private initializeThemes(): void {
    // Light Theme
    this.availableThemes.push({
      name: 'Light',
      isDark: false,
      colorScheme: {
        primary: '#007bff',
        secondary: '#6c757d',
        accent: '#17a2b8',
        background: '#ffffff',
        surface: '#f8f9fa',
        text: '#212529',
        textSecondary: '#6c757d',
        border: '#dee2e6',
        success: '#28a745',
        warning: '#ffc107',
        error: '#dc3545',
        info: '#17a2b8'
      },
      borderRadius: 8,
      shadow: '0 2px 4px rgba(0,0,0,0.1)',
      transition: 'all 0.3s ease'
    });

    // Dark Theme
    this.availableThemes.push({
      name: 'Dark',
      isDark: true,
      colorScheme: {
        primary: '#0d6efd',
        secondary: '#6c757d',
        accent: '#0dcaf0',
        background: '#212529',
        surface: '#343a40',
        text: '#f8f9fa',
        textSecondary: '#adb5bd',
        border: '#495057',
        success: '#198754',
        warning: '#ffc107',
        error: '#dc3545',
        info: '#0dcaf0'
      },
      borderRadius: 8,
      shadow: '0 2px 4px rgba(255,255,255,0.1)',
      transition: 'all 0.3s ease'
    });

    // Blue Theme
    this.availableThemes.push({
      name: 'Blue',
      isDark: false,
      colorScheme: {
        primary: '#0d6efd',
        secondary: '#6f42c1',
        accent: '#0dcaf0',
        background: '#f8f9ff',
        surface: '#ffffff',
        text: '#1a1a2e',
        textSecondary: '#16213e',
        border: '#e3f2fd',
        success: '#198754',
        warning: '#fd7e14',
        error: '#dc3545',
        info: '#0dcaf0'
      },
      borderRadius: 12,
      shadow: '0 4px 6px rgba(13, 110, 253, 0.1)',
      transition: 'all 0.3s ease'
    });

    // Green Theme
    this.availableThemes.push({
      name: 'Green',
      isDark: false,
      colorScheme: {
        primary: '#198754',
        secondary: '#6f42c1',
        accent: '#20c997',
        background: '#f8fff9',
        surface: '#ffffff',
        text: '#1a2e1a',
        textSecondary: '#162e16',
        border: '#e3f9e3',
        success: '#198754',
        warning: '#fd7e14',
        error: '#dc3545',
        info: '#0dcaf0'
      },
      borderRadius: 10,
      shadow: '0 4px 6px rgba(25, 135, 84, 0.1)',
      transition: 'all 0.3s ease'
    });
  }

  private getDefaultTheme(): Theme {
    return this.availableThemes[0]; // Light theme as default
  }

  getAvailableThemes(): Theme[] {
    return [...this.availableThemes];
  }

  getCurrentTheme(): Theme {
    const currentTheme = this.currentThemeSubject.value;
    if (!currentTheme) {
      const defaultTheme = this.getDefaultTheme();
      this.currentThemeSubject.next(defaultTheme);
      return defaultTheme;
    }
    return currentTheme;
  }

  setTheme(themeName: string): void {
    const theme = this.availableThemes.find(t => t.name === themeName);
    if (theme) {
      this.currentThemeSubject.next(theme);
      this.applyTheme(theme);
      this.saveTheme(theme);
    }
  }

  private applyTheme(theme: Theme): void {
    const root = document.documentElement;
    const colorScheme = theme.colorScheme;

    // Apply CSS variables
    this.setCSSVariable(root, '--primary-color', colorScheme.primary);
    this.setCSSVariable(root, '--secondary-color', colorScheme.secondary);
    this.setCSSVariable(root, '--accent-color', colorScheme.accent);
    this.setCSSVariable(root, '--background-color', colorScheme.background);
    this.setCSSVariable(root, '--surface-color', colorScheme.surface);
    this.setCSSVariable(root, '--text-color', colorScheme.text);
    this.setCSSVariable(root, '--text-secondary-color', colorScheme.textSecondary);
    this.setCSSVariable(root, '--border-color', colorScheme.border);
    this.setCSSVariable(root, '--success-color', colorScheme.success);
    this.setCSSVariable(root, '--warning-color', colorScheme.warning);
    this.setCSSVariable(root, '--error-color', colorScheme.error);
    this.setCSSVariable(root, '--info-color', colorScheme.info);

    // Apply theme properties
    this.setCSSVariable(root, '--border-radius', `${theme.borderRadius}px`);
    this.setCSSVariable(root, '--shadow', theme.shadow);
    this.setCSSVariable(root, '--transition', theme.transition);

    // Apply dark mode class
    if (theme.isDark) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }

    // Update chart themes
    this.updateChartThemes(theme);
  }

  private setCSSVariable(element: HTMLElement, name: string, value: string): void {
    element.style.setProperty(name, value);
  }

  private updateChartThemes(theme: Theme): void {
    // This will be used to update ECharts themes
    const chartTheme = {
      backgroundColor: theme.colorScheme.background,
      textStyle: {
        color: theme.colorScheme.text
      },
      title: {
        textStyle: {
          color: theme.colorScheme.text
        }
      },
      legend: {
        textStyle: {
          color: theme.colorScheme.textSecondary
        }
      },
      xAxis: {
        axisLine: {
          lineStyle: {
            color: theme.colorScheme.border
          }
        },
        axisLabel: {
          color: theme.colorScheme.textSecondary
        }
      },
      yAxis: {
        axisLine: {
          lineStyle: {
            color: theme.colorScheme.border
          }
        },
        axisLabel: {
          color: theme.colorScheme.textSecondary
        }
      }
    };

    // Store chart theme for widgets to use
    (window as any).dashboardChartTheme = chartTheme;
  }

  private saveTheme(theme: Theme): void {
    try {
      localStorage.setItem('dashboardTheme', JSON.stringify(theme));
    } catch (error) {
      console.error('Failed to save theme:', error);
    }
  }

  private loadSavedTheme(): void {
    try {
      const savedTheme = localStorage.getItem('dashboardTheme');
      if (savedTheme) {
        const theme = JSON.parse(savedTheme);
        const availableTheme = this.availableThemes.find(t => t.name === theme.name);
        if (availableTheme) {
          this.setTheme(availableTheme.name);
        }
      }
    } catch (error) {
      console.error('Failed to load saved theme:', error);
    }
  }

  createCustomTheme(
    name: string,
    colorScheme: Partial<ColorScheme>,
    isDark: boolean = false
  ): Theme {
    const baseTheme = isDark ? this.availableThemes[1] : this.availableThemes[0];
    
    const customTheme: Theme = {
      name: name,
      isDark: isDark,
      colorScheme: {
        ...baseTheme.colorScheme,
        ...colorScheme
      },
      borderRadius: baseTheme.borderRadius,
      shadow: baseTheme.shadow,
      transition: baseTheme.transition
    };

    this.availableThemes.push(customTheme);
    return customTheme;
  }

  getColorPalette(): string[] {
    const currentTheme = this.getCurrentTheme();
    return [
      currentTheme.colorScheme.primary,
      currentTheme.colorScheme.secondary,
      currentTheme.colorScheme.accent,
      currentTheme.colorScheme.success,
      currentTheme.colorScheme.warning,
      currentTheme.colorScheme.error,
      currentTheme.colorScheme.info
    ];
  }

  getContrastColor(backgroundColor: string): string {
    // Simple contrast calculation
    const hex = backgroundColor.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 128 ? '#000000' : '#ffffff';
  }

  exportTheme(themeName: string): string {
    const theme = this.availableThemes.find(t => t.name === themeName);
    if (theme) {
      return JSON.stringify(theme, null, 2);
    }
    return '';
  }

  importTheme(themeJson: string): boolean {
    try {
      const theme = JSON.parse(themeJson);
      if (this.validateTheme(theme)) {
        this.availableThemes.push(theme);
        return true;
      }
    } catch (error) {
      console.error('Failed to import theme:', error);
    }
    return false;
  }

  private validateTheme(theme: any): boolean {
    const requiredProperties = ['name', 'isDark', 'colorScheme'];
    const requiredColorProperties = [
      'primary', 'secondary', 'accent', 'background', 'surface',
      'text', 'textSecondary', 'border', 'success', 'warning', 'error', 'info'
    ];

    // Check required properties
    for (const prop of requiredProperties) {
      if (!(prop in theme)) return false;
    }

    // Check required color properties
    for (const colorProp of requiredColorProperties) {
      if (!(colorProp in theme.colorScheme)) return false;
    }

    return true;
  }

  resetToDefault(): void {
    const defaultTheme = this.getDefaultTheme();
    this.setTheme(defaultTheme.name);
  }

  getThemePreview(themeName: string): HTMLElement {
    const theme = this.availableThemes.find(t => t.name === themeName);
    if (!theme) return document.createElement('div');

    const preview = document.createElement('div');
    preview.className = 'theme-preview';
    preview.style.cssText = `
      width: 200px;
      height: 150px;
      border: 2px solid ${theme.colorScheme.border};
      border-radius: ${theme.borderRadius}px;
      background: ${theme.colorScheme.background};
      padding: 16px;
      box-shadow: ${theme.shadow};
      transition: ${theme.transition};
    `;

    // Add sample content
    preview.innerHTML = `
      <div style="color: ${theme.colorScheme.primary}; font-weight: bold; margin-bottom: 8px;">
        Sample Title
      </div>
      <div style="color: ${theme.colorScheme.text}; font-size: 14px; margin-bottom: 8px;">
        Sample text content
      </div>
      <div style="display: flex; gap: 8px;">
        <div style="width: 20px; height: 20px; background: ${theme.colorScheme.success}; border-radius: 4px;"></div>
        <div style="width: 20px; height: 20px; background: ${theme.colorScheme.warning}; border-radius: 4px;"></div>
        <div style="width: 20px; height: 20px; background: ${theme.colorScheme.error}; border-radius: 4px;"></div>
      </div>
    `;

    return preview;
  }
} 