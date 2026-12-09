import { ApiProperty } from '@nestjs/swagger';
import { IsArray, ValidateNested, IsString, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';

export class PermissionItemDto {
  @ApiProperty()
  @IsString()
  moduleCode: string;

  @ApiProperty()
  @IsBoolean()
  canView: boolean;

  @ApiProperty()
  @IsBoolean()
  canCreate: boolean;

  @ApiProperty()
  @IsBoolean()
  canEdit: boolean;

  @ApiProperty()
  @IsBoolean()
  canDelete: boolean;
}

export class UpdatePermissionsDto {
  @ApiProperty({ type: [PermissionItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PermissionItemDto)
  permissions: PermissionItemDto[];
}
