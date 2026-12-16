/*
 * PastaAutomaticaEntity — regra que numera a pasta do processo sozinha
 * (prefixo + contador com zeros à esquerda). Tabela jur_pastas_automaticas.
 */
import { Column, Entity } from 'typeorm';
import { SuperWithSoftDeleteEntity } from 'src/database/entities/super-with-soft-delete.entity';

@Entity('jur_pastas_automaticas')
export class PastaAutomaticaEntity extends SuperWithSoftDeleteEntity {
  @Column({ type: 'varchar', length: 10, default: '' })
  prefixo: string;

  /** Último número já usado. A próxima pasta recebe contador + 1. */
  @Column({ type: 'int', default: 0 })
  contador: number;

  /** Quantidade de dígitos do número (completa com zeros à esquerda). */
  @Column({ type: 'smallint', default: 6 })
  tamanho: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  detalhamento: string | null;

  /** Regra usada no cadastro de processos. Só uma pode ser a padrão. */
  @Column({ type: 'boolean', default: false })
  padrao: boolean;
}
