/*
 * ForoEntity — foro/vara/tribunal onde corre o processo (tabela jur_foros).
 * Exclusão lógica via deleted_at.
 */
import { Column, Entity } from 'typeorm';
import { SuperWithSoftDeleteEntity } from 'src/database/entities/super-with-soft-delete.entity';

export const GRUPOS_FORO = [
  'federal',
  'trabalho',
  'comum',
  'eleitoral',
  'militar',
] as const;
export type GrupoForo = (typeof GRUPOS_FORO)[number];

@Entity('jur_foros')
export class ForoEntity extends SuperWithSoftDeleteEntity {
  @Column({ type: 'varchar', length: 200 })
  descricao: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  sigla: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  grupo: GrupoForo | null;

  /** Instância: 1º, 2º ou 3º grau. */
  @Column({ type: 'smallint', nullable: true })
  grau: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  orgao: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  comarca: string | null;

  /** Número da vara. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  numero: string | null;

  @Column({ type: 'char', length: 2, nullable: true })
  uf: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  regiao: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  site: string | null;

  /**
   * Parâmetro que os robôs de captura (APIs de outra equipe) usam para achar o
   * processo neste foro. Vazio = o robô não consegue buscar processos daqui.
   */
  @Column({
    name: 'api_parametro',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  apiParametro: string | null;

  @Column({ name: 'atualiza_robo', type: 'boolean', default: true })
  atualizaRobo: boolean;
}
