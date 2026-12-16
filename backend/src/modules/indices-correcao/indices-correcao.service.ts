import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantContext } from 'src/common/tenant';
import { Cron, CronExpression } from '@nestjs/schedule';
import { IndiceCorrecaoEntity } from './entities/indice-correcao.entity';

const BCB_CODIGOS: Record<string, string> = {
  IGPM:  '189',
  IGPDI: '190',
  INPC:  '188',
  IPCA:  '433',
  IPCAE: '7439',
  SELIC: '4390',
  INCCM: '7456',
};

const SELIC_DATA_INICIO = new Date(1996, 0, 1);

@Injectable()
export class IndicesCorrecaoService {
  private readonly logger = new Logger(IndicesCorrecaoService.name);

  constructor(
    @InjectRepository(IndiceCorrecaoEntity)
    private readonly repo: Repository<IndiceCorrecaoEntity>,
  ) {}

  // Executa todo dia 5 de cada mês às 02:00 — busca novos dados do BCB automaticamente
  @Cron('0 2 5 * *')
  async atualizacaoMensalAutomatica(): Promise<void> {
    this.logger.log('Iniciando atualização automática mensal dos índices de correção...');
    try {
      const resultados = await this.atualizarTodos();
      for (const r of resultados) {
        if (r.erro) {
          this.logger.error(`${r.indice}: ${r.erro}`);
        } else {
          this.logger.log(`${r.indice}: ${r.inseridos} inseridos, ${r.atualizados} atualizados`);
        }
      }
      this.logger.log('Atualização automática concluída.');
    } catch (e: any) {
      this.logger.error(`Falha na atualização automática: ${e.message}`);
    }
  }

  async listarTipos(): Promise<string[]> {
    return TenantContext.runCentral(() => this.listarTiposCentral());
  }

  private async listarTiposCentral(): Promise<string[]> {
    const linhas = await this.repo
      .createQueryBuilder('i')
      .select('DISTINCT i.indice', 'indice')
      .orderBy('i.indice', 'ASC')
      .getRawMany<{ indice: string }>();
    return linhas.map((l) => l.indice);
  }

  /** Fator de cada mês do índice ("AAAA-MM" → fator), de `de` até `ate` (meses). Usado nos cálculos. */
  async fatoresMensais(indice: string, de: string, ate: string): Promise<Map<string, number>> {
    const linhas = await TenantContext.runCentral(() =>
      this.repo
        .createQueryBuilder('i')
        .select("to_char(i.mes, 'YYYY-MM')", 'mes')
        .addSelect('i.fator', 'fator')
        .where('i.indice = :indice', { indice: indice.toUpperCase() })
        .andWhere('i.mes >= :de AND i.mes <= :ate', { de: `${de.slice(0, 7)}-01`, ate: `${ate.slice(0, 7)}-01` })
        .getRawMany<{ mes: string; fator: number }>(),
    );
    return new Map(linhas.map((l) => [l.mes, Number(l.fator)]));
  }

  /** Último mês publicado do índice ("AAAA-MM"), ou null. */
  async ultimoMes(indice: string): Promise<string | null> {
    const r = await TenantContext.runCentral(() =>
      this.repo
        .createQueryBuilder('i')
        .select("to_char(max(i.mes), 'YYYY-MM')", 'mes')
        .where('i.indice = :indice', { indice: indice.toUpperCase() })
        .getRawOne<{ mes: string | null }>(),
    );
    return r?.mes ?? null;
  }

  async findAll(indice: string, periodo?: string, variacao?: string): Promise<IndiceCorrecaoEntity[]> {
    return TenantContext.runCentral(() => this.findAllCentral(indice, periodo, variacao));
  }

  private async findAllCentral(indice: string, periodo?: string, variacao?: string): Promise<IndiceCorrecaoEntity[]> {
    const qb = this.repo.createQueryBuilder('i')
      .where('i.indice = :indice', { indice: indice.toUpperCase() })
      .orderBy('i.mes', 'DESC')
      .limit(500);

    if (periodo) {
      qb.andWhere("to_char(i.mes, 'YYYY-MM') = :periodo", { periodo });
    }

    if (variacao !== undefined && variacao !== '') {
      const v = parseFloat(variacao);
      if (!isNaN(v)) {
        qb.andWhere('ABS(CAST(i.percentual AS FLOAT) - :v) < 0.00005', { v });
      }
    }

    return qb.getMany();
  }

  async atualizarTodos(): Promise<{ indice: string; inseridos: number; atualizados: number; erro?: string }[]> {
    return TenantContext.runCentral(() => this.atualizarTodosCentral());
  }

  private async atualizarTodosCentral(): Promise<{ indice: string; inseridos: number; atualizados: number; erro?: string }[]> {
    const resultados: { indice: string; inseridos: number; atualizados: number; erro?: string }[] = [];

    for (const [nome, codigo] of Object.entries(BCB_CODIGOS)) {
      const resultado = await this.atualizarIndice(nome, codigo);
      resultados.push(resultado);
    }

    return resultados;
  }

  private async atualizarIndice(
    nome: string,
    codigo: string,
  ): Promise<{ indice: string; inseridos: number; atualizados: number; erro?: string }> {
    const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados?formato=json`;

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30000),
        headers: { 'User-Agent': 'GlobalOffice/1.0' },
      });

      if (!response.ok) {
        throw new Error(`BCB retornou HTTP ${response.status}`);
      }

      const dados: Array<{ data: string; valor: string }> = await response.json();

      // Parseia e filtra registros
      const registros = dados
        .map(d => {
          const [dia, mes, ano] = d.data.split('/');
          const date = new Date(Number(ano), Number(mes) - 1, 1);
          const percentual = parseFloat(d.valor.replace(',', '.'));
          return { date, percentual: isNaN(percentual) ? 0 : percentual };
        })
        .filter(r => {
          if (nome === 'SELIC' && r.date < SELIC_DATA_INICIO) return false;
          return !isNaN(r.date.getTime());
        })
        .sort((a, b) => a.date.getTime() - b.date.getTime());

      if (registros.length === 0) {
        return { indice: nome, inseridos: 0, atualizados: 0 };
      }

      // Calcula fator acumulado sequencialmente
      let fatorAcumulado = 1;
      const rows = registros.map(r => {
        const fator = 1 + r.percentual / 100;
        fatorAcumulado = fatorAcumulado * fator;
        const mes = `${r.date.getFullYear()}-${String(r.date.getMonth() + 1).padStart(2, '0')}-01`;
        return {
          indice: nome,
          mes,
          percentual: r.percentual,
          fator,
          fatorAcumulado,
        };
      });

      // Busca registros existentes para contar inserções vs atualizações
      const existentes = await this.repo.find({ where: { indice: nome } });
      const existentesSet = new Set(existentes.map(e => e.mes));

      let inseridos = 0;
      let atualizados = 0;
      for (const row of rows) {
        existentesSet.has(row.mes) ? atualizados++ : inseridos++;
      }

      // Upsert em lote
      await this.repo
        .createQueryBuilder()
        .insert()
        .into(IndiceCorrecaoEntity)
        .values(rows)
        .orUpdate(['percentual', 'fator', 'fator_acumulado', 'updated_at'], ['indice', 'mes'])
        .execute();

      this.logger.log(`${nome}: ${inseridos} inseridos, ${atualizados} atualizados`);
      return { indice: nome, inseridos, atualizados };
    } catch (e: any) {
      this.logger.error(`Erro ao atualizar ${nome}: ${e.message}`);
      return { indice: nome, inseridos: 0, atualizados: 0, erro: e.message };
    }
  }
}
