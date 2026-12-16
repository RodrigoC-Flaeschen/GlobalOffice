import { SetMetadata } from '@nestjs/common';
export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';
export const REQUIRE_PERMISSION_KEY = 'requirePermission';
/**
 * Recurso das tabelas auxiliares (/tabelas/:tipo): a tela é descoberta pelo tipo da URL
 * (ver telasDaTabela no menu).
 */
export const TELA_DA_TABELA = '@tabela';
/**
 * Exige a ação no perfil do usuário. O recurso é a chave da tela no menu (a mesma da
 * matriz de permissões em Perfis). Com mais de uma tela, basta ter a ação em uma delas
 * (ex.: o acordo pode ser registrado no Cadastro de acordos ou no Cadastro de devedores).
 */
export const RequirePermission = (
  resource: string | string[],
  action: PermissionAction,
) => SetMetadata(REQUIRE_PERMISSION_KEY, { resource, action });
