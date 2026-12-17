import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class TrocarExecutorDto {
  @ApiProperty({ description: 'Usuário que vai deixar o trabalho em aberto' })
  @IsUUID('all', { message: 'Informe o usuário atual.' })
  deUserId: string;

  @ApiProperty({ description: 'Usuário que vai assumir o trabalho' })
  @IsUUID('all', { message: 'Informe o novo usuário.' })
  paraUserId: string;
}
