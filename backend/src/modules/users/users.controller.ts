import { Controller, Get, Post, Body, Patch, Param, Delete, Query, HttpCode, HttpStatus, UseInterceptors, UploadedFile, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { imageUploadOptions, assertUploadedImage } from 'src/common/upload';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ControleAcessoDto } from './dto/controle-acesso.dto';
import { TrocarExecutorDto } from './dto/trocar-executor.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('Users')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar usuários' })
  findAll(@Query() pagination: PaginationDto) {
    return this.service.findAllUsers(pagination);
  }

  @Get('acessos')
  @ApiOperation({
    summary: 'Controle de acesso: entradas no sistema por usuário e período',
  })
  controleAcesso(
    @Query() filtros: ControleAcessoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.controleAcesso(filtros, user);
  }

  @Post('trocar-executor')
  @ApiOperation({
    summary: 'Passa o trabalho em aberto de um usuário para outro',
  })
  trocarExecutor(
    @Body() dto: TrocarExecutorDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.trocarExecutor(dto, user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar usuário' })
  create(@CurrentUser() currentUser: JwtPayload, @Body() dto: CreateUserDto) {
    return this.service.createUser(dto, currentUser);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe do usuário' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOneUser(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar usuário' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto, @CurrentUser() user: JwtPayload) {
    return this.service.updateUser(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete do usuário' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: JwtPayload) {
    return this.service.removeUser(id, user);
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Reset de senha' })
  resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.resetPassword(id, dto.password, user);
  }

  @Patch(':id/photo')
  @ApiOperation({ summary: 'Upload de foto do usuário' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', imageUploadOptions('usuario')))
  updatePhoto(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.updatePhoto(id, assertUploadedImage(file), user);
  }
}
