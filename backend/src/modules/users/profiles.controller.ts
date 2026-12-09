import { Controller, Get, Post, Body, Patch, Param, Delete, HttpCode, HttpStatus, ParseIntPipe, Put } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdatePermissionsDto } from './dto/update-permissions.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('Profiles')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'profiles', version: '1' })
export class ProfilesController {
  constructor(private readonly service: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar perfis' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.service.findAllProfiles(user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar perfil' })
  create(@CurrentUser() currentUser: JwtPayload, @Body() dto: CreateProfileDto) {
    return this.service.createProfile(dto, currentUser);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe do perfil com permissões' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneProfile(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar perfil' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateProfileDto, @CurrentUser() user: JwtPayload) {
    return this.service.updateProfile(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete do perfil' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeProfile(id, user);
  }

  @Put(':id/permissions')
  @ApiOperation({ summary: 'Atualizar matriz de permissões do perfil' })
  updatePermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePermissionsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.updatePermissions(id, dto, user);
  }
}
