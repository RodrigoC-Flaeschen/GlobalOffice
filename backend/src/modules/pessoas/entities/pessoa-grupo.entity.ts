import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { PessoaEntity } from './pessoa.entity';
import { TabelaItemEntity } from 'src/modules/tabelas/entities/tabela-item.entity';

@Entity('pessoa_grupos')
export class PessoaGrupoEntity extends SuperEntity {
  @Column({ name: 'pessoa_id' })
  pessoaId: number;

  @Column({ name: 'grupo_id' })
  grupoId: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @ManyToOne(() => PessoaEntity)
  @JoinColumn({ name: 'pessoa_id' })
  pessoa: PessoaEntity;

  @ManyToOne(() => TabelaItemEntity)
  @JoinColumn({ name: 'grupo_id' })
  grupo: TabelaItemEntity;
}
