import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { ThemeService, Theme, ColorScheme } from '../../services/theme.service';

@Component({
  selector: 'app-theme-switcher',
  templateUrl: './theme-switcher.component.html',
  styleUrls: ['./theme-switcher.component.css']
})
export class ThemeSwitcherComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  availableThemes: Theme[] = [];
  currentTheme: Theme | null = null;
  showThemePanel = false;
  showColorPicker = false;
  selectedColorProperty: keyof ColorScheme | null = null;
  customColor = '#007bff';

  constructor(private themeService: ThemeService) {}

  ngOnInit(): void {
    this.loadThemes();
    this.subscribeToThemeChanges();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadThemes(): void {
    this.availableThemes = this.themeService.getAvailableThemes();
    this.currentTheme = this.themeService.getCurrentTheme();
  }

  private subscribeToThemeChanges(): void {
    this.themeService.currentTheme$
      .pipe(takeUntil(this.destroy$))
      .subscribe(theme => {
        this.currentTheme = theme;
      });
  }

  setTheme(themeName: string): void {
    this.themeService.setTheme(themeName);
    this.showThemePanel = false;
  }

  toggleThemePanel(): void {
    this.showThemePanel = !this.showThemePanel;
    this.showColorPicker = false;
  }

  toggleColorPicker(property: keyof ColorScheme): void {
    if (this.selectedColorProperty === property) {
      this.showColorPicker = !this.showColorPicker;
    } else {
      this.selectedColorProperty = property;
      this.showColorPicker = true;
    }
  }

  updateCustomColor(event:any): void {
    const color = event.target.value;
    this.customColor = color;
  }

  applyCustomColor(): void {
    if (this.selectedColorProperty && this.currentTheme) {
      const updatedColorScheme = {
        ...this.currentTheme.colorScheme,
        [this.selectedColorProperty]: this.customColor
      };

      const customTheme = this.themeService.createCustomTheme(
        `${this.currentTheme.name} Custom`,
        updatedColorScheme,
        this.currentTheme.isDark
      );

      this.themeService.setTheme(customTheme.name);
      this.showColorPicker = false;
      this.selectedColorProperty = null;
    }
  }

  resetToDefault(): void {
    this.themeService.resetToDefault();
  }

  exportCurrentTheme(): void {
    if (this.currentTheme) {
      const themeJson = this.themeService.exportTheme(this.currentTheme.name);
      this.downloadThemeFile(themeJson, `${this.currentTheme.name}.json`);
    }
  }

  private downloadThemeFile(content: string, filename: string): void {
    const blob = new Blob([content], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  importTheme(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        try {
          const themeJson = e.target.result;
          const success = this.themeService.importTheme(themeJson);
          if (success) {
            this.loadThemes();
          }
        } catch (error) {
          console.error('Failed to import theme:', error);
        }
      };
      reader.readAsText(file);
    }
  }

  getThemePreview(theme: Theme): HTMLElement {
    return this.themeService.getThemePreview(theme.name);
  }

  getColorPalette(): string[] {
    return this.themeService.getColorPalette();
  }

  getContrastColor(backgroundColor: string): string {
    return this.themeService.getContrastColor(backgroundColor);
  }

  closePanels(): void {
    this.showThemePanel = false;
    this.showColorPicker = false;
    this.selectedColorProperty = null;
  }

  getColorKeys(): (keyof ColorScheme)[] {
    return ['primary', 'secondary', 'accent', 'background', 'surface', 'text', 'textSecondary', 'border', 'success', 'warning', 'error', 'info'];
  }

  getColorValue(colorKey: keyof ColorScheme): string {
    return this.currentTheme?.colorScheme[colorKey] || '#000000';
  }

  getColorLabel(colorKey: keyof ColorScheme): string {
    const labels: { [key in keyof ColorScheme]: string } = {
      primary: 'Primary',
      secondary: 'Secondary',
      accent: 'Accent',
      background: 'Background',
      surface: 'Surface',
      text: 'Text',
      textSecondary: 'Text Secondary',
      border: 'Border',
      success: 'Success',
      warning: 'Warning',
      error: 'Error',
      info: 'Info'
    };
    return labels[colorKey] || colorKey;
  }
} 