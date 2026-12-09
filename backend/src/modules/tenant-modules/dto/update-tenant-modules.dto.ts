import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum } from 'class-validator';
import { ModuleCode } from '../entities/tenant-module.entity';

export class UpdateTenantModulesDto {
  @ApiProperty({ type: [String], enum: ModuleCode, isArray: true })
  @IsArray()
  @IsEnum(ModuleCode, { each: true })
  activeModules: ModuleCode[];
}
