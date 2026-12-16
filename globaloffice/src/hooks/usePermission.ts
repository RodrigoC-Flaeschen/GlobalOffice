/*
 * usePermission — o que o perfil do usuário pode fazer numa tela (incluir, alterar,
 * excluir). A chave é a da tela no menu, a mesma da matriz de permissões em Perfis.
 * Com mais de uma chave, vale a que permitir (ex.: o acordo pode ser registrado no
 * Cadastro de acordos ou no Cadastro de devedores).
 * As permissões vêm do menu (/me/menu): Qualidata, controller e gerente sem perfil
 * recebem tudo liberado. A API confere de novo em cada gravação.
 */
import { useMenu } from "./useMenu";
import type { MenuItem, MenuPermissions, MenuSubItem } from "../types/menu.types";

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
  const perms = menu ? itensDoMenu(menu.items).filter((i) => chaves.includes(i.key)).map((i) => i.permissions) : [];
  const algum = (campo: keyof MenuPermissions) => perms.some((p) => p?.[campo] === true);
  return {
    canView: algum("canView"),
    canCreate: algum("canCreate"),
    canEdit: algum("canEdit"),
    canDelete: algum("canDelete"),
  };
}
