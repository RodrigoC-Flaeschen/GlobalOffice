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

export type MenuEntry =
  | ({ type: 'link' } & MenuSubItem)
  | ({ type: 'group' } & MenuSubGroup);

export interface MenuItem {
  key: string;
  label: string;
  icon: string;
  path?: string;
  moduleCode?: string;
  children?: MenuSubItem[];
  subGroups?: MenuSubGroup[];
  // Ordem exata para exibição no menu (itens soltos intercalados com grupos).
  // Quando presente, a sidebar usa `entries` em vez de renderizar `children` e
  // `subGroups` em dois blocos separados. `children`/`subGroups` continuam
  // preenchidos para compatibilidade com outras telas que só precisam da lista.
  entries?: MenuEntry[];
}

export interface MenuResponse {
  userType: 'gerente' | 'operador';
  isMasterTenant?: boolean;
  items: MenuItem[];
}
