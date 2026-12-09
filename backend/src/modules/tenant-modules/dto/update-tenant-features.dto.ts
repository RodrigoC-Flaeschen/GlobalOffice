import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString, IsBoolean, ValidateNested, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { ModuleCode } from '../entities/tenant-module.entity';

export class FeatureDto {
  @ApiProperty({ enum: ModuleCode })
  @IsEnum(ModuleCode)
  moduleCode: ModuleCode;

  @ApiProperty()
  @IsString()
  featureKey: string;

  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

export class UpdateTenantFeaturesDto {
  @ApiProperty({ type: [FeatureDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FeatureDto)
  features: FeatureDto[];
}
