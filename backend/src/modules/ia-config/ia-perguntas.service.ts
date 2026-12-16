/*
 * Perguntas às IAs (ChatGPT, Google Gemini e Claude) usadas pelas telas dos módulos, como
 * a Anamnese Jurídica. As chaves são as que a Qualidata cadastra no menu Inteligência
 * Artificial (tabela ia_configs do banco central): o cliente não cadastra nada.
 * A pessoa escolhe a IA a cada pergunta; só aparecem as que têm chave cadastrada.
 * Nunca registre em log a chave, a pergunta ou a resposta (dados de clientes).
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Anthropic from '@anthropic-ai/sdk';
import { TenantContext } from 'src/common/tenant';
import { IaConfigEntity } from './entities/ia-config.entity';

export const PROVEDORES_IA = ['chatgpt', 'gemini', 'claude'] as const;
export type ProvedorIa = (typeof PROVEDORES_IA)[number];
export const NOMES_PROVEDOR: Record<ProvedorIa, string> = {
  chatgpt: 'ChatGPT (OpenAI)',
  gemini: 'Google Gemini',
  claude: 'Claude (Anthropic)',
};

/** Modelos: ChatGPT e Gemini podem ser trocados pelas variáveis de ambiente. */
const MODELO_CHATGPT = process.env.IA_MODELO_CHATGPT || 'gpt-5';
const MODELO_GEMINI = process.env.IA_MODELO_GEMINI || 'gemini-flash-latest';
const MODELO_CLAUDE = 'claude-opus-5-5';
/** Peças longas (petições) levam alguns minutos. */
const TEMPO_LIMITE = 5 * 60_000;

const falha = (ia: string, detalhe: string) =>
  new BadRequestException(`${ia} não respondeu: ${detalhe}`);

@Injectable()
export class IaPerguntasService {
  constructor(
    @InjectRepository(IaConfigEntity)
    private readonly repo: Repository<IaConfigEntity>,
  ) {}

  private chaves(): Promise<Map<string, string>> {
    return TenantContext.runCentral(async () => {
      const linhas = await this.repo.find({ select: ['provider', 'token'] });
      return new Map(
        linhas.filter((l) => l.token).map((l) => [l.provider, l.token]),
      );
    });
  }

  /** IAs com chave cadastrada, na ordem ChatGPT, Gemini, Claude. */
  async disponiveis() {
    const chaves = await this.chaves();
    return PROVEDORES_IA.filter((p) => chaves.has(p)).map((p) => ({
      provedor: p,
      nome: NOMES_PROVEDOR[p],
    }));
  }

  /** Envia a pergunta e devolve o texto da resposta. */
  async perguntar(
    provedor: ProvedorIa,
    sistema: string,
    pergunta: string,
  ): Promise<string> {
    const chave = (await this.chaves()).get(provedor);
    if (!chave)
      throw new BadRequestException(
        `${NOMES_PROVEDOR[provedor]} não está configurado. Peça à Qualidata para cadastrar a chave.`,
      );
    const resposta =
      provedor === 'claude'
        ? await this.claude(chave, sistema, pergunta)
        : provedor === 'gemini'
          ? await this.gemini(chave, sistema, pergunta)
          : await this.chatgpt(chave, sistema, pergunta);
    if (!resposta.trim())
      throw falha(NOMES_PROVEDOR[provedor], 'resposta vazia.');
    return resposta.trim();
  }

  private async claude(chave: string, sistema: string, pergunta: string) {
    const ia = NOMES_PROVEDOR.claude;
    const client = new Anthropic({ apiKey: chave, timeout: TEMPO_LIMITE });
    try {
      // Streaming: respostas longas não estouram o tempo da requisição.
      const msg = await client.beta.messages
        .stream({
          model: MODELO_CLAUDE,
          max_tokens: 32000,
          output_config: { effort: 'medium' },
          // Se o modelo recusar por segurança, a API tenta outro modelo na mesma chamada.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: sistema,
          messages: [{ role: 'user', content: pergunta }],
        })
        .finalMessage();
      if (msg.stop_reason === 'refusal')
        throw falha(ia, 'o pedido foi recusado pela IA. Reformule o pedido.');
      const texto = msg.content
        .map((b) => (b.type === 'text' ? b.text : ''))
        .join('');
      return msg.stop_reason === 'max_tokens'
        ? `${texto}\n\n[Resposta interrompida: limite de tamanho atingido.]`
        : texto;
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      if (e instanceof Anthropic.AuthenticationError)
        throw falha(ia, 'chave inválida.');
      if (e instanceof Anthropic.RateLimitError)
        throw falha(ia, 'limite de uso atingido. Tente de novo mais tarde.');
      if (e instanceof Anthropic.APIConnectionTimeoutError)
        throw falha(ia, 'tempo esgotado.');
      if (e instanceof Anthropic.APIError)
        throw falha(ia, `erro ${e.status ?? ''}`.trim() + '.');
      throw e;
    }
  }

  private async chatgpt(chave: string, sistema: string, pergunta: string) {
    const json = await this.postar(
      NOMES_PROVEDOR.chatgpt,
      'https://api.openai.com/v1/chat/completions',
      { Authorization: `Bearer ${chave}` },
      {
        model: MODELO_CHATGPT,
        messages: [
          { role: 'system', content: sistema },
          { role: 'user', content: pergunta },
        ],
      },
    );
    const r = json as { choices?: { message?: { content?: string } }[] };
    return r.choices?.[0]?.message?.content ?? '';
  }

  private async gemini(chave: string, sistema: string, pergunta: string) {
    const json = await this.postar(
      NOMES_PROVEDOR.gemini,
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_GEMINI}:generateContent`,
      // A chave vai no cabeçalho (na URL ela apareceria em logs).
      { 'x-goog-api-key': chave },
      {
        systemInstruction: { parts: [{ text: sistema }] },
        contents: [{ role: 'user', parts: [{ text: pergunta }] }],
      },
    );
    const r = json as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return (r.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? '')
      .join('');
  }

  private async postar(
    ia: string,
    url: string,
    cabecalhos: Record<string, string>,
    corpo: object,
  ): Promise<unknown> {
    let resp: Response;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...cabecalhos },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(TEMPO_LIMITE),
      });
    } catch {
      throw falha(ia, 'sem conexão ou tempo esgotado.');
    }
    if (resp.status === 401 || resp.status === 403)
      throw falha(ia, 'chave inválida.');
    if (resp.status === 429)
      throw falha(ia, 'limite de uso atingido. Tente de novo mais tarde.');
    if (!resp.ok) throw falha(ia, `erro ${resp.status}.`);
    return resp.json();
  }
}
