import { assertAdministrador } from '../auth/full-access';
import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TabelaItemEntity } from './entities/tabela-item.entity';
import { TenantEntity } from '../tenants/entities/tenant.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { TenantContext, TenantDatabaseService, tenantIdOf } from 'src/common/tenant';

// Tipos cujos registros com tenant_id IS NULL são códigos de sistema (tabelas fiscais do governo)
// e devem ser visíveis para TODOS os tenants. Todo o resto é dado do usuário e deve ser isolado por tenant.
const SYSTEM_GLOBAL_TYPES = new Set([
  'cfop',
  'csosn',
  'cst-cofins',
  'cst-icms',
  'cst-ipi',
  'cst-pis',
  'natureza-operacao',
  'origem-mercadorias',
  'tipo-operacao',
]);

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

  async findAll(tipo: string, user: JwtPayload, parentId?: number) {
    const qb = this.repo.createQueryBuilder('t')
      .where('t.tipo = :tipo', { tipo })
      .andWhere('t.deleted_at IS NULL')
      .orderBy('t.descricao', 'ASC');
    // Tipos fiscais do governo (CFOP, CST, etc.): registros com tenant_id IS NULL são globais e visíveis a todos.
    // Demais tipos: apenas registros do próprio tenant são visíveis (isolamento completo entre clientes).
    if (SYSTEM_GLOBAL_TYPES.has(tipo)) {
      qb.andWhere('(t.tenant_id = :tid OR t.tenant_id IS NULL)', { tid: tenantIdOf(user) });
    } else {
      qb.andWhere('t.tenant_id = :tid', { tid: tenantIdOf(user) });
    }
    if (parentId !== undefined) {
      qb.andWhere('t.parent_id = :parentId', { parentId });
    }
    return qb.getMany();
  }

  async findOne(tipo: string, id: number, user: JwtPayload) {
    const qb = this.repo.createQueryBuilder('t')
      .where('t.id = :id', { id })
      .andWhere('t.tipo = :tipo', { tipo })
      .andWhere('t.deleted_at IS NULL');
    if (SYSTEM_GLOBAL_TYPES.has(tipo)) {
      qb.andWhere('(t.tenant_id = :tid OR t.tenant_id IS NULL)', { tid: tenantIdOf(user) });
    } else {
      qb.andWhere('t.tenant_id = :tid', { tid: tenantIdOf(user) });
    }
    const item = await qb.getOne();
    if (!item) throw new NotFoundException('Item não encontrado');
    return item;
  }

  async create(tipo: string, user: JwtPayload, descricao: string, parentId?: number, codigo?: string) {
    // Usa sempre o tenantId real do usuário (inclusive master).
    // tenant_id IS NULL é reservado exclusivamente para os tipos fiscais globais
    // (SYSTEM_GLOBAL_TYPES) pré-carregados via migração — garantido por CHECK no banco.
    const tenantId = tenantIdOf(user);
    const item = this.repo.create({ tipo, tenantId, descricao, parentId: parentId ?? null, codigo: codigo ?? null });
    return this.repo.save(item);
  }

  async update(tipo: string, id: number, user: JwtPayload, descricao: string, parentId?: number, codigo?: string) {
    const item = await this.findOne(tipo, id, user);
    if (!user.isMasterTenant && item.tenantId === null) {
      throw new ForbiddenException('Registros do sistema não podem ser editados.');
    }
    item.descricao = descricao;
    item.updatedAt = new Date();
    if (parentId !== undefined) item.parentId = parentId;
    if (codigo !== undefined) item.codigo = codigo ?? null;
    const saved = await this.repo.save(item);
    if (item.tenantId === null) await this.tenantDatabases.syncCatalogsAll();
    return saved;
  }

  async remove(tipo: string, id: number, user: JwtPayload) {
    const item = await this.findOne(tipo, id, user);
    if (!user.isMasterTenant && item.tenantId === null) {
      throw new ForbiddenException('Registros do sistema não podem ser excluídos.');
    }
    item.deletedAt = new Date();
    await this.repo.save(item);
    // Registros globais ficam no banco central e são copiados para o banco de cada cliente.
    if (item.tenantId === null) await this.tenantDatabases.syncCatalogsAll();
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
