/*
 * Global Chat: conversa entre dois usuários do mesmo cliente (o banco do cliente
 * separa uma empresa da outra). Cada usuário só lê as conversas de que participa.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { ChatMensagemEntity } from './chat-mensagem.entity';

const POR_PAGINA = 50;

export interface ContatoChat {
  id: string;
  nome: string;
  naoLidas: number;
  ultimaEm: string | null;
}

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatMensagemEntity)
    private readonly repo: Repository<ChatMensagemEntity>,
  ) {}

  /** Usuários ativos do cliente, com mensagens não lidas e a data da última conversa. */
  contatos(eu: string): Promise<ContatoChat[]> {
    return this.repo.query(
      `SELECT u.id, u.nome,
              (SELECT count(*)::int FROM chat_mensagens m
                WHERE m.de_id = u.id AND m.para_id = $1 AND m.lida_em IS NULL) AS "naoLidas",
              (SELECT max(m.created_at) FROM chat_mensagens m
                WHERE (m.de_id = u.id AND m.para_id = $1) OR (m.de_id = $1 AND m.para_id = u.id)) AS "ultimaEm"
         FROM users u
        WHERE u.id <> $1 AND u.is_active = true AND u.deleted_at IS NULL
        ORDER BY "naoLidas" DESC, "ultimaEm" DESC NULLS LAST, u.nome`,
      [eu],
    );
  }

  naoLidas(eu: string) {
    return this.repo.count({ where: { paraId: eu, lidaEm: IsNull() } });
  }

  /** Últimas mensagens da conversa (da mais antiga para a mais nova) e marca as recebidas como lidas. */
  async conversa(eu: string, outro: string, antesDe?: number) {
    await this.conferirUsuario(eu, outro);
    const linhas = await this.repo
      .createQueryBuilder('m')
      .where(
        '((m.deId = :eu AND m.paraId = :outro) OR (m.deId = :outro AND m.paraId = :eu))',
        { eu, outro },
      )
      .andWhere(antesDe ? 'm.id < :antesDe' : '1=1', { antesDe })
      .orderBy('m.id', 'DESC')
      .take(POR_PAGINA + 1)
      .getMany();
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ lidaEm: () => 'now()' })
      .where('de_id = :outro AND para_id = :eu AND lida_em IS NULL', {
        eu,
        outro,
      })
      .execute();
    return {
      mensagens: linhas.slice(0, POR_PAGINA).reverse(),
      temMais: linhas.length > POR_PAGINA,
    };
  }

  async enviar(eu: string, outro: string, texto: string) {
    const limpo = texto.trim();
    if (!limpo) throw new BadRequestException('Escreva a mensagem.');
    await this.conferirUsuario(eu, outro);
    return this.repo.save(
      this.repo.create({ deId: eu, paraId: outro, texto: limpo }),
    );
  }

  /** O destinatário precisa ser outro usuário ativo deste mesmo banco (deste cliente). */
  private async conferirUsuario(eu: string, outro: string) {
    if (eu === outro) throw new BadRequestException('Escolha outro usuário.');
    const [{ existe }]: { existe: boolean }[] = await this.repo.query(
      `SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND is_active = true AND deleted_at IS NULL) AS existe`,
      [outro],
    );
    if (!existe) throw new NotFoundException('Usuário não encontrado.');
  }
}
