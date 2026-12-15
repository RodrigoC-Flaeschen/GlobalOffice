import { assertAdministrador } from '../auth/full-access';
import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TabelaItemEntity } from './entities/tabela-item.entity';
import { TenantEntity } from '../tenants/entities/tenant.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { TenantContext, TenantDatabaseService, tenantIdOf } from 'src/common/tenant';

const ALLOWED_TYPES = new Set([
  // já existentes
  'classificacoes-clientes',
  'grupos-clientes',
  'tratamentos',
  'materias',
  'tipos-contato',
  'tipos-documento',
  'tipos-documentos',
  'tipos-perfil',
  'ramos-atividade',
  'tabela-honorarios',
  'profissoes',
  'lotacoes',
  'grades-horario',
  'cores-destaque',
  'empresas',
  'escritorios',
  'sindicatos',
  // novas tabelas do menu de clientes
  'areas',
  'assuntos-atendimento',
  'assuntos-tarefas',
  'centros-custos',
  'cfop',
  'classe-processos',
  'class-advogados',
  'class-processos',
  'class-tarefas',
  'class-financeiras',
  'compromissos-prazos',
  'csosn',
  'cst-cofins',
  'cst-icms',
  'cst-ipi',
  'cst-pis',
  'especialidades-advogados',
  'fases-acordo',
  'fases-processo',
  'historico-padrao',
  'instrucoes-padronizadas',
  'itens-cobranca',
  'just-cancelamento',
  'just-inutilizacao',
  'natureza-operacao',
  'objeto-acao',
  'obs-padronizada',
  'opcoes-pagamento',
  'orgao-julgador',
  'origem-mercadorias',
  'qualificacoes',
  'ramos-direito',
  'relatores',
  'situacoes-acordo',
  'situacoes-processo',
  'tarefas-financeiras',
  'tipos-acao',
  'tipos-abono',
  'tipos-atendimento',
  'tipos-audiencia',
  'tipos-cobranca',
  'tipos-compromisso',
  'tipos-contrato',
  'tipos-execucao',
  'tipos-movimento',
  'tipos-tarefa',
  'tipos-sentenca',
  'grupos-economicos',
  'series-nfe',
  'tipo-operacao',
]);

@Injectable()
export class TabelasService {
  private readonly logger = new Logger(TabelasService.name);
  constructor(
    @InjectRepository(TabelaItemEntity)
    private readonly repo: Repository<TabelaItemEntity>,
    @InjectRepository(TenantEntity)
    private readonly tenantRepo: Repository<TenantEntity>,
    private readonly tenantDatabases: TenantDatabaseService,
  ) {}

  async findAll(tipo: string, parentId?: number) {
    // O banco do cliente tem os itens dele e os globais (tabelas fiscais do governo,
    // copiadas do banco central).
    const qb = this.repo.createQueryBuilder('t')
      .where('t.tipo = :tipo', { tipo })
      .andWhere('t.deleted_at IS NULL')
      .orderBy('t.descricao', 'ASC');
    if (parentId !== undefined) {
      qb.andWhere('t.parent_id = :parentId', { parentId });
    }
    return qb.getMany();
  }

  async findOne(tipo: string, id: number) {
    const item = await this.repo.createQueryBuilder('t')
      .where('t.id = :id', { id })
      .andWhere('t.tipo = :tipo', { tipo })
      .andWhere('t.deleted_at IS NULL')
      .getOne();
    if (!item) throw new NotFoundException('Item não encontrado');
    return item;
  }

  async create(tipo: string, descricao: string, parentId?: number, codigo?: string) {
    // Item novo é sempre do próprio cliente (inclusive da Qualidata). Itens globais são só
    // as tabelas fiscais (GLOBAL_TABELA_TIPOS) carregadas pelas migrations (CHECK no banco).
    const item = this.repo.create({ tipo, global: false, descricao, parentId: parentId ?? null, codigo: codigo ?? null });
    return this.repo.save(item);
  }

  async update(tipo: string, id: number, user: JwtPayload, descricao: string, parentId?: number, codigo?: string) {
    const item = await this.findOne(tipo, id);
    if (!user.isMasterTenant && item.global) {
      throw new ForbiddenException('Registros do sistema não podem ser editados.');
    }
    item.descricao = descricao;
    item.updatedAt = new Date();
    if (parentId !== undefined) item.parentId = parentId;
    if (codigo !== undefined) item.codigo = codigo ?? null;
    const saved = await this.repo.save(item);
    if (item.global) await this.tenantDatabases.syncCatalogsAll();
    return saved;
  }

  async remove(tipo: string, id: number, user: JwtPayload) {
    const item = await this.findOne(tipo, id);
    if (!user.isMasterTenant && item.global) {
      throw new ForbiddenException('Registros do sistema não podem ser excluídos.');
    }
    item.deletedAt = new Date();
    await this.repo.save(item);
    // Registros globais ficam no banco central e são copiados para o banco de cada cliente.
    if (item.global) await this.tenantDatabases.syncCatalogsAll();
  }

  isAllowed(tipo: string) {
    return ALLOWED_TYPES.has(tipo);
  }

  async get2FAConfig(user: JwtPayload): Promise<{ habilitado: boolean }> {
    if (!user.tenantId) return { habilitado: false };
    // O cadastro do cliente fica no banco central (é lá que o login confere o 2FA).
    const tenant = await TenantContext.runCentral(() =>
      this.tenantRepo.findOne({ where: { id: tenantIdOf(user) } }),
    );
    return { habilitado: tenant?.autenticacao2FA ?? false };
  }

  async save2FAConfig(user: JwtPayload, habilitado: boolean): Promise<{ habilitado: boolean }> {
    assertAdministrador(user, 'a verificação em duas etapas (2FA)');
    if (typeof habilitado !== 'boolean') throw new BadRequestException('Informe habilitado: true ou false');
    if (!user.tenantId) return { habilitado: false };
    const tenantId = tenantIdOf(user);
    const tenant = await TenantContext.runCentral(() =>
      this.tenantRepo.findOne({ where: { id: tenantId } }),
    );
    if (!tenant) throw new NotFoundException('Tenant não encontrado');
    await TenantContext.runCentral(() =>
      this.tenantRepo.update(tenant.id, { autenticacao2FA: habilitado }),
    );
    await this.tenantDatabases.syncMirror(tenant.id);
    this.logger.log(`2FA ${habilitado ? 'ligado' : 'desligado'} no cliente ${tenant.id} por ${user.sub}`);
    return { habilitado };
  }
}
