import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';

/*
 * UpdateUserDto — omits 'senha' (use the dedicated reset-password endpoint)
 * and 'tipo' (role changes are not allowed via PATCH).
 */
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['tipo'] as const)) {}
