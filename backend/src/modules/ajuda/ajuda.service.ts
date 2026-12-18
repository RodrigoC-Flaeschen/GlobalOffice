/*
 * Ajuda on-line (botão "?"): responde dúvidas de uso com a IA que a Qualidata cadastrou
 * (a primeira disponível). Toda pergunta fica registrada; sem IA ou com a IA fora do ar,
 * fica registrada sem resposta. Nunca registre em log a pergunta ou a resposta.
 */
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { IaPerguntasService } from '../ia-config/ia-perguntas.service';
import { AjudaPerguntaEntity } from './ajuda-pergunta.entity';
import { PerguntaAjudaDto } from './ajuda.dto';
import { instrucoesAjuda } from './ajuda-regras';

export const SEM_RESPOSTA =
  'Não consegui responder agora. Sua pergunta foi registrada para a equipe da Qualidata.';

@Injectable()
export class AjudaService {
  private readonly log = new Logger(AjudaService.name);

  constructor(
    @InjectRepository(AjudaPerguntaEntity)
    private readonly repo: Repository<AjudaPerguntaEntity>,
    private readonly ia: IaPerguntasService,
  ) {}

  async perguntar(userId: string, dto: PerguntaAjudaDto) {
    const pergunta = dto.pergunta.trim();
    if (!pergunta) throw new BadRequestException('Escreva a pergunta.');
    const registro = await this.repo.save(
      this.repo.create({ userId, pergunta, tela: dto.tela?.trim() || null }),
    );
    const [ia] = await this.ia.disponiveis();
    if (!ia) return { respondida: false, resposta: SEM_RESPOSTA };
    try {
      const resposta = await this.ia.perguntar(
        ia.provedor,
        instrucoesAjuda(dto.tela, dto.telas),
        pergunta,
      );
      await this.repo.update(registro.id, { resposta, provedor: ia.provedor });
      return { respondida: true, resposta, ia: ia.nome };
    } catch {
      this.log.warn(
        `A IA não respondeu a pergunta ${registro.id} da Ajuda on-line.`,
      );
      return { respondida: false, resposta: SEM_RESPOSTA };
    }
  }

  /** Perguntas que ficaram sem resposta (para o gerente e a Qualidata acompanharem). */
  semResposta() {
    return this.repo.find({
      where: { resposta: IsNull() },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }
}
