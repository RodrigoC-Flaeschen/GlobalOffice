import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Jurídico, etapa 9: atualização monetária.
 * Lança duas parcelas mensais (Qtd. parcelas = 2) e uma despesa, processa sem índice
 * (para os valores não dependerem dos índices publicados), confere o quadro resumo,
 * salva com uma referência, começa um cálculo novo, recupera o salvo e o exclui.
 */
const referencia = `Cálculo E2E ${Date.now().toString(36)}`;

test.describe('Jurídico: atualização monetária', () => {
  test('lançar, processar, salvar, recuperar e excluir', async ({ page }) => {
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/calculos/atualizacao-monetaria');
    await expect(page.getByRole('heading', { name: 'Atualização Monetária' })).toBeVisible();
    // Os índices vêm do banco central.
    await expect(page.getByLabel('Índice de correção').locator('option')).not.toHaveCount(1);

    // Sem lançamentos não processa.
    await page.getByRole('button', { name: 'Processar cálculo' }).click();
    await expect(page.getByText('Inclua ao menos uma parcela ou despesa.')).toBeVisible();

    await page.getByLabel('Atualização para o dia').fill('2026-04-10');
    await page.getByLabel('Índice de correção').selectOption('');
    await page.getByLabel('Juros de mora (% ao mês)').fill('1');
    await page.getByLabel('Multa (%)').fill('10');
    await page.getByLabel('Honorários (%)').fill('10');

    // Duas parcelas de 1.000,00 (10/01 e 10/02) de uma vez.
    await page.getByLabel('Data', { exact: true }).fill('2026-01-10');
    await page.getByLabel('Valor', { exact: true }).fill('100000');
    await expect(page.getByLabel('Valor', { exact: true })).toHaveValue('1.000,00');
    await page.getByLabel('Título', { exact: true }).fill('Aluguel');
    await page.getByLabel('Qtd. parcelas').fill('2');
    await page.getByRole('button', { name: 'Incluir', exact: true }).click();
    const grade = page.getByRole('table', { name: 'Parcelas e despesas do cálculo' });
    await expect(grade.getByRole('row', { name: /10\/01\/2026.*Aluguel 1\/2.*Parcela/ })).toBeVisible();
    await expect(grade.getByRole('row', { name: /10\/02\/2026.*Aluguel 2\/2.*Parcela/ })).toBeVisible();

    // Uma despesa acessória.
    await page.getByLabel('Despesas acessórias adicionais').click();
    await page.getByLabel('Data', { exact: true }).fill('2026-02-01');
    await page.getByLabel('Valor', { exact: true }).fill('10000');
    await page.getByLabel('Título', { exact: true }).fill('Custas');
    await page.getByRole('button', { name: 'Incluir', exact: true }).click();
    await expect(grade.getByRole('row', { name: /01\/02\/2026.*Custas.*Despesa/ })).toBeVisible();
    await expect(page.getByText(/3 lançamentos · R\$\s2\.100,00/)).toBeVisible();

    // Resultado: juros de 1% a.m. pro rata (90 e 59 dias) só sobre as parcelas,
    // multa de 10% sobre o total corrigido e honorários de 10%.
    await page.getByRole('button', { name: 'Processar cálculo' }).click();
    const resultado = page.getByRole('dialog', { name: 'Resultado do cálculo' });
    await expect(resultado).toBeVisible();
    await expect(resultado.getByText('sem correção monetária')).toBeVisible();
    const quadro = resultado.getByRole('table', { name: 'Quadro resumo' });
    await expect(quadro.getByRole('row', { name: /^Principal\s+R\$\s2\.000,00\s+R\$\s100,00\s+R\$\s2\.100,00$/ })).toBeVisible();
    await expect(quadro.getByRole('row', { name: /^Juros\s+R\$\s49,67\s+R\$\s0,00\s+R\$\s49,67$/ })).toBeVisible();
    await expect(quadro.getByRole('row', { name: /^Multa\s.*R\$\s210,00$/ })).toBeVisible();
    await expect(quadro.getByRole('row', { name: /^Total\s.*R\$\s2\.595,64$/ })).toBeVisible();
    await resultado.getByRole('button', { name: 'Fechar' }).last().click();
    await expect(resultado).toHaveCount(0);

    // Salvar com uma referência.
    await page.getByRole('button', { name: 'Salvar parâmetros do cálculo' }).click();
    const salvar = page.getByRole('dialog', { name: 'Salvar parâmetros do cálculo' });
    await salvar.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(salvar.getByText('Informe a referência do cálculo.')).toBeVisible();
    await salvar.getByLabel('Referência').fill(referencia);
    await salvar.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByText(`Cálculo "${referencia}" salvo.`)).toBeVisible();

    // Cálculo novo apaga a tela; recuperar traz tudo de volta.
    await page.getByRole('button', { name: 'Novo cálculo' }).click();
    await expect(page.getByText('Nenhuma parcela incluída')).toBeVisible();
    await expect(page.getByLabel('Multa (%)')).toHaveValue('');
    await page.getByRole('button', { name: 'Recuperar cálculos anteriores' }).click();
    const recuperar = page.getByRole('dialog', { name: 'Recuperar cálculos anteriores' });
    await recuperar.getByRole('button', { name: `Recuperar ${referencia}` }).click();
    await expect(page.getByText(`Cálculo "${referencia}" recuperado.`)).toBeVisible();
    await expect(page.getByLabel('Multa (%)')).toHaveValue('10');
    await expect(page.getByLabel('Atualização para o dia')).toHaveValue('2026-04-10');
    await expect(grade.getByRole('row')).toHaveCount(4);

    // Excluir o cálculo salvo.
    await page.getByRole('button', { name: 'Recuperar cálculos anteriores' }).click();
    await recuperar.getByRole('button', { name: `Excluir ${referencia}` }).click();
    await recuperar.getByRole('button', { name: 'Sim' }).click();
    await expect(recuperar.getByText(referencia)).toHaveCount(0);
  });
});
