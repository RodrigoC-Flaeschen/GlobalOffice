import { test, expect } from '@playwright/test';
import { loginPelaTela } from './helpers';

/**
 * Jurídico, etapa 10: Anamnese Jurídica.
 * Confere os obrigatórios, preenche abas diferentes, salva com uma referência, apaga os
 * campos, recupera a consulta e a exclui. A homologação não tem chave de IA cadastrada,
 * então a aba Consulta IA mostra o aviso (nenhuma IA é chamada no teste).
 */
const referencia = `Anamnese E2E ${Date.now().toString(36)}`;

test.describe('Jurídico: Anamnese Jurídica', () => {
  test('preencher abas, salvar, recuperar e excluir', async ({ page }) => {
    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/juridico/anamnese');
    await expect(page.getByRole('heading', { name: 'Anamnese Jurídica Estratégica' })).toBeVisible();
    const abas = page.getByRole('tablist', { name: 'Abas da anamnese' });
    await expect(abas.getByRole('tab')).toHaveText(['Dados gerais', 'Partes', 'Fatos', 'Estratégia', 'Provas', 'Consulta IA']);

    // Sem os obrigatórios não salva; a tela volta para a aba com erro.
    await abas.getByRole('tab', { name: 'Fatos' }).click();
    await page.getByRole('button', { name: 'Salvar consulta' }).click();
    await expect(abas.getByRole('tab', { name: /Dados gerais/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Informe: Posição processual.')).toBeVisible();

    await page.getByLabel('Posição processual').selectOption('Polo ativo');
    await page.getByLabel('Área do direito').selectOption('Civil');
    await page.getByLabel('Tipo de ação ou peça').selectOption('Ação de cobrança');
    await page.getByLabel('Grau de urgência').selectOption('Alta');
    await abas.getByRole('tab', { name: 'Fatos' }).click();
    await page.getByLabel('Narrativa livre (versão do cliente)').fill('O inquilino deixou de pagar três aluguéis.');
    await abas.getByRole('tab', { name: 'Consulta IA' }).click();
    await page.getByLabel('Resultado desejado').selectOption('Petição inicial');
    await expect(page.getByText('Nenhuma IA configurada. Peça à Qualidata para cadastrar a chave.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Consultar IA' })).toBeDisabled();

    // Salvar com referência.
    await page.getByRole('button', { name: 'Salvar consulta' }).click();
    const salvar = page.getByRole('dialog', { name: 'Salvar consulta' });
    await salvar.getByLabel('Referência').fill(referencia);
    await salvar.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByText(`Consulta "${referencia}" salva.`)).toBeVisible();

    // Apagar os campos e recuperar a consulta.
    await page.getByRole('button', { name: 'Apagar campos' }).click();
    await expect(page.getByLabel('Posição processual')).toHaveValue('');
    await page.getByRole('button', { name: 'Recuperar consulta' }).click();
    const recuperar = page.getByRole('dialog', { name: 'Recuperar consulta' });
    await recuperar.getByRole('button', { name: `Recuperar ${referencia}` }).click();
    await expect(page.getByText(`Consulta "${referencia}" recuperada.`)).toBeVisible();
    await expect(page.getByLabel('Grau de urgência')).toHaveValue('Alta');
    await abas.getByRole('tab', { name: 'Fatos' }).click();
    await expect(page.getByLabel('Narrativa livre (versão do cliente)')).toHaveValue('O inquilino deixou de pagar três aluguéis.');

    // Excluir.
    await page.getByRole('button', { name: 'Recuperar consulta' }).click();
    await recuperar.getByRole('button', { name: `Excluir ${referencia}` }).click();
    await recuperar.getByRole('button', { name: 'Sim' }).click();
    await expect(recuperar.getByText(referencia)).toHaveCount(0);
  });
});
