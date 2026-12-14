/*
 * TenantProvisioningService — transforma um cliente cadastrado pela Qualidata
 * (Cadastro de Pessoas + Contrato) em um tenant próprio.
 *
 * Antes, os usuários desses clientes eram gravados com tenant_id NULL — o mesmo valor
 * usado pela Qualidata e por todos os outros clientes desse fluxo — e por isso
 * enxergavam os dados uns dos outros. Agora cada cliente tem seu tenant:
 *   - tenants.pessoa_id liga o tenant à pessoa da Qualidata que o originou
 *   - o usuário "gerente" é criado dentro desse tenant
 *   - os módulos do contrato são copiados para tenant_modules (fonte única usada pelo
 *     ModuleGuard, pelo menu e pelo login)
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { TenantEntity, TenantStatus } from './entities/tenant.entity';
import {
  TenantModuleEntity,
  ModuleCode,
} from '../tenant-modules/entities/tenant-module.entity';
import { UserEntity, UserType } from '../users/entities/user.entity';
import {
  MASTER_CNPJ,
  TenantContext,
  TenantDatabaseService,
} from 'src/common/tenant';

export interface PessoaLike {
  id: number;
  nome?: string | null;
  razaoSocial?: string | null;
  cpfCnpj?: string | null;
}

export interface ContratoLike {
  statusContrato?: string | null;
  modAdministrativo?: boolean;
  modFinanceiro?: boolean;
  modJuridico?: boolean;
  modWhatsapp?: boolean;
}

export function onlyDigits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

export function formatCpfCnpj(digits: string): string {
  if (digits.length === 11)
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (digits.length === 14)
    return digits.replace(
      /(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
      '$1.$2.$3/$4-$5',
    );
  return digits;
}

@Injectable()
export class TenantProvisioningService {
  constructor(
    @InjectRepository(TenantEntity)
    private readonly tenantRepo: Repository<TenantEntity>,
    @InjectRepository(TenantModuleEntity)
    private readonly moduleRepo: Repository<TenantModuleEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly tenantDatabases: TenantDatabaseService,
  ) {}

  /** Busca o tenant de um CPF/CNPJ (aceita com ou sem máscara). */
  findTenantByDocumento(digits: string): Promise<TenantEntity | null> {
    return this.tenantRepo
      .createQueryBuilder('t')
      .where("regexp_replace(t.cnpj, '[^0-9]', '', 'g') = :digits", { digits })
      .andWhere('t.deleted_at IS NULL')
      .getOne();
  }

  /** Retorna (ou cria) o tenant que representa esta pessoa/cliente. */
  async ensureTenantForPessoa(pessoa: PessoaLike): Promise<TenantEntity> {
    const linked = await this.tenantRepo.findOne({
      where: { pessoaId: pessoa.id },
    });
    if (linked) return linked;

    const digits = onlyDigits(pessoa.cpfCnpj);
    if (digits.length !== 11 && digits.length !== 14) {
      throw new BadRequestException(
        'Informe um CPF/CNPJ válido no cadastro do cliente para liberar o acesso ao sistema',
      );
    }
    if (digits === MASTER_CNPJ) {
      throw new BadRequestException(
        'O CNPJ da Qualidata não pode ser usado como cliente',
      );
    }

    const byDocumento = await this.findTenantByDocumento(digits);
    if (byDocumento) {
      if (byDocumento.pessoaId && byDocumento.pessoaId !== pessoa.id) {
        throw new ConflictException(
          'Já existe outro cliente com este CPF/CNPJ',
        );
      }
      byDocumento.pessoaId = pessoa.id;
      return this.tenantRepo.save(byDocumento);
    }

    return this.tenantRepo.save(
      this.tenantRepo.create({
        nome: (
          pessoa.razaoSocial ||
          pessoa.nome ||
          formatCpfCnpj(digits)
        ).slice(0, 200),
        cnpj: formatCpfCnpj(digits),
        status: TenantStatus.ATIVO,
        pessoaId: pessoa.id,
      }),
    );
  }

  /** Cria o usuário "gerente" do cliente (senha inicial 123456) se ainda não existir. */
  async ensureGerenteUser(tenantId: string): Promise<void> {
    // Cada cliente tem o próprio banco: cria (se ainda não existir) e grava o gerente lá.
    await this.tenantDatabases.ensureDatabase(tenantId);
    await TenantContext.runInTenant(tenantId, () =>
      this.ensureGerenteUserInTenant(tenantId),
    );
  }

  private async ensureGerenteUserInTenant(tenantId: string): Promise<void> {
    const existing = await this.userRepo.findOne({
      where: { tenantId, login: 'gerente' },
      withDeleted: false,
    });
    if (existing) return;
    const senhaHash = await bcrypt.hash('123456', 10);
    await this.userRepo.save(
      this.userRepo.create({
        tenantId,
        nome: 'Gerente',
        login: 'gerente',
        senhaHash,
        tipo: UserType.GERENTE,
        isController: true,
        isActive: true,
        trocarSenha: true,
      }),
    );
  }

  /** Copia os módulos e o status do contrato para o tenant. */
  async syncContrato(tenantId: string, contrato: ContratoLike): Promise<void> {
    const flags: Array<[ModuleCode, boolean | undefined]> = [
      [ModuleCode.ADMINISTRATIVO, contrato.modAdministrativo],
      [ModuleCode.FINANCEIRO, contrato.modFinanceiro],
      [ModuleCode.JURIDICO, contrato.modJuridico],
      [ModuleCode.WHATSAPP, contrato.modWhatsapp],
    ];
    await this.moduleRepo.upsert(
      flags.map(([moduleCode, active]) => ({
        tenantId,
        moduleCode,
        isActive: !!active,
      })),
      ['tenantId', 'moduleCode'],
    );

    const status = contrato.statusContrato as TenantStatus | undefined;
    if (status && (Object.values(TenantStatus) as string[]).includes(status)) {
      await this.tenantRepo.update({ id: tenantId }, { status });
    }
    // Atualiza a cópia do cadastro e dos módulos que fica no banco do cliente.
    await this.tenantDatabases.syncMirror(tenantId);
  }
}
