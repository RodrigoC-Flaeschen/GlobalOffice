import { test, expect, type Page } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Padrão das janelas (modais): toda janela abre no centro da tela, e a tela de baixo
 * fica clareada e levemente desfocada, para destacar o que está aberto.
 */

/** Distância (px) entre a sobra acima e a sobra abaixo da caixa da janela, e o fundo usado. */
async function medirJanela(page: Page) {
  return page.evaluate(() => {
    const fundo = document.querySelector<HTMLElement>('[role="dialog"]');
    const caixa = fundo?.firstElementChild as HTMLElement | null;
    if (!fundo || !caixa) return null;
    const r = caixa.getBoundingClientRect();
    const estilo = getComputedStyle(fundo);
    // A cor pode vir em oklab/rgb; o canvas converte para RGBA.
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.fillStyle = estilo.backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    const [vr, vg, vb, va] = ctx.getImageData(0, 0, 1, 1).data;
    return {
      cabeNaTela: r.height <= window.innerHeight - 32,
      sobraCima: r.top,
      sobraBaixo: window.innerHeight - r.bottom,
      sobraEsq: r.left,
      sobraDir: window.innerWidth - r.right,
      veu: { claro: Math.min(vr, vg, vb) > 230, opacidade: va / 255 },
      desfoque: estilo.backdropFilter,
    };
  });
}

const telas = [
  { nome: 'novo perfil', rota: '/usuarios/perfis' },
  { nome: 'nova taxa', rota: '/cadastros/taxas' },
];

test.describe('Janelas centralizadas', () => {
  test.beforeEach(async ({ page }) => {
    await loginPelaTela(page, 'completo');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  for (const t of telas) {
    test(`a janela de ${t.nome} abre no centro, com a tela de baixo clareada`, async ({ page }) => {
      await page.goto(t.rota);
      await page.getByRole('button', { name: 'Novo', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.waitForTimeout(300); // fim da animação de abertura

      const m = await medirJanela(page);
      expect(m).not.toBeNull();
      // Centralizada na horizontal e, quando cabe na tela, também na vertical.
      expect(Math.abs(m!.sobraEsq - m!.sobraDir)).toBeLessThan(4);
      if (m!.cabeNaTela) expect(Math.abs(m!.sobraCima - m!.sobraBaixo)).toBeLessThan(4);
      else expect(m!.sobraCima).toBeGreaterThanOrEqual(0);
      // Véu claro (branco translúcido) e desfoque leve no tema claro.
      expect(m!.veu.claro).toBe(true);
      expect(m!.veu.opacidade).toBeGreaterThan(0.2);
      expect(m!.veu.opacidade).toBeLessThan(0.8);
      expect(m!.desfoque).toContain('blur');
    });
  }
});
