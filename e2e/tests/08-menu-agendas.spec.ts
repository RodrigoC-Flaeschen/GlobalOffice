import { test, expect } from '@playwright/test';
import { auth, tokenDaApi } from './helpers';

/**
 * Administrativo > Agendas deve ter só os 3 itens definidos na configuração do
 * Menu do Sistema que veio na versão enviada pela Qualidata (migration 080).
 */
test('Administrativo > Agendas mostra só os 3 itens configurados', async ({ request }) => {
  const token = await tokenDaApi(request, 'completo');
  const res = await request.get('/api/v1/me/menu', { headers: auth(token) });
  expect(res.ok()).toBeTruthy();
  const itens = (await res.json()).data.items as {
    key: string;
    subGroups?: { label: string; children: { label: string }[] }[];
  }[];
  const adm = itens.find((i) => i.key === 'administrativo');
  const agendas = adm?.subGroups?.find((g) => g.label === 'Agendas');
  expect(agendas?.children.map((c) => c.label)).toEqual([
    'Agenda do Atendimento',
    'Agenda',
    'Registro de Eventos',
  ]);
});
