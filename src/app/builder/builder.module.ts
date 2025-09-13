import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { GridsterModule } from 'angular-gridster2';
import { SharedModule } from '../shared/shared.module';

// Components
import { ShellComponent } from './shell/shell.component';
import { EchartsWidgetComponent } from './widgets/echarts-widget/echarts-widget.component';
import { TableWidgetComponent } from './widgets/table-widget/table-widget.component';
import { KpiWidgetComponent } from './widgets/kpi-widget/kpi-widget.component';
import { LinkWidgetComponent } from './widgets/link-widget/link-widget.component';
import { FilterWidgetComponent } from './widgets/filter-widget/filter-widget.component';
import { GaugeWidgetComponent } from './widgets/gauge-widget/gauge-widget.component';
import { ProgressWidgetComponent } from './widgets/progress-widget/progress-widget.component';
import { HeatmapWidgetComponent } from './widgets/heatmap-widget/heatmap-widget.component';
import { DataBindingConfigComponent } from './components/data-binding-config/data-binding-config.component';
import { TemplateLibraryComponent } from './components/template-library/template-library.component';
import { AIAssistantComponent } from './components/ai-assistant/ai-assistant.component';
import { DataManagementComponent } from './components/data-management/data-management.component';
import { RealTimeDataComponent } from './components/real-time-data/real-time-data.component';
import { DatasourcePickerComponent } from './datasource-picker/datasource-picker.component';
import { ThemeSwitcherComponent } from './components/theme-switcher/theme-switcher.component';
import { BuilderRoutingModule } from './builder-routing.module';

// Services
import { WidgetFactoryService } from './services/widget-factory.service';
import { DataBindingService } from './services/data-binding.service';
import { WidgetRegistryService } from './services/widget-registry.service';
import { ThemeService } from './services/theme.service';
import { AutoSaveService } from './services/auto-save.service';
import { DashboardTemplateService } from './services/dashboard-template.service';
import { PermissionService } from '../core/permission.service';
import { AuthService } from '../core/auth.service';
import { AIAssistantService } from './services/ai-assistant.service';

// Core Services (imported from core module)
import { FileUploadService } from '../core/file-upload.service';
import { DatabaseService } from '../core/database.service';
import { ApiService } from '../core/api.service';
import { RealTimeDataService } from '../core/real-time-data.service';
import { WidgetDataBindingService } from '../core/widget-data-binding.service';
import { DashboardManagementComponent } from './dashboard-management/dashboard-management.component';

@NgModule({
  declarations: [
    ShellComponent,
    EchartsWidgetComponent,
    TableWidgetComponent,
    KpiWidgetComponent,
    LinkWidgetComponent,
    FilterWidgetComponent,
    GaugeWidgetComponent,
    ProgressWidgetComponent,
    HeatmapWidgetComponent,
    DataBindingConfigComponent,
    TemplateLibraryComponent,
    AIAssistantComponent,
    DataManagementComponent,
    RealTimeDataComponent,
    DatasourcePickerComponent,
    ThemeSwitcherComponent,
    DashboardManagementComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    HttpClientModule,
    DragDropModule,
    GridsterModule,
    SharedModule,
    BuilderRoutingModule
  ],
  providers: [
    WidgetFactoryService,
    WidgetRegistryService,
    ThemeService,
    AutoSaveService,
    DataBindingService,
    DashboardTemplateService,
    AIAssistantService,
    FileUploadService,
    DatabaseService,
    ApiService,
    RealTimeDataService,
    WidgetDataBindingService,
    PermissionService,
    AuthService
  ]
})
export class BuilderModule { }
