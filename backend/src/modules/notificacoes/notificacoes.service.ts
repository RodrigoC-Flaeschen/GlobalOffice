/*
 * Sininho de notificações: cada usuário vê só os próprios avisos. Os módulos criam
 * avisos com `avisar(...)` (ex.: o CRM quando chega um lead pelo site).
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { NotificacaoEntity } from './notificacao.entity';

const LIMITE_LISTA = 30;

export interface NovoAviso {
  origem: string;
  titulo: string;
  texto?: string | null;
  link?: string | null;
}

@Injectable()
export class NotificacoesService {
  constructor(
    @InjectRepository(NotificacaoEntity)
    private readonly repo: Repository<NotificacaoEntity>,
  ) {}

  /** Cria o mesmo aviso para cada usuário (no banco do cliente da requisição). */
  async avisar(userIds: string[], aviso: NovoAviso) {
    const ids = [...new Set(userIds.filter(Boolean))];
    if (!ids.length) return;
    await this.repo.insert(
      ids.map((userId) => ({
        userId,
        origem: aviso.origem.slice(0, 30),
        titulo: aviso.titulo.slice(0, 200),
        texto: aviso.texto?.slice(0, 500) ?? null,
        link: aviso.link?.startsWith('/') ? aviso.link.slice(0, 200) : null,
      })),
    );
  }

  async listar(userId: string) {
    const [itens, naoLidas] = await Promise.all([
      this.repo.find({
        where: { userId },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: LIMITE_LISTA,
      }),
      this.naoLidas(userId),
    ]);
    return { naoLidas, itens };
  }

  naoLidas(userId: string) {
    return this.repo.count({ where: { userId, lidaEm: IsNull() } });
  }

  async marcarLida(userId: string, id: number) {
    const r = await this.repo.update(
      { id, userId, lidaEm: IsNull() },
      { lidaEm: new Date() },
    );
    if (!r.affected && !(await this.repo.exists({ where: { id, userId } })))
      throw new NotFoundException('Notificação não encontrada');
    return { naoLidas: await this.naoLidas(userId) };
  }

  async marcarTodas(userId: string) {
    await this.repo.update(
      { userId, lidaEm: IsNull() },
      { lidaEm: new Date() },
    );
    return { naoLidas: 0 };
  }
}
