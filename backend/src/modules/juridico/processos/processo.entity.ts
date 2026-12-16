/*
 * Processo judicial ou administrativo (tabela jur_processos). Exclusão lógica.
 * Valores em numeric: o TypeORM devolve como texto ("1500.00"), sem perder centavos.
 */
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { SuperWithSoftDeleteEntity } from 'src/database/entities/super-with-soft-delete.entity';
import { ForoEntity } from '../foros/foro.entity';
import { ProcessoParteEntity } from './processo-parte.entity';
import { ProcessoAdvogadoEntity } from './processo-advogado.entity';

const data = (name: string) => Column({ name, type: 'date', nullable: true });
const valor = (name: string) =>
  Column({
    name,
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
  });
const ref = (name: string) => Column({ name, type: 'int', nullable: true });

export type TipoProcesso = 'judicial' | 'administrativa';

@Entity('jur_processos')
export class ProcessoEntity extends SuperWithSoftDeleteEntity {
  @Column({ type: 'varchar', length: 30, nullable: true }) pasta: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) numero:
    | string
    | null;
  @Column({ type: 'varchar', length: 15, default: 'judicial' })
  tipo: TipoProcesso;
  @Column({ name: 'captura_robo', type: 'boolean', default: true })
  capturaRobo: boolean;
  @Column({ type: 'varchar', length: 10, default: 'interno' }) origem:
    | 'interno'
    | 'api';

  @ref('grupo_id') grupoId: number | null;
  @ref('foro_id') foroId: number | null;
  @ref('acao_id') acaoId: number | null;
  @Column({
    name: 'cidade_origem',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  cidadeOrigem: string | null;
  @Column({ type: 'char', length: 2, nullable: true }) uf: string | null;
  @ref('advogado_contrario_id') advogadoContrarioId: number | null;
  @ref('relator_id') relatorId: number | null;
  @ref('materia_id') materiaId: number | null;
  @Column({ name: 'gestor_id', type: 'uuid', nullable: true }) gestorId:
    | string
    | null;
  @ref('execucao_id') execucaoId: number | null;
  @ref('situacao_id') situacaoId: number | null;
  @ref('classificacao_id') classificacaoId: number | null;
  @ref('area_id') areaId: number | null;

  @Column({ type: 'text', nullable: true }) objeto: string | null;
  @Column({ type: 'text', nullable: true }) observacoes: string | null;

  @data('data_protocolo') dataProtocolo: string | null;
  @data('data_ajuizamento') dataAjuizamento: string | null;
  @data('data_distribuicao') dataDistribuicao: string | null;
  @data('data_contestacao') dataContestacao: string | null;
  @data('data_transito_julgado') dataTransitoJulgado: string | null;
  @data('data_encerramento') dataEncerramento: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true }) opcao:
    | 'individual'
    | 'coletivo'
    | null;
  @Column({ type: 'varchar', length: 10, nullable: true }) nivel:
    | 'originario'
    | 'recurso'
    | null;

  @valor('valor_causa') valorCausa: string | number | null;
  @data('data_valor_causa') dataValorCausa: string | null;
  @valor('valor_liquidacao') valorLiquidacao: string | number | null;
  @data('data_valor_liquidacao') dataValorLiquidacao: string | null;
  @valor('valor_arbitrado') valorArbitrado: string | number | null;
  @data('data_valor_arbitrado') dataValorArbitrado: string | null;
  @valor('sucumbencia') sucumbencia: string | number | null;
  @Column({
    name: 'numero_alvara',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  numeroAlvara: string | null;
  @data('data_alvara') dataAlvara: string | null;
  @valor('honorarios_periciais') honorariosPericiais: string | number | null;
  @valor('honorarios_advocaticios') honorariosAdvocaticios:
    | string
    | number
    | null;

  @ManyToOne(() => ForoEntity, { nullable: true })
  @JoinColumn({ name: 'foro_id' })
  foro?: ForoEntity | null;

  @OneToMany(() => ProcessoParteEntity, (p) => p.processo)
  partes?: ProcessoParteEntity[];

  @OneToMany(() => ProcessoAdvogadoEntity, (a) => a.processo)
  advogados?: ProcessoAdvogadoEntity[];
}
