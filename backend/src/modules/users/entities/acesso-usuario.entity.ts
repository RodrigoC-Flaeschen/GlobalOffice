/*
 * Registro de cada entrada no sistema (tela Configurações > Controle de Acesso).
 * Tabela do banco de cada cliente.
 */
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('acessos_usuarios')
export class AcessoUsuarioEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'data_hora', type: 'timestamptz', default: () => 'now()' })
  dataHora: Date;
}
