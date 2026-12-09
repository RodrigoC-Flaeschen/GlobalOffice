/*
 * Menu types for GlobalOffice
 * Defines dynamic sidebar menu structures fetched from the API
 */

export interface MenuPermissions {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface MenuSubItem {
  key: string;
  label: string;
  path: string;
  permissions?: MenuPermissions;
}

export interface MenuSubGroup {
  key: string;
  label: string;
  children: MenuSubItem[];
}

export interface MenuItem {
  key: string;
  label: string;
  icon: string;
  path?: string;
  moduleCode?: string;
  children?: MenuSubItem[];
  subGroups?: MenuSubGroup[];
}

export interface MenuResponse {
  userType: 'gerente' | 'operador';
  isMasterTenant?: boolean;
  items: MenuItem[];
}
