/*
 * UsersService — CRUD of users, profiles and permissions.
 * Cada banco tem os usuários e perfis de um só cliente; a Qualidata cria usuário em
 * outro cliente pelo targetTenantId (gravado no banco desse cliente).
 */
import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, UserType } from './entities/user.entity';
import { ProfileEntity } from './entities/profile.entity';
import { PermissionEntity } from './entities/permission.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdatePermissionsDto } from './dto/update-permissions.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { TenantContext, stripProtectedFields, tenantIdOf } from 'src/common/tenant';
import {
  assertCanGrant,
  assertCanManageProfiles,
  assertCanManageTarget,
  assertCanUpdateUser,
  canManageUsers,
} from './user-access';
import { ControleAcessoDto } from './dto/controle-acesso.dto';
import { TrocarExecutorDto } from './dto/trocar-executor.dto';
import { filtroAcessos } from './controle-acesso';
import {
  REGRAS_TROCA_EXECUTOR,
  sqlTroca,
  valoresTroca,
} from './trocar-executor';

/** Hash qualquer, para a conferência gastar o mesmo tempo quando o login não existe. */
const HASH_FICTICIO = bcrypt.hashSync('nao-e-uma-senha', 10);

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(ProfileEntity)
    private readonly profileRepo: Repository<ProfileEntity>,
    @InjectRepository(PermissionEntity)
    private readonly permissionRepo: Repository<PermissionEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  /** Impede vincular um usuário a um perfil de acesso que não existe neste banco. */
  private async assertPerfilExiste(perfilId: number | null | undefined) {
    if (perfilId === undefined || perfilId === null) return;
    const exists = await this.profileRepo.count({ where: { id: perfilId } });
    if (!exists) throw new NotFoundException('Perfil não encontrado');
  }

  /**
   * Confere login e senha de um gerente ativo deste banco (autorização para o operador
   * fazer algo que só o gerente pode, como alterar o valor de um boleto).
   */
  async gerenteValido(
    login: string,
    senha: string,
  ): Promise<{ id: string; nome: string } | null> {
    const user = await this.userRepo
      .createQueryBuilder('u')
      .addSelect('u.senhaHash')
      .where('LOWER(u.login) = LOWER(:login)', { login })
      .andWhere('u.tipo = :tipo', { tipo: UserType.GERENTE })
      .andWhere('u.isActive = true')
      .getOne();
    const confere = await bcrypt.compare(
      senha,
      user?.senhaHash ?? HASH_FICTICIO,
    );
    return user && confere ? { id: user.id, nome: user.nome } : null;
  }

  // ---- USERS ----
  async findAllUsers(pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const [data, total] = await this.userRepo.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOneUser(id: string) {
    // Sempre no banco do cliente de quem pede (para criar em outro cliente há o
    // targetTenantId).
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    return user;
  }

  async createUser(dto: CreateUserDto, currentUser: JwtPayload) {
    // Apenas gerentes podem criar usuários
    if (currentUser.userType === UserType.OPERADOR) {
      throw new ForbiddenException('Sem permissão para criar usuários');
    }

    // Usuários da Qualidata podem especificar targetTenantId para criar em outro cliente
    let tenantId: string;
    if (currentUser.isMasterTenant) {
      tenantId = dto.targetTenantId ?? tenantIdOf(currentUser);
    } else {
      tenantId = tenantIdOf(currentUser);
    }

    let tipo: UserType = dto.tipo ?? UserType.OPERADOR;
    if (!currentUser.isMasterTenant) {
      tipo = dto.tipo ?? UserType.OPERADOR;
    }

    // Apenas Qualidata pode conceder flag isController
    const isController = currentUser.isMasterTenant ? (dto.isController ?? false) : false;

    // Gerente com perfil restrito não cria alguém com acesso total.
    assertCanGrant(currentUser, { userType: tipo, perfilId: dto.perfilId ?? null, isController });

    // Usuário de outro cliente (Qualidata criando): grava no banco desse cliente.
    if (tenantId !== tenantIdOf(currentUser)) {
      return TenantContext.runInTenant(tenantId, () =>
        this.saveNewUser(dto, tipo, isController),
      );
    }
    return this.saveNewUser(dto, tipo, isController);
  }

  private async saveNewUser(
    dto: CreateUserDto,
    tipo: UserType,
    isController: boolean,
  ) {
    await this.assertPerfilExiste(dto.perfilId);
    const existing = await this.userRepo.findOne({ where: { login: dto.login } });
    if (existing) throw new ConflictException('Login já utilizado neste escritório');

    const senhaHash = await bcrypt.hash(dto.senha, 12);
    const { senha, targetTenantId, tipo: _tipo, isController: _ic, ...rest } = dto;
    const user = this.userRepo.create({
      ...rest,
      tipo,
      isController,
      senhaHash,
      dataExpiracao: dto.dataExpiracao ? new Date(dto.dataExpiracao) : null,
    });
    const saved = await this.userRepo.save(user);
    const { senhaHash: _hash, ...safeUser } = saved as any;
    return safeUser;
  }

  async updateUser(id: string, dto: UpdateUserDto, currentUser: JwtPayload) {
    const user = await this.findOneUser(id);
    const { isController: _ic, senha, ...safeDto } = dto as any;
    const resulting = {
      userType: user.tipo,
      isController: user.isController,
      perfilId: 'perfilId' in safeDto && safeDto.perfilId !== undefined ? safeDto.perfilId : user.perfilId,
    };
    assertCanUpdateUser(currentUser, { id: user.id, userType: user.tipo, isController: user.isController, perfilId: user.perfilId }, { ...safeDto, senha }, resulting, user as unknown as Record<string, unknown>);
    await this.assertPerfilExiste(safeDto.perfilId);
    Object.assign(user, stripProtectedFields(safeDto));
    if (dto.dataExpiracao) user.dataExpiracao = new Date(dto.dataExpiracao);
    const novaSenha = typeof senha === 'string' && senha.trim() ? senha.trim() : null;
    if (novaSenha) {
      (user as any).senhaHash = await bcrypt.hash(novaSenha, 12);
      // Senha definida pela gerência é provisória: a pessoa troca no próximo acesso.
      user.trocarSenha = true;
    }
    const saved = await this.userRepo.save(user);
    if (novaSenha || user.isActive === false) await this.revokeSessions(user.id);
    const { senhaHash: _hash, ...safeUser } = saved as any;
    return safeUser;
  }

  async removeUser(id: string, currentUser: JwtPayload) {
    const user = await this.findOneUser(id);
    if (user.id === currentUser.sub) throw new ForbiddenException('Não é possível excluir o próprio usuário');
    assertCanManageTarget(currentUser, { id: user.id, userType: user.tipo, isController: user.isController, perfilId: user.perfilId });
    await this.userRepo.softDelete({ id: user.id });
    await this.revokeSessions(user.id);
  }

  async updatePhoto(id: string, file: Express.Multer.File, currentUser: JwtPayload) {
    const user = await this.findOneUser(id);
    if (user.id !== currentUser.sub) {
      assertCanManageTarget(currentUser, { id: user.id, userType: user.tipo, isController: user.isController, perfilId: user.perfilId });
    }
    const photoUrl = `/uploads/fotos/${file.filename}`;
    await this.userRepo.update(user.id, { photoUrl });
    return { photoUrl };
  }

  async resetPassword(id: string, newPassword: string, currentUser: JwtPayload) {
    const user = await this.findOneUser(id);
    if (user.id === currentUser.sub) {
      throw new ForbiddenException('Para a própria senha use "Trocar senha"');
    }
    assertCanManageTarget(currentUser, { id: user.id, userType: user.tipo, isController: user.isController, perfilId: user.perfilId });
    const senhaHash = await bcrypt.hash(newPassword, 12);
    await this.userRepo
      .createQueryBuilder()
      .update()
      .set({ senhaHash, trocarSenha: true } as any)
      .where('id = :id', { id: user.id })
      .execute();
    await this.revokeSessions(user.id);
  }

  /**
   * Controle de Acesso: entradas no sistema no período, mais recentes primeiro, e um
   * resumo por usuário (quantidade, primeira e última entrada).
   */
  async controleAcesso(filtros: ControleAcessoDto, currentUser: JwtPayload) {
    if (!canManageUsers(currentUser)) {
      throw new ForbiddenException(
        'Sem permissão para ver o controle de acesso',
      );
    }
    const { page = 1, limit = 20 } = filtros;
    const { from, params } = filtroAcessos(filtros);
    const n = params.length;

    const [{ total }]: { total: number }[] = await this.dataSource.query(
      `SELECT count(*)::int AS total ${from}`,
      params,
    );
    const data: unknown[] = await this.dataSource.query(
      `SELECT a.id, a.data_hora AS "dataHora", u.id AS "userId", u.nome AS usuario,
              p.nome AS "clienteVinculado"
       ${from} ORDER BY a.data_hora DESC LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...params, limit, (page - 1) * limit],
    );
    const resumo: unknown[] = await this.dataSource.query(
      `SELECT u.id AS "userId", u.nome AS usuario, p.nome AS "clienteVinculado",
              count(*)::int AS acessos, min(a.data_hora) AS primeiro, max(a.data_hora) AS ultimo
       ${from} GROUP BY u.id, u.nome, p.nome ORDER BY u.nome`,
      params,
    );
    return {
      data,
      resumo,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Trocar executor: passa o trabalho em aberto de um usuário para outro
   * (ver trocar-executor.ts).
   */
  async trocarExecutor(dto: TrocarExecutorDto, currentUser: JwtPayload) {
    if (!canManageUsers(currentUser)) {
      throw new ForbiddenException('Sem permissão para trocar o executor');
    }
    if (dto.deUserId === dto.paraUserId) {
      throw new BadRequestException('Escolha dois usuários diferentes.');
    }
    const de = await this.findOneUser(dto.deUserId);
    const para = await this.findOneUser(dto.paraUserId);
    if (!para.isActive) {
      throw new BadRequestException('O novo usuário está inativo.');
    }

    return this.dataSource.transaction(async (manager) => {
      const resultado: { descricao: string; registros: number }[] = [];
      for (const regra of REGRAS_TROCA_EXECUTOR) {
        const [{ existe }]: { existe: boolean }[] = await manager.query(
          'SELECT to_regclass($1) IS NOT NULL AS existe',
          [regra.tabela],
        );
        if (!existe) continue;
        // No UPDATE o driver devolve [linhas, quantidade alterada].
        const res: unknown = await manager.query(
          sqlTroca(regra),
          valoresTroca(regra, de, para),
        );
        resultado.push({
          descricao: regra.descricao,
          registros: Array.isArray(res) ? Number(res[1] ?? 0) : 0,
        });
      }
      return { de: de.nome, para: para.nome, resultado };
    });
  }

  /** Derruba as sessões abertas (renovações) do usuário. */
  private async revokeSessions(userId: string) {
    await this.dataSource.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
  }

  // ---- PROFILES ----
  async findAllProfiles() {
    return this.profileRepo.find({ order: { nome: 'ASC' } });
  }

  async findOneProfile(id: number) {
    const profile = await this.profileRepo.findOne({ where: { id }, relations: ['permissions'] });
    if (!profile) throw new NotFoundException('Perfil não encontrado');
    return profile;
  }

  async createProfile(dto: CreateProfileDto, currentUser: JwtPayload) {
    assertCanManageProfiles(currentUser);
    const profile = this.profileRepo.create(stripProtectedFields(dto));
    return this.profileRepo.save(profile);
  }

  async updateProfile(id: number, dto: CreateProfileDto, currentUser: JwtPayload) {
    assertCanManageProfiles(currentUser);
    const profile = await this.findOneProfile(id);
    Object.assign(profile, stripProtectedFields(dto));
    return this.profileRepo.save(profile);
  }

  async removeProfile(id: number, currentUser: JwtPayload) {
    assertCanManageProfiles(currentUser);
    const profile = await this.findOneProfile(id);
    await this.profileRepo.softDelete({ id: profile.id });
  }

  async updatePermissions(profileId: number, dto: UpdatePermissionsDto, currentUser: JwtPayload) {
    assertCanManageProfiles(currentUser);
    await this.findOneProfile(profileId);
    const perms = dto.permissions.map((p) =>
      this.permissionRepo.create({ ...p, profileId }),
    );
    // Wrap in transaction to ensure atomicity: delete then insert
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(PermissionEntity, { profileId });
      if (perms.length > 0) {
        await manager.save(PermissionEntity, perms);
      }
    });
    return this.permissionRepo.find({ where: { profileId } });
  }

  /**
   * Checks if a profile has a specific action permission on a resource.
   * Returns false (default-deny) when no permission record exists.
   */
  async checkPermission(
    profileId: number,
    resource: string | string[],
    action: 'view' | 'create' | 'edit' | 'delete',
  ): Promise<boolean> {
    const recursos = Array.isArray(resource) ? resource : [resource];
    const perms = await this.permissionRepo.find({
      where: { profileId, moduleCode: In(recursos) },
    });
    const fieldMap: Record<string, keyof PermissionEntity> = {
      view: 'canView',
      create: 'canCreate',
      edit: 'canEdit',
      delete: 'canDelete',
    };
    return perms.some((perm) => (perm[fieldMap[action]] as boolean) === true);
  }
}
