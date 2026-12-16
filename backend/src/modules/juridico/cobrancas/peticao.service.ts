/*
 * Gerar petição (Jurídico › Cobranças/Execuções): escolhe um documento padronizado do
 * Editor de Documentos (Administrativo), preenche com os dados do cliente, do processo,
 * do devedor e do acordo, e guarda o documento pronto em Documentos Registrados.
 * Os modelos e os documentos são do Administrativo e chegam pelo AdministrativoService.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdministrativoService } from 'src/modules/administrativo/administrativo.service';
import { consultar } from '../consultar';
import { DevedorEntity } from './devedor.entity';
import {
  dataBr,
  dataExtenso,
  dinheiro,
  enderecoEmLinha,
  preencherModelo,
  tabelaHtml,
  valorEExtenso,
} from './peticao';
import { GerarPeticaoDto, SalvarPeticaoDto } from './dto/peticao.dto';

interface Pessoa {
  nome: string;
  cpf_cnpj: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  email: string | null;
  telefone: string | null;
}
const CAMPOS_PESSOA = `nome, cpf_cnpj, endereco, numero, complemento, bairro, cidade, uf, cep, email, telefone`;

@Injectable()
export class PeticaoService {
  constructor(
    @InjectRepository(DevedorEntity)
    private readonly devedores: Repository<DevedorEntity>,
    private readonly adm: AdministrativoService,
  ) {}

  private get m() {
    return this.devedores.manager;
  }

  async modelos() {
    const lista = await this.adm.findAllDocTemplates();
    return lista.map((t) => ({ id: t.id, titulo: t.titulo }));
  }

  private async pessoa(id: number | null | undefined) {
    if (!id) return null;
    const [p] = await consultar<Pessoa>(
      this.m,
      `SELECT ${CAMPOS_PESSOA} FROM pessoas WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    return p ?? null;
  }

  async gerar(f: GerarPeticaoDto) {
    const modelo = await this.adm.findOneDocTemplate(f.modeloId);

    // Devedor: traz o credor (cliente) e o processo ajuizado quando não foram escolhidos.
    let devedor: (DevedorEntity & { total: number }) | null = null;
    let dividas: {
      vencimento: string;
      competencia: string | null;
      valor: number;
    }[] = [];
    if (f.devedorId) {
      const d = await this.devedores.findOne({ where: { id: f.devedorId } });
      if (!d) throw new NotFoundException('Devedor não encontrado');
      dividas = await consultar(
        this.m,
        `SELECT to_char(vencimento, 'YYYY-MM-DD') AS vencimento, competencia, valor::float AS valor
           FROM jur_devedor_dividas WHERE devedor_id = $1 ORDER BY vencimento, id`,
        [d.id],
      );
      const total =
        dividas.reduce((s, x) => s + Math.round(x.valor * 100), 0) / 100;
      devedor = Object.assign(d, { total });
    }
    const processoId = f.processoId ?? devedor?.processoId ?? null;
    const [processo] = processoId
      ? await consultar<{
          pasta: string | null;
          numero: string | null;
          objeto: string | null;
          acao: string | null;
          foro: string | null;
          data_ajuizamento: string | null;
          valor_causa: number | null;
          cliente_id: number | null;
          contraria_id: number | null;
        }>(
          this.m,
          `SELECT p.pasta, p.numero, p.objeto, a.descricao AS acao, fo.descricao AS foro,
                  to_char(p.data_ajuizamento, 'YYYY-MM-DD') AS data_ajuizamento,
                  p.valor_causa::float AS valor_causa,
                  (SELECT x.pessoa_id FROM jur_processo_partes x WHERE x.processo_id = p.id
                      AND x.polo = 'cliente' ORDER BY x.principal DESC, x.id LIMIT 1) AS cliente_id,
                  (SELECT x.pessoa_id FROM jur_processo_partes x WHERE x.processo_id = p.id
                      AND x.polo = 'contraria' ORDER BY x.principal DESC, x.id LIMIT 1) AS contraria_id
             FROM jur_processos p
             LEFT JOIN tabelas_itens a ON a.id = p.acao_id
             LEFT JOIN jur_foros fo ON fo.id = p.foro_id
            WHERE p.id = $1 AND p.deleted_at IS NULL`,
          [processoId],
        )
      : [];
    if (processoId && !processo)
      throw new NotFoundException('Processo não encontrado');

    const [cliente, pessoaDevedor] = await Promise.all([
      this.pessoa(f.clienteId ?? devedor?.credorId ?? processo?.cliente_id),
      this.pessoa(devedor?.pessoaId ?? processo?.contraria_id),
    ]);

    let acordo: {
      data: string;
      valor: number;
      parcelas: { numero: number; vencimento: string; valor: number }[];
    } | null = null;
    if (f.acordoId) {
      const [a] = await consultar<{
        data: string;
        valor: number;
        receita_id: number | null;
      }>(
        this.m,
        `SELECT to_char(a.data_registro, 'YYYY-MM-DD') AS data, a.receita_id,
                (coalesce(a.entrada_valor, 0) + coalesce((
                  SELECT sum((p->>'qtd')::numeric * (p->>'valor')::numeric)
                    FROM jsonb_array_elements(a.parcelamentos) p), 0))::float AS valor
           FROM jur_acordos a WHERE a.id = $1 AND a.deleted_at IS NULL`,
        [f.acordoId],
      );
      if (!a) throw new NotFoundException('Acordo não encontrado');
      const parcelas = a.receita_id
        ? await consultar<{
            numero: number;
            vencimento: string;
            valor: number;
          }>(
            this.m,
            `SELECT numero_parcela AS numero, to_char(vencimento, 'YYYY-MM-DD') AS vencimento,
                    valor::float AS valor
               FROM fin_receitas_parcelas WHERE receita_id = $1 AND deleted_at IS NULL
              ORDER BY vencimento, id`,
            [a.receita_id],
          )
        : [];
      acordo = { ...a, parcelas };
    }

    const hoje = await this.hoje();
    const causa = valorEExtenso(processo?.valor_causa);
    const divida = valorEExtenso(devedor ? devedor.total : null);
    const valorAcordo = valorEExtenso(acordo?.valor);
    const valores: Record<string, string | null | undefined> = {
      DATA: dataBr(hoje.data),
      DATA_EXTENSO: dataExtenso(hoje.data),
      HORA: hoje.hora,
      NOME_CLIENTE: cliente?.nome,
      CPF_CNPJ: cliente?.cpf_cnpj,
      CPF_CNPJ_FORMATADO: cliente?.cpf_cnpj,
      ENDERECO: cliente?.endereco,
      NUMERO_END: cliente?.numero,
      COMPLEMENTO: cliente?.complemento,
      BAIRRO: cliente?.bairro,
      CIDADE: cliente?.cidade,
      UF: cliente?.uf,
      CEP: cliente?.cep,
      EMAIL: cliente?.email,
      TELEFONE: cliente?.telefone,
      NUMERO_PROCESSO: processo?.numero ?? processo?.pasta,
      PASTA: processo?.pasta,
      OBJETO_ACAO: processo?.objeto,
      TIPO_ACAO: processo?.acao,
      FORO: processo?.foro,
      DATA_AJUIZAMENTO: dataBr(processo?.data_ajuizamento),
      VALOR_CAUSA: causa.valor,
      VALOR_CAUSA_EXTENSO: causa.extenso,
      NOME_DEVEDOR: pessoaDevedor?.nome,
      CPF_DEVEDOR: pessoaDevedor?.cpf_cnpj,
      ENDERECO_DEVEDOR: pessoaDevedor ? enderecoEmLinha(pessoaDevedor) : '',
      CIDADE_DEVEDOR: pessoaDevedor?.cidade,
      UF_DEVEDOR: devedor?.uf ?? pessoaDevedor?.uf,
      MATRICULA: devedor?.matricula,
      VALOR_DIVIDA: divida.valor,
      VALOR_DIVIDA_EXTENSO: divida.extenso,
      TABELA_DIVIDA: tabelaHtml(
        ['Competência', 'Vencimento', 'Valor original'],
        dividas.map((x) => [
          x.competencia
            ? `${x.competencia.slice(5)}/${x.competencia.slice(0, 4)}`
            : '',
          dataBr(x.vencimento),
          dinheiro(x.valor),
        ]),
      ),
      DATA_ACORDO: dataBr(acordo?.data),
      VALOR_ACORDO: valorAcordo.valor,
      VALOR_ACORDO_EXTENSO: valorAcordo.extenso,
      TABELA_PARCELAS_ACORDO: tabelaHtml(
        ['Parcela', 'Vencimento', 'Valor'],
        (acordo?.parcelas ?? []).map((p) => [
          String(p.numero),
          dataBr(p.vencimento),
          dinheiro(p.valor),
        ]),
      ),
    };

    const folha = modelo.configuracaoFolhaId
      ? await this.adm
          .findOneConfFolha(modelo.configuracaoFolhaId)
          .catch(() => null)
      : null;
    const fonte = folha ?? modelo;
    return {
      titulo: modelo.titulo,
      conteudo: preencherModelo(modelo.conteudo ?? '', valores),
      cliente: cliente?.nome ?? null,
      processo: processo?.numero ?? processo?.pasta ?? null,
      folha: {
        cabecalho: fonte.cabecalho,
        cabecalhoImg: fonte.cabecalhoImg,
        rodape: fonte.rodape,
        rodapeImg: fonte.rodapeImg,
        marcaDagua: fonte.marcaDagua,
        marcaDaguaImg: fonte.marcaDaguaImg,
      },
    };
  }

  async salvar(d: SalvarPeticaoDto, id?: number) {
    // Na atualização, o que não veio continua como estava.
    const corpo = Object.fromEntries(
      Object.entries({
        titulo: d.titulo,
        conteudo: d.conteudo,
        clienteNome: d.cliente,
        processo: d.processo,
        templateId: d.modeloId,
      }).filter(([, v]) => v !== undefined),
    );
    const doc = id
      ? await this.adm.updateDocRegistrado(id, corpo)
      : await this.adm.createDocRegistrado({
          ...corpo,
          dataGeracao: (await this.hoje()).data,
        });
    return { id: doc.id };
  }

  private async hoje() {
    const [h] = await consultar<{ data: string; hora: string }>(
      this.m,
      `SELECT to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS data,
              to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI') AS hora`,
    );
    return h;
  }
}
