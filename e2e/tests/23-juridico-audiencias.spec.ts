import { test, expect } from '@playwright/test';
import { auth, loginPelaTela, tokenDaApi } from './helpers';

/**
 * Jurídico, etapa 4: audiências e prepostos.
 * Cria pela API um processo com cliente e um tipo de audiência (marca única), faz o
 * fluxo pela tela e apaga tudo no fim.
 */
const marca = `E2E${Date.now().toString(36)}`;
const pasta = `AU${Date.now().toString(36).slice(-6)}`;

/** CPF válido e aleatório (o cadastro não aceita CPF repetido). */
const cpfAleatorio = () => {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const dv = (base: number[]) => {
    const soma = base.reduce((s, d, i) => s + d * (base.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n));
  n.push(dv(n));
  return n.join('');
};

/** Hoje (AAAA-MM-DD) e daqui a n dias, como o navegador vê. */
const dia = (n = 0) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const br = (iso: string) => iso.split('-').reverse().join('/');

test.describe('Jurídico: audiências', () => {
  test('cadastra preposto, registra audiência com testemunhas e prazo, confirma e consulta', async ({ page, request }) => {
    const token = await tokenDaApi(request, 'juridico');
    const h = { headers: auth(token) };
    const criar = async (url: string, data: unknown) => {
      const r = await request.post(url, { ...h, data });
      expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
      return (await r.json()).data;
    };
    const cliente = await criar('/api/v1/pessoas', { tipo: 'pf', nome: `Cliente ${marca}` });
    const processo = await criar('/api/v1/juridico/processos', { pasta, tipo: 'judicial' });
    await criar(`/api/v1/juridico/processos/${processo.id}/partes`, { polo: 'cliente', pessoaId: cliente.id });
    const tipo = await criar('/api/v1/tabelas/tipos-audiencia', { descricao: `Conciliação ${marca}` });
    const cpf = cpfAleatorio();
    const preposto = `Preposto ${marca}`;

    await loginPelaTela(page, 'juridico');
    await expect(page).toHaveURL(/\/dashboard/);

    // Cadastro de Prepostos: CPF conferido na tela.
    await page.goto('/juridico/audiencias/prepostos');
    await expect(page.getByRole('heading', { name: 'Cadastro de Prepostos' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo' }).click();
    const janelaPreposto = page.getByRole('dialog');
    await janelaPreposto.getByLabel('Nome').fill(preposto);
    await janelaPreposto.getByLabel('CPF').fill('11111111111');
    await janelaPreposto.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('CPF inválido. Confira os números.')).toBeVisible();
    await janelaPreposto.getByLabel('CPF').fill(cpf);
    await janelaPreposto.getByLabel('Celular').fill('11988887777');
    await janelaPreposto.getByLabel('E-mail').fill('preposto@exemplo.com');
    await janelaPreposto.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Preposto cadastrado.')).toBeVisible();
    const linhaPreposto = page.locator('tbody tr', { hasText: preposto });
    await expect(linhaPreposto).toContainText(`${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`);
    await expect(linhaPreposto).toContainText('(11) 98888-7777');

    // Registro: atalho na lista de processos.
    await page.goto(`/juridico/processos/cadastro?busca=${pasta}`);
    await page.getByRole('button', { name: `Audiências do processo ${pasta}` }).click();
    await expect(page.getByRole('heading', { name: 'Registro de Audiências' })).toBeVisible();
    await page.getByRole('button', { name: 'Nova', exact: true }).click();
    await expect(page.getByRole('heading', { name: `Nova audiência · ${pasta}` })).toBeVisible();
    const janela = page.getByRole('dialog');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(janela.getByText('Informe a data da audiência.')).toBeVisible();
    await expect(janela.getByText('Escolha o tipo de audiência.')).toBeVisible();
    await janela.getByLabel('Data da audiência', { exact: true }).fill(dia(10));
    await janela.getByLabel('Horário', { exact: true }).fill('14:30');
    await janela.getByLabel('Data do AR').fill(dia(-2));
    await janela.getByLabel('Tipo de audiência', { exact: true }).selectOption({ label: `Conciliação ${marca}` });
    await janela.getByLabel('Preposto', { exact: true }).selectOption({ label: preposto });
    await janela.getByRole('button', { name: 'Adicionar testemunha' }).click();
    await janela.getByLabel('Nome da testemunha 1').fill('Testemunha Um');
    await janela.getByRole('button', { name: 'Adicionar testemunha' }).click();
    await janela.getByLabel('Nome da testemunha 2').fill('Testemunha Dois');
    await janela.getByLabel('Providências').fill(`Levar documentos ${marca}`);
    await janela.getByLabel(/Lançar prazo na data da audiência/).check();
    // Confirmação só a partir do dia da audiência.
    await expect(janela.getByLabel('Realizada por')).toBeDisabled();
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Audiência registrada.')).toBeVisible();
    const linha = page.locator('tbody tr', { hasText: `Conciliação ${marca}` });
    await expect(linha).toContainText(`${br(dia(10))} 14:30`);
    await expect(linha).toContainText(br(dia(-2)));
    await expect(linha).toContainText(preposto);
    await expect(linha).toContainText('A realizar');

    // O prazo lançado aparece em Prazos.
    await page.goto(`/juridico/prazos/cadastro?processoId=${processo.id}`);
    await expect(page.locator('tbody tr', { hasText: `Audiência: Conciliação ${marca}` })).toContainText(`${br(dia(10))} 14:30`);

    // Alterar: tira uma testemunha e muda para ontem (para confirmar).
    await page.goto(`/juridico/audiencias/registro?processoId=${processo.id}&situacao=todas`);
    await linha.getByRole('button', { name: /^Editar audiência/ }).click();
    await expect(janela.getByLabel('Nome da testemunha 2')).toHaveValue('Testemunha Dois');
    await janela.getByRole('button', { name: 'Remover testemunha 1' }).click();
    await janela.getByLabel('Data da audiência', { exact: true }).fill(dia(-1));
    await janela.getByLabel('Data do AR').fill(dia(-3));
    await janela.getByLabel('Realizada por').selectOption({ index: 1 });
    await janela.getByLabel('Relatório').fill('Acordo não aceito.');
    await janela.getByRole('button', { name: 'Gravar' }).click();
    await expect(page.getByText('Audiência alterada.')).toBeVisible();
    await expect(linha).toContainText('Realizada');

    // Consulta: filtros, detalhe e Imprimir.
    await page.goto(`/juridico/audiencias/consulta?prepostoId=&situacao=realizadas&busca=${pasta}`);
    await expect(page.getByRole('heading', { name: 'Consulta Audiências' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
    await page.getByLabel('Preposto', { exact: true }).selectOption({ label: preposto });
    await linha.getByRole('button', { name: /^Ver audiência/ }).click();
    const detalhe = page.getByRole('dialog');
    await expect(detalhe).toContainText('Testemunha Dois');
    await expect(detalhe).not.toContainText('Testemunha Um');
    await expect(detalhe).toContainText('Acordo não aceito.');
    await detalhe.getByRole('button', { name: 'Fechar' }).last().click();

    // Excluir a audiência exclui o prazo que ela lançou.
    await page.goto(`/juridico/audiencias/registro?processoId=${processo.id}&situacao=todas`);
    await linha.getByRole('button', { name: /^Excluir audiência/ }).click();
    await expect(page.getByText('O prazo lançado para ela também será excluído.')).toBeVisible();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.getByText('Audiência excluída.')).toBeVisible();
    const prazos = await request.get(`/api/v1/juridico/prazos?processoId=${processo.id}&situacao=todos`, h);
    expect((await prazos.json()).data.pagination.total).toBe(0);

    // Limpeza.
    const lista = await request.get(`/api/v1/juridico/prepostos?busca=${encodeURIComponent(preposto)}`, h);
    for (const p of (await lista.json()).data.data) await request.delete(`/api/v1/juridico/prepostos/${p.id}`, h);
    await request.delete(`/api/v1/juridico/processos/${processo.id}`, h);
    await request.delete(`/api/v1/tabelas/tipos-audiencia/${tipo.id}`, h);
  });
});
