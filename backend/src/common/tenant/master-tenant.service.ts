/*
 * MasterTenantService — localiza o tenant da Qualidata (CNPJ master).
 * Usado como dono dos dados próprios da Qualidata e como fallback de SMTP.
 * Consulta sempre o banco central (o banco de um cliente não tem o cadastro da Qualidata).
 */
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MASTER_CNPJ } from './tenant-scope';
import { TenantContext } from './tenant-context';

@Injectable()
export class MasterTenantService {
  private cached: string | null = null;

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async getId(): Promise<string | null> {
    if (this.cached) return this.cached;
    const rows: { id: string }[] = await TenantContext.runCentral(() =>
      this.dataSource.query(
        `SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1 AND deleted_at IS NULL LIMIT 1`,
        [MASTER_CNPJ],
      ),
    );
    this.cached = rows[0]?.id ?? null;
    return this.cached;
  }
}
