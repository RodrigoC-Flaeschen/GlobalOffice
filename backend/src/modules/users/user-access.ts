/*
 * Quem pode mexer em quais usuários e perfis (regras de acesso da tela de Usuários).
 *
 * - Administra usuários: quem tem acesso total (ver full-access.ts) ou é gerente.
 * - Um gerente COM perfil restrito não pode mexer em quem tem acesso total (por exemplo,
 *   trocar a senha do administrador do cliente) nem criar alguém com acesso total.
 * - No próprio cadastro, cada um só altera dados pessoais. Perfil, situação, validade,
 *   horário, módulos e permissões especiais nunca são alterados pela própria pessoa.
 * - Perfis de acesso e suas permissões: só quem tem acesso total.
 */
import { ForbiddenException } from '@nestjs/common';
import { hasFullAccess, FullAccessSubject } from '../auth/full-access';

/** Campos que mudam o que o usuário pode fazer no sistema. */
export const PRIVILEGED_USER_FIELDS = [
  'perfilId',
  'isActive',
  'dataExpiracao',
  'horarioAcesso',
  'modulosAcesso',
  'editarAtendimento',
  'editarAtendimentoFinanceiro',
  'acessoTarefas',
  'sessaoMin',
  'limitarGrupo',
  'pessoaId',
  'senha',
  // A grade de horários decide se a batida de ponto está fora do horário.
  'gradeHorario',
] as const;

export interface ActingUser extends FullAccessSubject {
  sub: string;
}

export function canManageUsers(actor: ActingUser): boolean {
  return hasFullAccess(actor) || actor.userType === 'gerente';
}

/** Gerente com perfil restrito não administra quem tem acesso total. */
export function assertCanManageTarget(actor: ActingUser, target: FullAccessSubject & { id: string }) {
  if (!canManageUsers(actor)) {
    throw new ForbiddenException('Sem permissão para alterar outros usuários');
  }
  if (!hasFullAccess(actor) && hasFullAccess(target)) {
    throw new ForbiddenException('Sem permissão para alterar um usuário com acesso total');
  }
}

/**
 * Confere uma alteração de usuário. `changes` são os campos enviados.
 * `resulting` é como o usuário ficará depois da alteração.
 */
function normalizar(k: string, v: unknown): string {
  if (v === undefined || v === null || v === '') return 'null';
  if (k === 'dataExpiracao') {
    const d = v instanceof Date ? v.toISOString() : String(v);
    return d.slice(0, 10);
  }
  return JSON.stringify(v);
}

export function assertCanUpdateUser(
  actor: ActingUser,
  target: FullAccessSubject & { id: string },
  changes: Record<string, unknown>,
  resulting: FullAccessSubject,
  atuais: Record<string, unknown> = {},
) {
  // Só conta o que muda de fato: a tela manda o formulário inteiro, com os mesmos valores.
  const sentFields = Object.keys(changes).filter((k) => changes[k] !== undefined);
  const privileged = sentFields.filter(
    (k) =>
      (PRIVILEGED_USER_FIELDS as readonly string[]).includes(k) &&
      (k === 'senha' ? typeof changes[k] === 'string' && (changes[k] as string).trim() !== '' : normalizar(k, changes[k]) !== normalizar(k, atuais[k])),
  );

  if (actor.sub === target.id) {
    if (privileged.length > 0) {
      throw new ForbiddenException(
        'No próprio cadastro só é possível alterar dados pessoais. A senha é trocada em "Trocar senha".',
      );
    }
    return;
  }

  assertCanManageTarget(actor, target);
  assertCanGrant(actor, resulting);
}

/** Só quem tem acesso total pode deixar outra pessoa com acesso total. */
export function assertCanGrant(actor: FullAccessSubject, resulting: FullAccessSubject) {
  if (!hasFullAccess(actor) && hasFullAccess(resulting)) {
    throw new ForbiddenException('Somente o administrador do cliente pode conceder acesso total');
  }
}

export function assertCanManageProfiles(actor: FullAccessSubject) {
  if (!hasFullAccess(actor)) {
    throw new ForbiddenException('Somente o administrador do cliente pode alterar perfis de acesso');
  }
}
