/*
 * usePermission — o que o perfil do usuário pode fazer numa tela (incluir, alterar,
 * excluir). A chave é a da tela no menu, a mesma da matriz de permissões em Perfis.
 * Com mais de uma chave, vale a que permitir (ex.: o acordo pode ser registrado no
 * Cadastro de acordos ou no Cadastro de devedores).
 * As permissões vêm do menu (/me/menu): controller e gerente sem perfil recebem tudo
 * liberado. A Qualidata (login master) tem acesso total, como na API (hasFullAccess):
 * o menu dela é fixo, com chaves próprias ("master-pessoas"...) e sem permissões, por
 * isso não dá para procurar a tela nele. A API confere de novo em cada gravação.
 */
import { useLocation } from "react-router";
import { useMenu } from "./useMenu";
import type { MenuItem, MenuPermissions, MenuSubItem } from "../types/menu.types";

const TUDO_LIBERADO: MenuPermissions = { canView: true, canCreate: true, canEdit: true, canDelete: true };

function itensDoMenu(items: MenuItem[]): MenuSubItem[] {
  return items.flatMap((i) => [
    ...(i.children ?? []),
    ...(i.subGroups ?? []).flatMap((g) => g.children),
    ...(i.entries ?? []).flatMap((e) => (e.type === "group" ? e.children : [e])),
  ]);
}

export function usePermission(chave: string | string[]): MenuPermissions {
  const { menu } = useMenu();
  const chaves = Array.isArray(chave) ? chave : [chave];
  if (menu?.isMasterTenant) return TUDO_LIBERADO;
  const perms = menu ? itensDoMenu(menu.items).filter((i) => chaves.includes(i.key)).map((i) => i.permissions) : [];
  const algum = (campo: keyof MenuPermissions) => perms.some((p) => p?.[campo] === true);
  return {
    canView: algum("canView"),
    canCreate: algum("canCreate"),
    canEdit: algum("canEdit"),
    canDelete: algum("canDelete"),
  };
}

/** Permissões das telas do menu com algum destes endereços. Endereço que não é tela do menu fica liberado, como na API. */
function usePermissionDosEnderecos(enderecos: string[]): MenuPermissions {
  const { menu } = useMenu();
  const chaves = menu ? itensDoMenu(menu.items).filter((i) => enderecos.includes(i.path)).map((i) => i.key) : [];
  const pode = usePermission(chaves);
  if (menu && chaves.length === 0) return TUDO_LIBERADO;
  return pode;
}

/**
 * Permissões da tela aberta, achada pelo endereço. Serve para componentes usados por
 * várias telas (ex.: as tabelas auxiliares de campo único).
 */
export function usePermissionDaRota(): MenuPermissions {
  return usePermissionDosEnderecos([useLocation().pathname]);
}

/** Tabela cujo endereço de tela difere do tipo usado na API (/v1/tabelas/:tipo). */
const TELA_DA_TABELA: Record<string, string> = { "classificacoes-clientes": "class-clientes" };

/**
 * Permissões da tela de uma tabela auxiliar, pelo tipo usado na API (ex.: "tipos-acao").
 * Usado no "+" que cadastra um item sem sair da tela. A API confere a mesma regra.
 */
export function usePermissionDaTabela(tipo: string): MenuPermissions {
  const nome = TELA_DA_TABELA[tipo] ?? tipo;
  return usePermissionDosEnderecos([`/tabelas/${nome}`, `/cadastros/${nome}`]);
}
