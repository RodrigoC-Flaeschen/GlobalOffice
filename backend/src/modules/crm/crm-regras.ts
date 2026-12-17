/*
 * CRM (Administrativo, módulo exclusivo): regras puras, sem banco.
 * - Indicadores do funil (em andamento, novos, contratados e perdidos no mês, conversão,
 *   contatos vencidos e para hoje).
 * - Texto da mensagem padrão com os dados do lead.
 * - Número de WhatsApp no formato internacional.
 */
import { BadRequestException } from '@nestjs/common';

/** Como o estágio encerra o lead: ainda no funil, contratado ou perdido. */
export type Fechamento = 'contratado' | 'perdido' | null;

/** Estágios com que o funil começa (os mesmos do sistema antigo). */
export const ESTAGIOS_PADRAO: {
  nome: string;
  cor: string;
  fechamento: Fechamento;
}[] = [
  { nome: 'Novo', cor: '#64748b', fechamento: null },
  { nome: 'Em contato', cor: '#0ea5e9', fechamento: null },
  { nome: 'Reunião agendada', cor: '#6366f1', fechamento: null },
  { nome: 'Proposta enviada', cor: '#8b5cf6', fechamento: null },
  { nome: 'Negociação', cor: '#f59e0b', fechamento: null },
  { nome: 'Aguardando retorno', cor: '#14b8a6', fechamento: null },
  { nome: 'Contratado', cor: '#16a34a', fechamento: 'contratado' },
  { nome: 'Perdido', cor: '#dc2626', fechamento: 'perdido' },
];

export const ORIGENS = [
  'Indicação de cliente',
  'Indicação de parceiro',
  'Site',
  'Google',
  'Instagram',
  'Facebook',
  'LinkedIn',
  'WhatsApp',
  'Telefone',
  'E-mail',
  'Evento ou palestra',
  'Anúncio',
  'Outro',
] as const;

export const MOTIVOS_PERDA = [
  'Achou caro (honorários)',
  'Fechou com outro escritório',
  'Desistiu de entrar com a ação',
  'Não respondeu mais',
  'Caso sem viabilidade',
  'Fora da área de atuação',
  'Outro',
] as const;

export const TIPOS_CONTATO = [
  'anotacao',
  'ligacao',
  'whatsapp',
  'email',
  'reuniao',
] as const;
export type TipoContato = (typeof TIPOS_CONTATO)[number];

export interface LeadResumo {
  /** AAAA-MM-DD de quando o lead entrou. */
  criadoEm: string;
  fechamento: Fechamento;
  /** AAAA-MM-DD de quando foi contratado ou perdido. */
  fechadoEm: string | null;
  /** AAAA-MM-DD do próximo contato combinado. */
  proximoContato: string | null;
  /** Já virou cadastro de cliente (pessoa)? */
  convertido?: boolean;
}

export interface Indicadores {
  emAndamento: number;
  novosNoMes: number;
  contratadosNoMes: number;
  /** Dos contratados no mês, quantos já viraram cadastro de cliente. */
  convertidosNoMes: number;
  perdidosNoMes: number;
  /** % dos fechados no mês que viraram contrato (sem fechados, 0). */
  conversao: number;
  contatosVencidos: number;
  contatosHoje: number;
}

/** Indicadores do mês de `hoje` (AAAA-MM-DD). */
export function indicadores(leads: LeadResumo[], hoje: string): Indicadores {
  const mes = hoje.slice(0, 7);
  const abertos = leads.filter((l) => !l.fechamento);
  const fechadosNoMes = (f: Fechamento) =>
    leads.filter((l) => l.fechamento === f && l.fechadoEm?.slice(0, 7) === mes);
  const contratadosMes = fechadosNoMes('contratado');
  const contratados = contratadosMes.length;
  const perdidos = fechadosNoMes('perdido').length;
  const fechados = contratados + perdidos;
  return {
    emAndamento: abertos.length,
    novosNoMes: leads.filter((l) => l.criadoEm.slice(0, 7) === mes).length,
    contratadosNoMes: contratados,
    convertidosNoMes: contratadosMes.filter((l) => l.convertido).length,
    perdidosNoMes: perdidos,
    conversao: fechados ? Math.round((contratados / fechados) * 1000) / 10 : 0,
    contatosVencidos: abertos.filter(
      (l) => l.proximoContato && l.proximoContato < hoje,
    ).length,
    contatosHoje: abertos.filter((l) => l.proximoContato === hoje).length,
  };
}

export interface DadosMensagem {
  nome: string;
  responsavel?: string | null;
  escritorio?: string | null;
}

/**
 * Troca os campos da mensagem padrão: {nome}, {primeiro_nome}, {responsavel} e
 * {escritorio}. Campo sem valor vira texto vazio; o que não é campo fica como está.
 */
export function montarMensagem(texto: string, dados: DadosMensagem): string {
  const primeiro = dados.nome.trim().split(/\s+/)[0] ?? '';
  const valores: Record<string, string> = {
    nome: dados.nome.trim(),
    primeiro_nome: primeiro,
    responsavel: dados.responsavel?.trim() ?? '',
    escritorio: dados.escritorio?.trim() ?? '',
  };
  return texto.replace(/\{(\w+)\}/g, (campo, chave: string) =>
    chave in valores ? valores[chave] : campo,
  );
}

/** Celular brasileiro para o WhatsApp: só números, com o 55 na frente. Inválido → null. */
export function numeroWhatsapp(
  celular: string | null | undefined,
): string | null {
  const d = (celular ?? '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d;
  return null;
}

/** E-mail com formato aceitável para envio. */
export const emailValido = (email: string | null | undefined): boolean =>
  !!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

/**
 * O funil precisa de ao menos um estágio ativo de andamento, um de contratado e um de
 * perdido (para onde vão o lead novo, o convertido e o perdido).
 */
export function conferirEstagiosMinimos(
  estagios: { ativo: boolean; fechamento: Fechamento }[],
): void {
  const ativos = estagios.filter((e) => e.ativo);
  const falta = [
    !ativos.some((e) => !e.fechamento) && 'um estágio de andamento',
    !ativos.some((e) => e.fechamento === 'contratado') && 'um de contratado',
    !ativos.some((e) => e.fechamento === 'perdido') && 'um de perdido',
  ].filter(Boolean);
  if (falta.length) {
    throw new BadRequestException(
      `O funil precisa de pelo menos ${falta.join(', ')} ativo.`,
    );
  }
}
