/*
 * UsersService — CRUD of users, profiles and permissions.
 * All operations are scoped to tenant_id from JWT unless user is master.
 */
import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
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

  private getTenantFilter(currentUser: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(currentUser) };
  }

  /** Impede vincular um usuário a um perfil de acesso de outro cliente. */
  private async assertProfileInTenant(perfilId: number | null | undefined, tenantId: string) {
    if (perfilId === undefined || perfilId === null) return;
    const exists = await this.profileRepo.count({ where: { id: perfilId, tenantId } });
    if (!exists) throw new NotFoundException('Perfil não encontrado');
  }

  // ---- USERS ----
  async findAllUsers(currentUser: JwtPayload, pagination: PaginationDto) {
    const { page = 1, limit = 20 } = pagination;
    const where: any = this.getTenantFilter(currentUser);
    const [data, total] = await this.userRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOneUser(id: string, currentUser: JwtPayload) {
    // A Qualidata (master) administra usuários de qualquer cliente; os demais só os do próprio tenant.
    const where: any = { id };
    if (!currentUser.isMasterTenant) where.tenantId = tenantIdOf(currentUser);
    const user = await this.userRepo.findOne({ where });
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

    // Usuário de outro cliente (Qualidata criando): grava no banco desse cliente.
    if (tenantId !== tenantIdOf(currentUser)) {
      return TenantContext.runInTenant(tenantId, () =>
        this.saveNewUser(dto, tenantId, tipo, isController),
      );
    }
    return this.saveNewUser(dto, tenantId, tipo, isController);
  }

  private async saveNewUser(
    dto: CreateUserDto,
    tenantId: string,
    tipo: UserType,
    isController: boolean,
  ) {
    await this.assertProfileInTenant(dto.perfilId, tenantId);
    const existing = await this.userRepo.findOne({ where: { login: dto.login, tenantId } });
    if (existing) throw new ConflictException('Login já utilizado neste escritório');

    const senhaHash = await bcrypt.hash(dto.senha, 10);
    const { senha, targetTenantId, tipo: _tipo, isController: _ic, ...rest } = dto;
    const user = this.userRepo.create({
      ...rest,
      tipo,
      isController,
      senhaHash,
      tenantId,
      dataExpiracao: dto.dataExpiracao ? new Date(dto.dataExpiracao) : null,
    });
    const saved = await this.userRepo.save(user);
    const { senhaHash: _hash, ...safeUser } = saved as any;
    return safeUser;
  }

  async updateUser(id: string, dto: UpdateUserDto, currentUser: JwtPayload) {
    const user = await this.findOneUser(id, currentUser);
    const { isController: _ic, senha, ...safeDto } = dto as any;
    await this.assertProfileInTenant(safeDto.perfilId, user.tenantId);
    Object.assign(user, stripProtectedFields(safeDto));
    if (dto.dataExpiracao) user.dataExpiracao = new Date(dto.dataExpiracao);
    if (senha && senha.trim()) {
      (user as any).senhaHash = await bcrypt.hash(senha.trim(), 10);
    }
    const saved = await this.userRepo.save(user);
    const { senhaHash: _hash, ...safeUser } = saved as any;
    return safeUser;
  }

  async removeUser(id: string, currentUser: JwtPayload) {
    const user = await this.findOneUser(id, currentUser);
    await this.userRepo.softDelete({ id: user.id, tenantId: user.tenantId });
  }

  async updatePhoto(id: string, file: Express.Multer.File, currentUser: JwtPayload) {
    const user = await this.findOneUser(id, currentUser);
    const photoUrl = `/uploads/fotos/${file.filename}`;
    await this.userRepo.update(user.id, { photoUrl });
    return { photoUrl };
  }

  async resetPassword(id: string, newPassword: string, currentUser: JwtPayload) {
    const user = await this.findOneUser(id, currentUser);
    const senhaHash = await bcrypt.hash(newPassword, 10);
    await this.userRepo
      .createQueryBuilder()
      .update()
      .set({ senhaHash } as any)
      .where('id = :id', { id: user.id })
      .execute();
  }

  // ---- PROFILES ----
  async findAllProfiles(currentUser: JwtPayload) {
    return this.profileRepo.find({ where: this.getTenantFilter(currentUser), order: { nome: 'ASC' } });
  }

  async findOneProfile(id: number, currentUser: JwtPayload) {
    const where: any = { id };
    if (!currentUser.isMasterTenant) where.tenantId = tenantIdOf(currentUser);
    const profile = await this.profileRepo.findOne({ where, relations: ['permissions'] });
    if (!profile) throw new NotFoundException('Perfil não encontrado');
    return profile;
  }

  async createProfile(dto: CreateProfileDto, currentUser: JwtPayload) {
    const profile = this.profileRepo.create({ ...stripProtectedFields(dto), tenantId: tenantIdOf(currentUser) });
    return this.profileRepo.save(profile);
  }

  async updateProfile(id: number, dto: CreateProfileDto, currentUser: JwtPayload) {
    const profile = await this.findOneProfile(id, currentUser);
    Object.assign(profile, stripProtectedFields(dto));
    return this.profileRepo.save(profile);
  }

  async removeProfile(id: number, currentUser: JwtPayload) {
    const profile = await this.findOneProfile(id, currentUser);
    await this.profileRepo.softDelete({ id: profile.id, tenantId: profile.tenantId });
  }

  async updatePermissions(profileId: number, dto: UpdatePermissionsDto, currentUser: JwtPayload) {
    await this.findOneProfile(profileId, currentUser);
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
    resource: string,
    action: 'view' | 'create' | 'edit' | 'delete',
  ): Promise<boolean> {
    const perm = await this.permissionRepo.findOne({ where: { profileId, moduleCode: resource } });
    if (!perm) return false;
    const fieldMap: Record<string, keyof PermissionEntity> = {
      view: 'canView',
      create: 'canCreate',
      edit: 'canEdit',
      delete: 'canDelete',
    };
    return (perm[fieldMap[action]] as boolean) === true;
  }
}
