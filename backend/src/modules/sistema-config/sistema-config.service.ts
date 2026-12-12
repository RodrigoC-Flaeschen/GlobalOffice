/*
 * Configurações gerais do sistema (ex.: "Menu do Sistema" com as marcações J/F/A),
 * mantidas pela Qualidata. Ficam no banco CENTRAL e valem para todos os clientes,
 * então toda leitura/gravação vai para o banco central.
 */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SistemaConfigEntity } from './sistema-config.entity';
import { TenantContext } from 'src/common/tenant';

@Injectable()
export class SistemaConfigService {
  constructor(
    @InjectRepository(SistemaConfigEntity)
    private readonly repo: Repository<SistemaConfigEntity>,
  ) {}

  async get(chave: string): Promise<Record<string, unknown> | null> {
    const record = await TenantContext.runCentral(() =>
      this.repo.findOne({ where: { chave } }),
    );
    return record?.valor ?? null;
  }

  async set(chave: string, valor: Record<string, unknown>): Promise<void> {
    await TenantContext.runCentral(async () => {
      let record = await this.repo.findOne({ where: { chave } });
      if (!record) {
        record = this.repo.create({ chave });
      }
      record.valor = valor;
      await this.repo.save(record);
    });
  }
}
