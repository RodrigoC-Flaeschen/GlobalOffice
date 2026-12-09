import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SistemaConfigEntity } from './sistema-config.entity';

@Injectable()
export class SistemaConfigService {
  constructor(
    @InjectRepository(SistemaConfigEntity)
    private readonly repo: Repository<SistemaConfigEntity>,
  ) {}

  async get(chave: string): Promise<Record<string, unknown> | null> {
    const record = await this.repo.findOne({ where: { chave } });
    return record?.valor ?? null;
  }

  async set(chave: string, valor: Record<string, unknown>): Promise<void> {
    let record = await this.repo.findOne({ where: { chave } });
    if (!record) {
      record = this.repo.create({ chave });
    }
    record.valor = valor;
    await this.repo.save(record);
  }
}
