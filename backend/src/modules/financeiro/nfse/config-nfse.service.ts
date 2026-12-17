import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmpresasService } from '../../empresas/empresas.service';
import { maskSecret, nextSecretValue } from 'src/common/security/secret-box';
import {
  empresaDoSimples,
  errosReformaConfigNfse,
} from 'src/common/fiscal/reforma-tributaria';
import { ConfigNfseEntity } from './config-nfse.entity';
import { ConfigNfseDto } from './config-nfse.dto';

/** Configuração da NFS-e por empresa, com o bloco IBS/CBS da reforma tributária. */
@Injectable()
export class ConfigNfseService {
  constructor(
    @InjectRepository(ConfigNfseEntity)
    private readonly repo: Repository<ConfigNfseEntity>,
    private readonly empresas: EmpresasService,
  ) {}

  /** Empresas do cliente, cada uma com a configuração gravada (ou nula). */
  async listar() {
    const [empresas, configs] = await Promise.all([
      this.empresas.findAll(),
      this.repo.find(),
    ]);
    return empresas.map((e) => {
      const config = configs.find((c) => c.empresaId === e.id);
      return {
        empresaId: e.id,
        empresa: e.fantasia || e.razaoSocial,
        cnpj: e.cnpj,
        principal: e.principal,
        simplesNacional: empresaDoSimples(e.regimeTributacao),
        config: config ? this.paraTela(config) : null,
      };
    });
  }

  async gravar(empresaId: number, dto: ConfigNfseDto) {
    const empresa = await this.empresas.findOne(empresaId);
    const erros = errosReformaConfigNfse(
      dto,
      empresaDoSimples(empresa.regimeTributacao),
    );
    if (erros.length) throw new BadRequestException(erros.join(' '));

    const atual =
      (await this.repo.findOne({ where: { empresaId } })) ??
      this.repo.create({ empresaId, senhaWebservice: '' });
    Object.assign(atual, {
      municipio: dto.municipio?.trim() || null,
      ambiente: dto.ambiente,
      usuarioWebservice: dto.usuarioWebservice?.trim() || null,
      senhaWebservice: nextSecretValue(
        dto.senhaWebservice,
        atual.senhaWebservice,
      ),
      serieRps: dto.serieRps?.trim() || null,
      proximoNumeroRps: dto.proximoNumeroRps ?? null,
      aliquotaIss: dto.aliquotaIss ?? null,
      codigoServico: dto.codigoServico?.trim() || null,
      finalidade: dto.finalidade,
      regimeApuracaoSn: dto.regimeApuracaoSn ?? null,
      percentualTributosSn: dto.percentualTributosSn ?? null,
    });
    return this.paraTela(await this.repo.save(atual));
  }

  /** A senha nunca volta para a tela: só a máscara. */
  private paraTela(c: ConfigNfseEntity) {
    return { ...c, senhaWebservice: maskSecret(c.senhaWebservice) };
  }
}
