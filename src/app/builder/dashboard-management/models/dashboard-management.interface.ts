/**
 * Dashboard Management Interfaces
 * 
 * Defines interfaces for dashboard management functionality
 */

export interface DashboardListItem {
  id: number;
  name: string;
  description?: string;
  status: DashboardStatus;
  visibility: DashboardVisibility;
  createdBy: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  lastModifiedBy: number;
  lastModifiedByName: string;
  version: number;
  isActive: boolean;
  tags?: string[];
  thumbnailUrl?: string;
  shareCount: number;
  viewCount: number;
  organizationId: number;
  organizationName: string;
}

export interface DashboardCard extends DashboardListItem {
  previewData?: any;
  widgetCount: number;
  lastAccessedAt?: string;
  isPublic: boolean;
  isActive: boolean;
}

export type DashboardStatus = 'draft' | 'published' | 'archived';
export type DashboardVisibility = 'private' | 'public' | 'shared';

export interface DashboardFilters {
  search: string;
  status: DashboardStatus | 'all';
  visibility: DashboardVisibility | 'all';
  tags: string[];
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
  sortBy: 'name' | 'createdAt' | 'updatedAt' | 'viewCount';
  sortOrder: 'asc' | 'desc';
}

export interface DashboardShare {
  id: number;
  dashboardId: number;
  sharedWithType: 'user' | 'organization';
  sharedWithId: number;
  sharedWithName: string;
  permission: 'read' | 'write' | 'admin';
  sharedBy: number;
  sharedByName: string;
  sharedAt: string;
  expiresAt?: string;
  isActive: boolean;
}

export interface ShareDialogData {
  dashboard: DashboardListItem;
  currentShares: DashboardShare[];
  availableUsers: Array<{ id: number; name: string; email: string }>;
  availableOrganizations: Array<{ id: number; name: string }>;
}

export interface DashboardAction {
  type: 'view' | 'edit' | 'duplicate' | 'share' | 'sharing-details' | 'export' | 'delete' | 'rename' | 'archive' | 'restore';
  dashboard: DashboardListItem;
  data?: any;
}

export interface BulkAction {
  type: 'delete' | 'archive' | 'restore' | 'makePublic' | 'makePrivate' | 'changeStatus' | 'changeVisibility' | 'addTags' | 'removeTags';
  dashboardIds: number[];
  data?: any;
}

export interface DashboardAnalytics {
  dashboardId: number;
  viewCount: number;
  uniqueViewers: number;
  lastViewedAt: string;
  averageViewTime: number;
  topViewers: Array<{ userId: number; userName: string; viewCount: number }>;
  viewsByDate: Array<{ date: string; views: number }>;
}

export interface DashboardVersion {
  id: number;
  dashboardId: number;
  version: number;
  name: string;
  description?: string;
  layoutConfig: any;
  widgetsConfig: any;
  dataBindings: any;
  themeConfig: any;
  createdBy: number;
  createdByName: string;
  createdAt: string;
  isActive: boolean;
  changeDescription?: string;
}

export interface ViewMode {
  type: 'grid' | 'list';
  icon: string;
  label: string;
}
