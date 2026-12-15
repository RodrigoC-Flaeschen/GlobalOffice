import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WhatsappLogEntity } from './entities/whatsapp-log.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Injectable()
export class WhatsappLogsService {
  constructor(
    @InjectRepository(WhatsappLogEntity)
    private readonly repo: Repository<WhatsappLogEntity>,
  ) {}

  async registrar(opts: {
    user: JwtPayload;
    destinatario: string;
    mensagem?: string | null;
    arquivo?: string | null;
    ocorrencia: string;
    solicitacaoAt: Date;
    envioAt?: Date | null;
  }): Promise<void> {
    const { user, destinatario, mensagem, arquivo, ocorrencia, solicitacaoAt, envioAt } = opts;
    const log = this.repo.create({
      emitente: user.nome ?? '',
      destinatario,
      mensagem: mensagem ?? null,
      arquivo: arquivo ?? null,
      solicitacaoAt,
      envioAt: envioAt ?? null,
      ocorrencia,
    });
    await this.repo.save(log);
  }

  async findAll(
    page = 1,
    limit = 10,
    search = '',
  ): Promise<{ data: WhatsappLogEntity[]; total: number; page: number; limit: number }> {
    // Para busca, usa query builder para evitar problemas com OR + paginação no TypeORM
    const qb = this.repo.createQueryBuilder('w');

    if (search.trim()) {
      const s = `%${search.trim()}%`;
      qb.where(
        '(w.emitente ILIKE :s OR w.destinatario ILIKE :s OR w.mensagem ILIKE :s OR w.ocorrencia ILIKE :s)',
        { s },
      );
    }

    qb.orderBy('w.id', 'DESC');
    if (limit > 0) {
      qb.skip((page - 1) * limit).take(limit);
    }

    const [data, total] = await qb.getManyAndCount();

    return { data, total, page, limit };
  }
}
