import { test, expect } from '@playwright/test';
import { auth, tokenDaApi } from './helpers';

/**
 * Arquivos enviados (documentos de tarefa) só saem pela API com login e do próprio cliente.
 * Antes ficavam abertos em /uploads/... para qualquer pessoa.
 */
test.describe('Arquivos enviados ficam protegidos', () => {
  test('documento de tarefa: baixa com login, não abre sem login nem por outro cliente', async ({ request }) => {
    const token = await tokenDaApi(request, 'completo');
    const tarefa = await request.post('/api/v1/administrativo/tarefas', {
      headers: auth(token),
      data: { titulo: `E2E arquivo ${Date.now()}`, descricao: 'teste de arquivo protegido' },
    });
    expect(tarefa.ok()).toBeTruthy();
    const tarefaId = (await tarefa.json()).data.id as number;

    const envio = await request.post(`/api/v1/administrativo/tarefas/${tarefaId}/documentos`, {
      headers: auth(token),
      multipart: {
        tipoDocumento: 'Contrato',
        arquivo: { name: 'contrato.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 teste') },
      },
    });
    expect(envio.ok()).toBeTruthy();
    const doc = (await envio.json()).data as { id: number; arquivoPath: string };
    expect(doc.arquivoPath).toMatch(/^\/uploads\/tarefas\/[0-9a-f-]{36}\.pdf$/);

    // Com login: baixa
    const ok = await request.get(`/api/v1/administrativo/tarefas-documentos/${doc.id}/arquivo`, { headers: auth(token) });
    expect(ok.status()).toBe(200);
    expect((await ok.body()).toString()).toContain('%PDF');

    // Sem login: não
    expect((await request.get(`/api/v1/administrativo/tarefas-documentos/${doc.id}/arquivo`)).status()).toBe(401);
    // Pelo caminho antigo, aberto: o arquivo não sai mais (no máximo a página do sistema)
    expect((await (await request.get(doc.arquivoPath)).body()).toString()).not.toContain('%PDF');

    // Outro cliente: não
    const outro = await tokenDaApi(request, 'juridico');
    const r = await request.get(`/api/v1/administrativo/tarefas-documentos/${doc.id}/arquivo`, { headers: auth(outro) });
    expect([403, 404]).toContain(r.status());

    // Arquivo HTML (que poderia roubar a sessão de quem abre) é recusado
    const html = await request.post(`/api/v1/administrativo/tarefas/${tarefaId}/documentos`, {
      headers: auth(token),
      multipart: { arquivo: { name: 'x.html', mimeType: 'text/html', buffer: Buffer.from('<script>1</script>') } },
    });
    expect(html.status()).toBe(400);
  });
});
