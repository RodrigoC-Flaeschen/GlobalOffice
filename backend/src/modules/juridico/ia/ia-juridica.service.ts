/*
 * IA no dia a dia do Jurídico (recurso anamnese_ia): análise de uma publicação,
 * situação de um processo e prazos sugeridos a partir de uma publicação.
 * A pessoa escolhe a IA a cada pergunta; as chaves são as cadastradas pela Qualidata.
 * Nada do que vai ou volta da IA é gravado em log.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  IaPerguntasService,
  type ProvedorIa,
} from 'src/modules/ia-config/ia-perguntas.service';
import { consultar } from '../consultar';
import { PublicacaoEntity } from '../diarios/diarios.entity';
import { PublicacoesService } from '../diarios/publicacoes.service';
import {
  calendarioForense,
  somarDias,
  somarDiasUteis,
  type EventoCalendario,
} from '../prazos/dias-uteis';
import {
  PERGUNTA_PADRAO_PUBLICACAO,
  SISTEMA_PRAZOS,
  SISTEMA_PUBLICACAO,
  SISTEMA_SITUACAO,
  lerPrazos,
  textoProcesso,
  textoPublicacao,
  type ProcessoParaIa,
} from './textos';

const HOJE = `to_char((now() AT TIME ZONE 'America/Sao_Paulo')::date, 'YYYY-MM-DD')`;

@Injectable()
export class IaJuridicaService {
  constructor(
    @InjectRepository(PublicacaoEntity)
    private readonly repo: Repository<PublicacaoEntity>,
    private readonly ia: IaPerguntasService,
    private readonly publicacoes: PublicacoesService,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  /** Pergunta livre sobre uma publicação. */
  async analisarPublicacao(
    id: number,
    provedor: ProvedorIa,
    pergunta?: string,
  ) {
    const p = await this.publicacoes.buscar(id);
    const texto = `${textoPublicacao(p)}\n\n# Pergunta\n${pergunta?.trim() || PERGUNTA_PADRAO_PUBLICACAO}`;
    const resposta = await this.ia.perguntar(
      provedor,
      SISTEMA_PUBLICACAO,
      texto,
    );
    return { resposta };
  }

  /**
   * Prazos que a publicação abre, sugeridos pela IA, com o prazo fatal já calculado
   * pelo calendário do cliente (feriados e recesso). Só com a opção ligada nas
   * Configurações dos diários.
   */
  async sugerirPrazos(id: number, provedor: ProvedorIa) {
    const [config] = await consultar<{ iaPrazos: boolean }>(
      this.m,
      `SELECT ia_prazos AS "iaPrazos" FROM jur_diarios_config WHERE id = 1`,
    );
    if (!config?.iaPrazos)
      throw new BadRequestException(
        'A sugestão de prazos pela IA está desligada. Ligue em Jurídico › Diários › Configurações.',
      );
    const p = await this.publicacoes.buscar(id);
    const resposta = await this.ia.perguntar(
      provedor,
      SISTEMA_PRAZOS,
      textoPublicacao(p),
    );
    const prazos = lerPrazos(resposta);
    if (prazos === null)
      throw new BadRequestException(
        'A IA não devolveu os prazos no formato esperado. Tente de novo ou escolha outra IA.',
      );
    const eventos = await consultar<EventoCalendario>(
      this.m,
      `SELECT dia, evento FROM eventos`,
    );
    const ehUtil = calendarioForense(eventos);
    const dataInicial = p.dataPublicacao;
    return {
      dataInicial,
      prazos: prazos.map((z) => ({
        ...z,
        prazoFatal:
          z.contagem === 'uteis'
            ? somarDiasUteis(dataInicial, z.dias, ehUtil)
            : somarDiasUteis(somarDias(dataInicial, z.dias), 0, ehUtil),
      })),
    };
  }

  /** Resumo da situação do processo: cadastro, últimos andamentos, publicações e prazos. */
  async situacaoProcesso(id: number, provedor: ProvedorIa) {
    const [p] = await consultar<
      Omit<ProcessoParaIa, 'andamentos' | 'publicacoes' | 'prazos'> & {
        hoje: string;
      }
    >(
      this.m,
      `SELECT p.pasta, p.numero, p.tipo, a.descricao AS acao, mt.descricao AS materia,
              s.descricao AS situacao, f.descricao AS foro, p.uf, p.objeto,
              (SELECT pe.nome FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
                WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.principal LIMIT 1) AS cliente,
              (SELECT pe.nome FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
                WHERE x.processo_id = p.id AND x.polo = 'contraria' AND x.principal LIMIT 1) AS adverso,
              to_char(p.data_ajuizamento, 'YYYY-MM-DD') AS "dataAjuizamento",
              to_char(p.data_transito_julgado, 'YYYY-MM-DD') AS "dataTransitoJulgado",
              to_char(p.data_encerramento, 'YYYY-MM-DD') AS "dataEncerramento",
              p.valor_causa::text AS "valorCausa", ${HOJE} AS hoje
         FROM jur_processos p
         LEFT JOIN tabelas_itens a ON a.id = p.acao_id
         LEFT JOIN tabelas_itens mt ON mt.id = p.materia_id
         LEFT JOIN tabelas_itens s ON s.id = p.situacao_id
         LEFT JOIN jur_foros f ON f.id = p.foro_id
        WHERE p.id = $1 AND p.deleted_at IS NULL`,
      [id],
    );
    if (!p) throw new NotFoundException('Processo não encontrado');
    const [andamentos, publicacoes, prazos] = await Promise.all([
      consultar<ProcessoParaIa['andamentos'][number]>(
        this.m,
        `SELECT to_char(data, 'YYYY-MM-DD') AS data, andamento, despacho
           FROM jur_andamentos WHERE processo_id = $1 AND deleted_at IS NULL
          ORDER BY data DESC, id DESC LIMIT 20`,
        [id],
      ),
      consultar<ProcessoParaIa['publicacoes'][number]>(
        this.m,
        `SELECT to_char(data_publicacao, 'YYYY-MM-DD') AS data, left(conteudo, 2000) AS texto
           FROM jur_publicacoes WHERE processo_id = $1 AND deleted_at IS NULL
          ORDER BY data_publicacao DESC, id DESC LIMIT 5`,
        [id],
      ),
      consultar<ProcessoParaIa['prazos'][number]>(
        this.m,
        `SELECT to_char(z.prazo_fatal, 'YYYY-MM-DD') AS "prazoFatal",
                c.descricao AS compromisso, z.detalhamento
           FROM jur_prazos z LEFT JOIN tabelas_itens c ON c.id = z.compromisso_id
          WHERE z.processo_id = $1 AND z.deleted_at IS NULL AND z.cumprido_em IS NULL
          ORDER BY z.prazo_fatal LIMIT 20`,
        [id],
      ),
    ]);
    const { hoje, ...processo } = p;
    const resposta = await this.ia.perguntar(
      provedor,
      SISTEMA_SITUACAO,
      textoProcesso({ ...processo, andamentos, publicacoes, prazos }, hoje),
    );
    return { resposta };
  }
}
