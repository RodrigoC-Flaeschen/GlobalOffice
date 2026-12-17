/*
 * Reforma tributária (IBS/CBS) na NFS-e: códigos do leiaute nacional da DPS
 * (Nota Técnica 004 do Comitê Gestor da NFS-e) usados na configuração da NFS-e
 * e no cadastro de pessoas. Ficam aqui para a tela, a API e a futura emissão
 * usarem a mesma lista.
 */

/** finNFSe — finalidade da emissão. */
export const FINALIDADES_NFSE = {
  0: 'NFS-e regular',
  1: 'NFS-e de crédito',
  2: 'NFS-e de débito',
} as const;

/** regApTribSN — como a empresa do Simples Nacional apura os tributos. */
export const REGIMES_APURACAO_SN = {
  1: 'Tributos federais e municipal pelo Simples Nacional',
  2: 'Tributos federais pelo Simples Nacional e ISS pela NFS-e',
  3: 'Tributos federais e municipal pela NFS-e (fora do Simples)',
} as const;

/** tpOper — operação com ente governamental (quando paga e quando presta). */
export const OPERACOES_ENTE_GOV = {
  1: 'Fornecimento com pagamento posterior',
  2: 'Recebimento do pagamento com fornecimento já realizado',
  3: 'Fornecimento com pagamento já realizado',
  4: 'Recebimento do pagamento com fornecimento posterior',
  5: 'Fornecimento e recebimento do pagamento ao mesmo tempo',
} as const;

/** tpEnteGov — tipo de ente governamental. 9 exige a descrição. */
export const ENTES_GOVERNAMENTAIS = {
  1: 'União',
  2: 'Estado',
  3: 'Distrito Federal',
  4: 'Município',
  9: 'Outro',
} as const;
export const ENTE_GOV_OUTRO = 9;

/** indDest — quem é o destinatário do serviço. */
export const DESTINATARIOS_SERVICO = {
  0: 'O próprio tomador',
  1: 'Outra pessoa, diferente do tomador e do adquirente',
  2: 'O adquirente, diferente do tomador',
  3: 'O tomador, diferente do adquirente',
  4: 'Tomador, adquirente e destinatário são pessoas diferentes',
} as const;

const valido = (lista: object, v: number | null | undefined) =>
  v === null || v === undefined || Object.keys(lista).includes(String(v));

export interface ReformaPessoa {
  operacaoEnteGov?: number | null;
  enteGov?: number | null;
  enteGovDescricao?: string | null;
  destinatarioServico?: number | null;
}

/** Erros dos campos da reforma no cadastro de pessoas (lista vazia = tudo certo). */
export function errosReformaPessoa(p: ReformaPessoa): string[] {
  const erros: string[] = [];
  if (!valido(OPERACOES_ENTE_GOV, p.operacaoEnteGov))
    erros.push('Operação com ente governamental inválida.');
  if (!valido(ENTES_GOVERNAMENTAIS, p.enteGov))
    erros.push('Ente governamental inválido.');
  if (!valido(DESTINATARIOS_SERVICO, p.destinatarioServico))
    erros.push('Destinatário do serviço inválido.');
  const temOperacao = p.operacaoEnteGov != null;
  const temEnte = p.enteGov != null;
  if (temOperacao && !temEnte)
    erros.push('Informe o ente governamental da operação.');
  if (temEnte && !temOperacao)
    erros.push('Informe o tipo de operação com o ente governamental.');
  if (Number(p.enteGov) === ENTE_GOV_OUTRO && !p.enteGovDescricao?.trim()) {
    erros.push('Descreva o ente governamental.');
  }
  return erros;
}

export interface ReformaConfigNfse {
  finalidade?: number | null;
  regimeApuracaoSn?: number | null;
  percentualTributosSn?: number | string | null;
}

/** Erros do bloco IBS/CBS da configuração de NFS-e. `simples` = empresa optante do Simples Nacional. */
export function errosReformaConfigNfse(
  c: ReformaConfigNfse,
  simples: boolean,
): string[] {
  const erros: string[] = [];
  if (!valido(FINALIDADES_NFSE, c.finalidade))
    erros.push('Finalidade da emissão inválida.');
  if (!valido(REGIMES_APURACAO_SN, c.regimeApuracaoSn))
    erros.push('Regime de apuração do Simples Nacional inválido.');
  const pct = c.percentualTributosSn;
  if (pct !== null && pct !== undefined && pct !== '') {
    const n = Number(pct);
    if (!Number.isFinite(n) || n < 0 || n > 100)
      erros.push(
        'O percentual de tributos do Simples deve ficar entre 0 e 100.',
      );
  }
  if (simples && c.regimeApuracaoSn == null) {
    erros.push('Empresa do Simples Nacional: informe o regime de apuração.');
  }
  if (
    !simples &&
    (c.regimeApuracaoSn != null ||
      (pct !== null && pct !== undefined && pct !== ''))
  ) {
    erros.push(
      'Regime de apuração e percentual do Simples só valem para empresa do Simples Nacional.',
    );
  }
  return erros;
}

/** A empresa é do Simples Nacional? (campo `regime_tributacao` do cadastro de empresas) */
export function empresaDoSimples(
  regimeTributacao: string | null | undefined,
): boolean {
  return /simples/i.test(regimeTributacao ?? '');
}
