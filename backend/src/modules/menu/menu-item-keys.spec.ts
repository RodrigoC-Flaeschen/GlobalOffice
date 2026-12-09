import { CadastrosController } from '../cadastros/cadastros.controller';
import { MENU_ITEM_KEYS } from '../auth/decorators/require-module.decorator';
import { SHARED_MENU_ITEM_KEYS } from './menu.service';

/**
 * Toda chave usada em @MenuItemKeys precisa existir nos menus genéricos.
 * Uma chave digitada errada faria a marcação J/F/A não ter efeito na API, sem aviso.
 */
describe('@MenuItemKeys', () => {
  const controllers = [CadastrosController];

  it('usa apenas chaves que existem nos menus genéricos', () => {
    const usadas: string[] = [];
    for (const ctrl of controllers) {
      const proto = ctrl.prototype as Record<string, unknown>;
      for (const nome of Object.getOwnPropertyNames(proto)) {
        const metodo = proto[nome];
        if (typeof metodo !== 'function') continue;
        const keys = Reflect.getMetadata(MENU_ITEM_KEYS, metodo) as
          | string[]
          | undefined;
        if (keys) usadas.push(...keys);
      }
    }
    expect(usadas.length).toBeGreaterThan(0);
    const invalidas = [...new Set(usadas)].filter(
      (k) => !SHARED_MENU_ITEM_KEYS.has(k),
    );
    expect(invalidas).toEqual([]);
  });
});
