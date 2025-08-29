import { Injectable, Type, ComponentRef, ViewContainerRef } from '@angular/core';
import { WidgetConfig, WidgetInstance } from './widget-factory.service';

export interface WidgetComponent {
  widget: WidgetInstance;
  onPropertyChange?: (property: string, value: any) => void;
  onDataChange?: (data: any) => void;
}

export interface WidgetLifecycle {
  onInit?: () => void;
  onDestroy?: () => void;
  onResize?: (width: number, height: number) => void;
  onDataUpdate?: (data: any) => void;
}

@Injectable({
  providedIn: 'root'
})
export class WidgetRegistryService {
  private widgetComponents: Map<string, Type<WidgetComponent>> = new Map();
  private widgetInstances: Map<string, ComponentRef<WidgetComponent>> = new Map();
  private widgetLifecycles: Map<string, WidgetLifecycle> = new Map();

  constructor() {}

  registerWidgetComponent(type: string, component: Type<WidgetComponent>): void {
    this.widgetComponents.set(type, component);
  }

  getWidgetComponent(type: string): Type<WidgetComponent> | undefined {
    return this.widgetComponents.get(type);
  }

  createWidgetInstance(
    type: string, 
    viewContainer: ViewContainerRef, 
    widget: WidgetInstance
  ): ComponentRef<WidgetComponent> | null {
    const componentType = this.getWidgetComponent(type);
    if (!componentType) {
      console.error(`Widget component not found for type: ${type}`);
      return null;
    }

    try {
      const componentRef = viewContainer.createComponent(componentType);
      componentRef.instance.widget = widget;
      
      // Store the instance
      this.widgetInstances.set(widget.id, componentRef);
      
      // Initialize lifecycle hooks
      this.initializeLifecycle(widget.id, componentRef.instance);
      
      return componentRef;
    } catch (error) {
      console.error(`Error creating widget instance: ${error}`);
      return null;
    }
  }

  destroyWidgetInstance(widgetId: string): void {
    const componentRef = this.widgetInstances.get(widgetId);
    if (componentRef) {
      // Call destroy lifecycle hook
      const lifecycle = this.widgetLifecycles.get(widgetId);
      if (lifecycle?.onDestroy) {
        lifecycle.onDestroy();
      }
      
      // Destroy the component
      componentRef.destroy();
      
      // Clean up references
      this.widgetInstances.delete(widgetId);
      this.widgetLifecycles.delete(widgetId);
    }
  }

  getWidgetInstance(widgetId: string): ComponentRef<WidgetComponent> | undefined {
    return this.widgetInstances.get(widgetId);
  }

  getAllWidgetInstances(): ComponentRef<WidgetComponent>[] {
    return Array.from(this.widgetInstances.values());
  }

  getWidgetInstanceCount(): number {
    return this.widgetInstances.size;
  }

  private initializeLifecycle(widgetId: string, instance: WidgetComponent): void {
    const lifecycle: WidgetLifecycle = {};

    // Check if the component implements lifecycle methods
    if ((instance as any)['ngOnInit']) {
      lifecycle.onInit = () => (instance as any)['ngOnInit']();
    }

    if ((instance as any)['ngOnDestroy']) {
      lifecycle.onDestroy = () => (instance as any)['ngOnDestroy']();
    }

    // Store lifecycle hooks
    this.widgetLifecycles.set(widgetId, lifecycle);

    // Call init hook if available
    if (lifecycle.onInit) {
      lifecycle.onInit();
    }
  }

  updateWidgetData(widgetId: string, data: any): void {
    const instance = this.widgetInstances.get(widgetId);
    if (instance && instance.instance.onDataChange) {
      instance.instance.onDataChange(data);
    }
  }

  updateWidgetProperty(widgetId: string, property: string, value: any): void {
    const instance = this.widgetInstances.get(widgetId);
    if (instance && instance.instance.onPropertyChange) {
      instance.instance.onPropertyChange(property, value);
    }
  }

  resizeWidget(widgetId: string, width: number, height: number): void {
    const lifecycle = this.widgetLifecycles.get(widgetId);
    if (lifecycle?.onResize) {
      lifecycle.onResize(width, height);
    }
  }

  getWidgetTypes(): string[] {
    return Array.from(this.widgetComponents.keys());
  }

  isWidgetTypeRegistered(type: string): boolean {
    return this.widgetComponents.has(type);
  }

  getRegisteredWidgetCount(): number {
    return this.widgetComponents.size;
  }

  clearAllWidgets(): void {
    // Destroy all widget instances
    for (const widgetId of this.widgetInstances.keys()) {
      this.destroyWidgetInstance(widgetId);
    }
    
    // Clear all references
    this.widgetInstances.clear();
    this.widgetLifecycles.clear();
  }

  getWidgetPerformanceMetrics(): { [key: string]: any } {
    const metrics: { [key: string]: any } = {};
    
    for (const [widgetId, componentRef] of this.widgetInstances) {
      const instance = componentRef.instance;
      metrics[widgetId] = {
        type: instance.widget.type,
        label: instance.widget.label,
        memoryUsage: this.estimateMemoryUsage(instance),
        renderTime: this.estimateRenderTime(instance)
      };
    }
    
    return metrics;
  }

  private estimateMemoryUsage(instance: WidgetComponent): number {
    // Simple memory estimation based on widget type and data size
    const baseMemory = 1024; // 1KB base
    const dataSize = JSON.stringify(instance.widget.data).length;
    const propertiesSize = JSON.stringify(instance.widget.properties).length;
    
    return baseMemory + dataSize + propertiesSize;
  }

  private estimateRenderTime(instance: WidgetComponent): number {
    // Simple render time estimation based on widget complexity
    const complexityMap: { [key: string]: number } = {
      'kpi': 10,
      'link': 5,
      'table': 50,
      'bar': 30,
      'line': 30,
      'pie': 25,
      'donut': 25,
      'area': 35,
      'scatter': 40,
      'stacked': 45
    };
    
    return complexityMap[instance.widget.type] || 20;
  }

  validateWidgetInstance(widgetId: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const instance = this.widgetInstances.get(widgetId);
    
    if (!instance) {
      errors.push('Widget instance not found');
      return { isValid: false, errors };
    }

    const widget = instance.instance.widget;
    
    // Basic validation
    if (!widget.id) {
      errors.push('Widget ID is missing');
    }
    
    if (!widget.type) {
      errors.push('Widget type is missing');
    }
    
    if (!widget.label || widget.label.trim() === '') {
      errors.push('Widget label is missing');
    }
    
    if (widget.x < 0 || widget.y < 0) {
      errors.push('Widget position is invalid');
    }
    
    if (widget.cols <= 0 || widget.rows <= 0) {
      errors.push('Widget dimensions are invalid');
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  getWidgetStatistics(): { [key: string]: any } {
    const stats: { [key: string]: any } = {
      totalWidgets: this.getWidgetInstanceCount(),
      registeredTypes: this.getRegisteredWidgetCount(),
      widgetTypes: this.getWidgetTypes(),
      memoryUsage: 0,
      averageRenderTime: 0
    };

    const metrics = this.getWidgetPerformanceMetrics();
    let totalMemory = 0;
    let totalRenderTime = 0;
    let count = 0;

    for (const widgetId in metrics) {
      totalMemory += metrics[widgetId]['memoryUsage'];
      totalRenderTime += metrics[widgetId]['renderTime'];
      count++;
    }

    if (count > 0) {
      stats['memoryUsage'] = totalMemory;
      stats['averageRenderTime'] = totalRenderTime / count;
    }

    return stats;
  }
} 