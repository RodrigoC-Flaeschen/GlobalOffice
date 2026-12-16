/*
 * Validações repetidas nos cadastros do Jurídico (texto, data, item de lista, valor).
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/** Texto vazio vira null (campo apagado na tela). */
export const vazioParaNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );
export const opcional = () =>
  ValidateIf((_o, v) => v !== null && v !== undefined);
export const texto = (max: number) => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  vazioParaNull()(alvo, chave);
  opcional()(alvo, chave);
  IsString()(alvo, chave);
  MaxLength(max)(alvo, chave);
};
export const data = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: '2026-12-16' })(alvo, chave);
  vazioParaNull()(alvo, chave);
  opcional()(alvo, chave);
  IsDateString({ strict: true }, { message: 'Data inválida.' })(alvo, chave);
};
export const idRef = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  opcional()(alvo, chave);
  IsInt()(alvo, chave);
  Min(1)(alvo, chave);
};
export const valor = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: 1500.5 })(alvo, chave);
  opcional()(alvo, chave);
  IsNumber({ maxDecimalPlaces: 2 }, { message: 'Valor inválido.' })(
    alvo,
    chave,
  );
  Min(0)(alvo, chave);
  Max(9_999_999_999_999)(alvo, chave);
};

/** Horário no formato HH:MM. */
export const horario = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: '14:30' })(alvo, chave);
  vazioParaNull()(alvo, chave);
  opcional()(alvo, chave);
  Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'Horário inválido.',
  })(alvo, chave);
};
