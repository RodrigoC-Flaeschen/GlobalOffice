/*
 * JwtPayload — exported as a class (not interface) so that emitDecoratorMetadata
 * can reference it at runtime in decorated method parameters.
 */
export class JwtPayload {
  sub: string;
  nome: string;
  tenantId: string | null;
  userType: 'gerente' | 'operador';
  isMasterTenant: boolean;
  perfilId?: number | null;
  modules: string[];
  isController: boolean;
  editarAtendimentoFinanceiro?: boolean;
  editarAtendimento?: boolean;
  /** Precisa trocar a senha antes de usar o sistema (ver TrocaSenhaGuard). */
  trocarSenha?: boolean;
}
