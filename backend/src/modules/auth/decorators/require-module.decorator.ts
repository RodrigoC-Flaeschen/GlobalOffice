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

export const REQUIRE_FEATURE_KEY = 'requireFeature';

/**
 * Exige, além do módulo, um recurso ligado no cadastro do cliente (tenant_features),
 * ex.: 'cobrancas'. É o mesmo controle que esconde os itens do menu com featureKey.
 */
export const RequireFeature = (feature: string) =>
  SetMetadata(REQUIRE_FEATURE_KEY, feature);

export const MENU_ITEM_KEYS = 'menuItemKeys';

/**
 * Liga a rota aos itens dos menus genéricos (Cadastros, Tabelas, Configurações) que a usam.
 * Quando a Qualidata marca um desses itens com J/F/A na tela "Menu do Sistema", o item
 * aparece para quem contratou qualquer um dos módulos marcados — e esta rota passa a ser
 * liberada para esses mesmos clientes, para a tela nunca recusar um item que o menu mostrou.
 * Sem marcação (ou sem configuração salva), vale só o @RequireModule da rota.
 */
export const MenuItemKeys = (...keys: string[]) =>
  SetMetadata(MENU_ITEM_KEYS, keys);
