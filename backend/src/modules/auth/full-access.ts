/*
 * Quem tem acesso total (dentro dos módulos contratados pelo cliente).
 *
 * - Usuários da Qualidata (master).
 * - Usuários marcados como "controller".
 * - Gerentes sem perfil de acesso: a tela de Usuários só exige perfil para operadores,
 *   então um gerente sem perfil é o administrador do cliente e enxerga tudo o que o
 *   cliente contratou. Antes ele ficava sem nenhum módulo no menu (e com 403 nas telas),
 *   como acontecia com os gerentes antigos (is_controller = false) reaproveitados quando
 *   a Qualidata cadastra um cliente cujo CPF/CNPJ já tinha um tenant.
 *
 * Gerente COM perfil continua seguindo as permissões do perfil.
 * Isto não libera módulos não contratados: o ModuleGuard e o menu continuam filtrando
 * pelos módulos do tenant.
 */
import { ForbiddenException } from '@nestjs/common';

export interface FullAccessSubject {
  isMasterTenant?: boolean | null;
  isController?: boolean | null;
  userType?: string | null;
  perfilId?: number | null;
}

export function hasFullAccess(
  user: FullAccessSubject | null | undefined,
): boolean {
  if (!user) return false;
  if (user.isMasterTenant || user.isController) return true;
  return user.userType === 'gerente' && !user.perfilId;
}

/**
 * Configurações sensíveis do cliente (SMTP, 2FA, chaves de IA e WhatsApp, perfis):
 * só o administrador do cliente (acesso total) altera.
 */
export function assertAdministrador(user: FullAccessSubject | null | undefined, oQue = 'esta configuração'): void {
  if (!hasFullAccess(user)) {
    throw new ForbiddenException(`Somente o administrador do cliente pode alterar ${oQue}`);
  }
}
