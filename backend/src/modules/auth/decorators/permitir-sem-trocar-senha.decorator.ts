import { SetMetadata } from '@nestjs/common';

/** Rota liberada mesmo para quem ainda precisa trocar a senha (ver TrocaSenhaGuard). */
export const PERMITIR_SEM_TROCAR_SENHA_KEY = 'permitirSemTrocarSenha';
export const PermitirSemTrocarSenha = () => SetMetadata(PERMITIR_SEM_TROCAR_SENHA_KEY, true);
