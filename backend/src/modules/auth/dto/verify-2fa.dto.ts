import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches, MaxLength } from 'class-validator';

export class Verify2FADto {
  @ApiProperty()
  @IsString()
  @MaxLength(255)
  twoFAToken: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6, { message: 'O código tem 6 números.' })
  @Matches(/^\d{6}$/, { message: 'O código tem 6 números.' })
  code: string;
}
