import { SetMetadata } from '@nestjs/common';

export const REQUIRE_MODULE_KEY = 'requireModule';
export const NO_MODULE_REQUIRED_KEY = 'noModuleRequired';

/**
 * Exige que o cliente tenha contratado o módulo. Com mais de um código, basta ter
 * contratado QUALQUER um deles (ex.: cadastros usados por vários módulos).
 * Pode ser usado na classe do controller ou em cada rota (a rota prevalece).
 */
export const RequireModule = (...codes: string[]) =>
  SetMetadata(REQUIRE_MODULE_KEY, codes);

/**
 * Declara explicitamente que a rota é comum a todos os clientes (não depende de módulo
 * contratado). Existe para que o teste de cobertura (module-coverage.spec.ts) consiga
 * diferenciar "rota liberada de propósito" de "rota esquecida sem proteção".
 */
export const NoModuleRequired = () => SetMetadata(NO_MODULE_REQUIRED_KEY, true);
