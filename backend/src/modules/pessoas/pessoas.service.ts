import { limiteDaBusca } from './limite-busca';
import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { unlinkSync, readFileSync } from 'fs';
import { join } from 'path';
import * as nodemailer from 'nodemailer';
import { smtpTls } from 'src/modules/smtp/smtp-tls';
import { PessoaEntity } from './entities/pessoa.entity';
import { PessoaGrupoEntity } from './entities/pessoa-grupo.entity';
import { PessoaDocumentoEntity } from './entities/pessoa-documento.entity';
import { PessoaContatoEntity } from './entities/pessoa-contato.entity';
import { ClienteContratoEntity } from './entities/cliente-contrato.entity';
import { ModuloExclusivoEntity } from './entities/modulo-exclusivo.entity';
import { TabelaItemEntity } from '../tabelas/entities/tabela-item.entity';
import { UserEntity } from '../users/entities/user.entity';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { TenantModulesService } from '../tenant-modules/tenant-modules.service';
import { RECURSOS_EXCLUSIVOS } from '../tenant-modules/recursos-exclusivos';
import { TenantProvisioningService } from '../tenants/tenant-provisioning.service';
import { stripProtectedFields } from 'src/common/tenant';
import { onlyDigits } from '../tenants/tenant-provisioning.service';
import {
  PessoaComMesmoDocumento,
  isErroDocumentoDuplicado,
  lerDocumento,
  mensagemDocumentoDuplicado,
} from './documento-unico';
import { errosReformaPessoa } from 'src/common/fiscal/reforma-tributaria';

@Injectable()
export class PessoasService {
  constructor(
    @InjectRepository(PessoaEntity)
    private readonly repo: Repository<PessoaEntity>,
    @InjectRepository(PessoaGrupoEntity)
    private readonly grupoRepo: Repository<PessoaGrupoEntity>,
    @InjectRepository(PessoaDocumentoEntity)
    private readonly documentoRepo: Repository<PessoaDocumentoEntity>,
    @InjectRepository(PessoaContatoEntity)
    private readonly contatoRepo: Repository<PessoaContatoEntity>,
    @InjectRepository(ClienteContratoEntity)
    private readonly contratoRepo: Repository<ClienteContratoEntity>,
    @InjectRepository(ModuloExclusivoEntity)
    private readonly moduloExclusivoRepo: Repository<ModuloExclusivoEntity>,
    @InjectRepository(TabelaItemEntity)
    private readonly tabelaRepo: Repository<TabelaItemEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(SmtpConfigEntity)
    private readonly smtpRepo: Repository<SmtpConfigEntity>,
    private readonly provisioning: TenantProvisioningService,
    private readonly tenantModules: TenantModulesService,
  ) {}

  /**
   * Libera o acesso de um cliente cadastrado pela Qualidata: garante que ele tenha um
   * tenant próprio (com banco próprio) e o usuário "gerente" dentro dele.
   */
  private async provisionarAcessoCliente(pessoa: PessoaEntity): Promise<string> {
    const tenant = await this.provisioning.ensureTenantForPessoa(pessoa);
    await this.provisioning.ensureGerenteUser(tenant.id);
    return tenant.id;
  }

  async findAll(query: Record<string, string>) {
    const ativo = query.desativados ? false : true;

    let pessoaIds: number[] | null = null;
    if (query.grupoId) {
      const grupoId = parseInt(query.grupoId, 10);
      const vinculos = await this.grupoRepo.find({ where: { grupoId } });
      pessoaIds = vinculos.map(v => v.pessoaId);
      if (pessoaIds.length === 0) return [];
    }

    const qb = this.repo.createQueryBuilder('p')
      .where('p.deleted_at IS NULL')
      .andWhere('p.ativo = :ativo', { ativo })
      .orderBy('p.nome', 'ASC')
      .take(limiteDaBusca(query.limit));

    if (pessoaIds !== null) {
      qb.andWhere('p.id IN (:...ids)', { ids: pessoaIds });
    }
    if (query.nome) {
      qb.andWhere('unaccent(p.nome) ILIKE unaccent(:nome)', { nome: `%${query.nome}%` });
    }
    if (query.uf) {
      qb.andWhere('UPPER(p.uf) = UPPER(:uf)', { uf: query.uf });
    }
    if (query.cidade) {
      qb.andWhere('p.cidade ILIKE :cidade', { cidade: `%${query.cidade}%` });
    }
    if (query.bairro) {
      qb.andWhere('p.bairro ILIKE :bairro', { bairro: `%${query.bairro}%` });
    }
    if (query.profissao) {
      qb.andWhere('p.profissao ILIKE :profissao', { profissao: `%${query.profissao}%` });
    }
    if (query.tipoPessoa && query.tipoPessoa !== 'todos') {
      qb.andWhere('p.tipo = :tipo', { tipo: query.tipoPessoa });
    }
    if (query.sexo && query.sexo !== 'todos') {
      const sexoVal = query.sexo === 'feminino' ? 'F' : 'M';
      qb.andWhere('p.sexo = :sexo', { sexo: sexoVal });
    }
    if (query.nascimentoMes) {
      qb.andWhere("EXTRACT(MONTH FROM p.data_nascimento::date) = :mes", { mes: parseInt(query.nascimentoMes, 10) });
    }
    if (query.tipoVendedor === 'true') {
      qb.andWhere('p.tipo_vendedor = true');
    }
    if (query.vendedorNome) {
      qb.andWhere('unaccent(p.nome) ILIKE unaccent(:vendedorNome)', { vendedorNome: `%${query.vendedorNome}%` });
      qb.andWhere('p.tipo_vendedor = true');
    }
    if (query.tipoCliente === 'true') {
      qb.andWhere('p.tipo_cliente = true');
    }
    if (query.tipoFornecedor === 'true') {
      qb.andWhere('p.tipo_fornecedor = true');
    }

    return qb.getMany();
  }

  async count(): Promise<number> {
    const where: any = { deletedAt: IsNull(), ativo: true };
    return this.repo.count({ where });
  }

  async stats() {
    const qb = this.repo.createQueryBuilder('p')
      .select('COUNT(*)', 'total')
      .addSelect('COUNT(*) FILTER (WHERE p.tipo_cliente = true)', 'clientes')
      .addSelect('COUNT(*) FILTER (WHERE p.tipo_fornecedor = true)', 'fornecedores')
      .addSelect('COUNT(*) FILTER (WHERE p.tipo_vendedor = true)', 'vendedores')
      .addSelect('COUNT(*) FILTER (WHERE p.tipo_auxiliar = true)', 'auxiliares')
      .addSelect('COUNT(*) FILTER (WHERE p.tipo_funcionario = true)', 'funcionarios')
      .where('p.ativo = true')
      .andWhere('p.deleted_at IS NULL');


    const raw = await qb.getRawOne();
    return {
      total: Number(raw.total),
      clientes: Number(raw.clientes),
      fornecedores: Number(raw.fornecedores),
      vendedores: Number(raw.vendedores),
      auxiliares: Number(raw.auxiliares),
      funcionarios: Number(raw.funcionarios),
    };
  }

  async findOne(id: number) {
    const where: any = { id };
    const pessoa = await this.repo.findOne({ where });
    if (!pessoa) throw new NotFoundException('Pessoa não encontrada');
    return pessoa;
  }

  /**
   * Procura, no cliente do usuário, outra pessoa com o mesmo CPF/CNPJ (comparando só os
   * números). Pessoas desativadas também contam: o certo é reativar, não duplicar.
   */
  async buscarPorDocumento(
    cpfCnpj: string | null | undefined,
    ignorarId?: number,
  ): Promise<PessoaComMesmoDocumento | null> {
    const digitos = onlyDigits(cpfCnpj);
    if (!digitos) return null;
    const qb = this.repo.createQueryBuilder('p')
      .select(['p.id', 'p.nome', 'p.ativo', 'p.cpfCnpj'])
      .where('p.deleted_at IS NULL')
      .andWhere("regexp_replace(p.cpf_cnpj, '[^0-9]', '', 'g') = :digitos", { digitos })
      .orderBy('p.id', 'ASC');
    if (ignorarId) qb.andWhere('p.id <> :ignorarId', { ignorarId });
    return qb.getOne();
  }

  /** Usado pela tela para avisar, ao sair do campo, que o CPF/CNPJ já está cadastrado. */
  async verificarDocumento(cpfCnpj: string, ignorarId?: number) {
    const pessoa = await this.buscarPorDocumento(cpfCnpj, ignorarId);
    if (!pessoa) return { existe: false };
    return {
      existe: true,
      pessoa: { id: pessoa.id, nome: pessoa.nome, ativo: pessoa.ativo },
      mensagem: mensagemDocumentoDuplicado(pessoa),
    };
  }

  private async garantirDocumentoUnico(cpfCnpj: string | null | undefined, ignorarId?: number) {
    const existente = await this.buscarPorDocumento(cpfCnpj, ignorarId);
    if (existente) throw new ConflictException(mensagemDocumentoDuplicado(existente));
  }

  /**
   * Grava a pessoa. Se duas gravações com o mesmo CPF/CNPJ chegarem juntas (ex.: clique
   * duplo em Salvar), o índice único do banco segura a segunda e a resposta é a mesma
   * mensagem clara da checagem acima.
   */
  private async salvar(pessoa: PessoaEntity): Promise<PessoaEntity> {
    try {
      return await this.repo.save(pessoa);
    } catch (err) {
      if (isErroDocumentoDuplicado(err)) {
        const existente = await this.buscarPorDocumento(pessoa.cpfCnpj, pessoa.id);
        throw new ConflictException(
          existente ? mensagemDocumentoDuplicado(existente) : 'Este CPF/CNPJ já está cadastrado para outra pessoa.',
        );
      }
      throw err;
    }
  }

  /**
   * `provisionar: false` só grava o cadastro, sem criar o acesso de cliente do Global
   * Office (usado pelo CRM ao converter um lead da própria Qualidata).
   */
  async create(user: JwtPayload, body: any, opcoes: { provisionar?: boolean } = {}) {
    const cpfCnpj = lerDocumento(body ?? {});
    await this.garantirDocumentoUnico(cpfCnpj);
    const entity = this.repo.create({
      ...stripProtectedFields(body),
      cpfCnpj: cpfCnpj ?? null,
      nome: body.tipo === 'pj' ? (body.razaoSocial || body.nome) : body.nome,
    } as Partial<PessoaEntity>);
    this.conferirReforma(entity);
    const result = await this.salvar(entity as PessoaEntity);
    // Pessoas cadastradas pela Qualidata são os clientes do Global Office: com CPF/CNPJ
    // preenchido, já ganham tenant e usuário gerente (mesmo comportamento de antes).
    if (user.isMasterTenant && opcoes.provisionar !== false && result?.id && result.cpfCnpj) {
      await this.provisionarAcessoCliente(result);
    }
    return result;
  }

  /**
   * Campos da reforma tributária (NFS-e): lista vazia vira "não informado" e os
   * códigos precisam ser os do leiaute nacional.
   */
  private conferirReforma(p: PessoaEntity) {
    const codigo = (v: unknown) =>
      v === '' || v === null || v === undefined ? null : Number(v);
    p.operacaoEnteGov = codigo(p.operacaoEnteGov);
    p.enteGov = codigo(p.enteGov);
    p.destinatarioServico = codigo(p.destinatarioServico) ?? 0;
    p.enteGovDescricao = p.enteGovDescricao?.trim() || null;
    // Sem operação com ente governamental, não guarda ente nem descrição soltos.
    if (p.operacaoEnteGov === null && p.enteGov === null) {
      p.enteGovDescricao = null;
    }
    const erros = errosReformaPessoa(p);
    if (erros.length) throw new BadRequestException(erros.join(' '));
  }

  async update(id: number, body: any) {
    const pessoa = await this.findOne(id);
    const cpfCnpj = lerDocumento(body ?? {});
    // Só confere quando o documento muda: assim um cadastro repetido antigo (marcado
    // pela migration 139) ainda pode ser editado para corrigir os outros campos.
    const mudouDocumento = cpfCnpj !== undefined && onlyDigits(cpfCnpj) !== onlyDigits(pessoa.cpfCnpj);
    if (mudouDocumento) await this.garantirDocumentoUnico(cpfCnpj, pessoa.id);
    Object.assign(pessoa, stripProtectedFields(body));
    if (cpfCnpj !== undefined) pessoa.cpfCnpj = cpfCnpj as string;
    if (body.tipo === 'pj' && body.razaoSocial) {
      pessoa.nome = body.razaoSocial;
    }
    this.conferirReforma(pessoa);
    const salvo = await this.salvar(pessoa);
    if (mudouDocumento) {
      // Documento corrigido e conferido: o cadastro volta a ser protegido pelo índice único.
      await this.repo.query(
        'UPDATE pessoas SET documento_duplicado = false WHERE id = $1 AND documento_duplicado',
        [pessoa.id],
      ).catch((err: unknown) => {
        // Outra gravação levou o mesmo documento no meio tempo: o cadastro continua marcado.
        if (!isErroDocumentoDuplicado(err)) throw err;
      });
    }
    return salvo;
  }

  async remove(id: number) {
    const pessoa = await this.findOne(id);
    pessoa.ativo = false;
    await this.repo.save(pessoa);
  }

  async reactivate(id: number) {
    const where: any = { id };
    const pessoa = await this.repo.findOne({ where });
    if (!pessoa) throw new NotFoundException('Pessoa não encontrada');
    pessoa.ativo = true;
    return this.repo.save(pessoa);
  }

  // ─── Grupos ───────────────────────────────────────────────────────────────

  async listGrupos(pessoaId: number) {
    await this.findOne(pessoaId);
    const vinculos = await this.grupoRepo.find({
      where: { pessoaId },
      relations: ['grupo'],
    });
    return vinculos.map(v => ({ id: v.grupoId, descricao: v.grupo?.descricao }));
  }

  async addGrupo(pessoaId: number, grupoId: number) {
    await this.findOne(pessoaId);
    const grupo = await this.tabelaRepo.findOne({ where: { id: grupoId } });
    if (!grupo) throw new NotFoundException('Grupo não encontrado');
    const existing = await this.grupoRepo.findOne({ where: { pessoaId, grupoId } });
    if (existing) return existing;
    const vinculo = this.grupoRepo.create({ pessoaId, grupoId });
    return this.grupoRepo.save(vinculo);
  }

  async removeGrupo(pessoaId: number, grupoId: number) {
    await this.findOne(pessoaId);
    await this.grupoRepo.delete({ pessoaId, grupoId });
  }

  // ─── Documentos ───────────────────────────────────────────────────────────

  async listDocumentos(pessoaId: number, categoria?: string) {
    await this.findOne(pessoaId);
    const where: any = { pessoaId };
    if (categoria) where.categoria = categoria;
    return this.documentoRepo.find({ where, order: { createdAt: 'DESC' } });
  }

  async addDocumento(
    pessoaId: number,
    body: any,
    file?: Express.Multer.File,
  ) {
    await this.findOne(pessoaId);
    const doc = this.documentoRepo.create({
      pessoaId,
      nome: body.nome,
      tipoDocumento: body.tipoDocumento || null,
      observacao: body.observacao || null,
      dataRegistro: body.dataRegistro || null,
      arquivoNome: file?.originalname || null,
      arquivoPath: file?.path || null,
      arquivoSize: file?.size || null,
      arquivoMime: file?.mimetype || null,
      categoria: body.categoria || 'geral',
    });
    return this.documentoRepo.save(doc);
  }

  async updateDocumento(
    pessoaId: number,
    docId: number,
    body: any,
    file?: Express.Multer.File,
  ) {
    await this.findOne(pessoaId);
    const doc = await this.documentoRepo.findOne({ where: { id: docId, pessoaId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');
    if (body.nome) doc.nome = body.nome;
    if (body.tipoDocumento !== undefined) doc.tipoDocumento = body.tipoDocumento || null;
    if (body.dataRegistro !== undefined) doc.dataRegistro = body.dataRegistro || null;
    if (file) {
      if (doc.arquivoPath) {
        try { unlinkSync(doc.arquivoPath); } catch { /* ignore */ }
      }
      doc.arquivoNome = file.originalname;
      doc.arquivoPath = file.path;
      doc.arquivoSize = file.size;
      doc.arquivoMime = file.mimetype;
    }
    return this.documentoRepo.save(doc);
  }

  async removeDocumento(pessoaId: number, docId: number) {
    await this.findOne(pessoaId);
    const doc = await this.documentoRepo.findOne({ where: { id: docId, pessoaId } });
    if (!doc) throw new NotFoundException('Documento não encontrado');
    if (doc.arquivoPath) {
      try { unlinkSync(doc.arquivoPath); } catch { /* ignore */ }
    }
    await this.documentoRepo.delete(docId);
  }

  async getArquivoDocumento(pessoaId: number, docId: number) {
    await this.findOne(pessoaId);
    const doc = await this.documentoRepo.findOne({ where: { id: docId, pessoaId } });
    if (!doc || !doc.arquivoPath) throw new NotFoundException('Arquivo não encontrado');
    return { path: doc.arquivoPath, mime: doc.arquivoMime, nome: doc.arquivoNome };
  }

  // ─── Contatos ─────────────────────────────────────────────────────────────

  async listContatos(pessoaId: number) {
    await this.findOne(pessoaId);
    return this.contatoRepo.find({
      where: { pessoaId },
      order: { nome: 'ASC' },
    });
  }

  async addContato(pessoaId: number, body: any) {
    await this.findOne(pessoaId);
    const contato = this.contatoRepo.create({
      pessoaId,
      nome: body.nome,
      tipoContato: body.tipoContato || null,
      financeiro: body.financeiro ?? false,
      financeiroNfe: body.financeiroNfe ?? false,
      cep: body.cep || null,
      endereco: body.endereco || null,
      complemento: body.complemento || null,
      bairro: body.bairro || null,
      cidade: body.cidade || null,
      uf: body.uf || null,
      email: body.email || null,
      telefone: body.telefone || null,
      celular: body.celular || null,
    });
    return this.contatoRepo.save(contato);
  }

  async updateContato(pessoaId: number, contatoId: number, body: any) {
    await this.findOne(pessoaId);
    const contato = await this.contatoRepo.findOne({ where: { id: contatoId, pessoaId } });
    if (!contato) throw new NotFoundException('Contato não encontrado');
    Object.assign(contato, {
      nome: body.nome ?? contato.nome,
      tipoContato: body.tipoContato !== undefined ? (body.tipoContato || null) : contato.tipoContato,
      financeiro: body.financeiro ?? contato.financeiro,
      financeiroNfe: body.financeiroNfe ?? contato.financeiroNfe,
      cep: body.cep !== undefined ? (body.cep || null) : contato.cep,
      endereco: body.endereco !== undefined ? (body.endereco || null) : contato.endereco,
      complemento: body.complemento !== undefined ? (body.complemento || null) : contato.complemento,
      bairro: body.bairro !== undefined ? (body.bairro || null) : contato.bairro,
      cidade: body.cidade !== undefined ? (body.cidade || null) : contato.cidade,
      uf: body.uf !== undefined ? (body.uf || null) : contato.uf,
      email: body.email !== undefined ? (body.email || null) : contato.email,
      telefone: body.telefone !== undefined ? (body.telefone || null) : contato.telefone,
      celular: body.celular !== undefined ? (body.celular || null) : contato.celular,
    });
    return this.contatoRepo.save(contato);
  }

  async removeContato(pessoaId: number, contatoId: number) {
    await this.findOne(pessoaId);
    const contato = await this.contatoRepo.findOne({ where: { id: contatoId, pessoaId } });
    if (!contato) throw new NotFoundException('Contato não encontrado');
    await this.contatoRepo.delete(contatoId);
  }

  // ─── Contrato / Módulos ────────────────────────────────────────────────────

  async getContrato(pessoaId: number) {
    await this.findOne(pessoaId);
    const contrato = await this.contratoRepo.findOne({ where: { pessoaId } });
    const modulosExclusivos = await this.moduloExclusivoRepo.find();
    // Which exclusive modules are assigned to this person (via raw query)
    let assignedIds: number[] = [];
    if (contrato) {
      const rows = await this.contratoRepo.query(
        `SELECT modulo_exclusivo_id FROM cliente_modulos_exclusivos WHERE pessoa_id = $1`,
        [pessoaId],
      );
      assignedIds = rows.map((r: any) => r.modulo_exclusivo_id);
    }
    return {
      contrato: contrato || null,
      modulosExclusivos,
      assignedIds,
      recursos: await this.recursosDoCliente(pessoaId),
    };
  }

  /** Recursos exclusivos (tenant_features) do cliente, com o que está ligado. */
  private async recursosDoCliente(pessoaId: number) {
    const [tenant] = await this.contratoRepo.query(
      `SELECT id FROM tenants WHERE pessoa_id = $1 LIMIT 1`,
      [pessoaId],
    );
    const ligados = new Set(
      tenant
        ? (await this.tenantModules.getFeatures(tenant.id))
            .filter((f) => f.isActive)
            .map((f) => f.featureKey)
        : [],
    );
    return RECURSOS_EXCLUSIVOS.map((r) => ({
      featureKey: r.featureKey,
      moduleCode: r.moduleCode,
      nome: r.nome,
      descricao: r.descricao,
      ativo: ligados.has(r.featureKey),
    }));
  }

  async saveContrato(pessoaId: number, body: any) {
    await this.findOne(pessoaId);

    let contrato = await this.contratoRepo.findOne({ where: { pessoaId } });
    const isTrialStart = body.statusContrato === 'trial' && (!contrato || contrato.statusContrato !== 'trial');

    if (!contrato) {
      contrato = this.contratoRepo.create({ pessoaId });
    }

    contrato.statusContrato = body.statusContrato ?? contrato.statusContrato;
    contrato.diasTrial = body.diasTrial ?? null;
    contrato.modAdministrativo = body.modAdministrativo ?? false;
    contrato.modFinanceiro = body.modFinanceiro ?? false;
    contrato.modJuridico = body.modJuridico ?? false;
    contrato.processosJuridico = body.processosJuridico ?? null;
    contrato.modDjen = body.modDjen ?? false;
    contrato.modWhatsapp = body.modWhatsapp ?? false;

    if (isTrialStart) {
      contrato.trialInicio = new Date();
    }

    const saved = await this.contratoRepo.save(contrato);

    // O contrato é o que libera o cliente: garante o tenant dele e replica os módulos
    // contratados em tenant_modules (usados pelo ModuleGuard, menu e login).
    const pessoa = await this.findOne(pessoaId);
    const clienteTenantId = await this.provisionarAcessoCliente(pessoa);
    await this.provisioning.syncContrato(clienteTenantId, saved);

    // Recursos exclusivos (Cobranças/Execuções e Gestão de Cobrança): só os da lista conhecida.
    if (Array.isArray(body.recursos)) {
      const ligados = new Set(
        body.recursos.filter((k: unknown) => typeof k === 'string'),
      );
      await this.tenantModules.updateFeatures(clienteTenantId, {
        features: RECURSOS_EXCLUSIVOS.map((r) => ({
          moduleCode: r.moduleCode,
          featureKey: r.featureKey,
          isActive: ligados.has(r.featureKey),
        })),
      });
    }

    // Sync exclusive modules
    if (Array.isArray(body.modulosExclusivos)) {
      await this.contratoRepo.query(
        `DELETE FROM cliente_modulos_exclusivos WHERE pessoa_id = $1`,
        [pessoaId],
      );
      for (const id of body.modulosExclusivos) {
        await this.contratoRepo.query(
          `INSERT INTO cliente_modulos_exclusivos(pessoa_id, modulo_exclusivo_id) VALUES($1,$2) ON CONFLICT DO NOTHING`,
          [pessoaId, id],
        );
      }
    }

    return saved;
  }

  async modulosStats() {
    const [row] = await this.contratoRepo.query(`
      SELECT
        COUNT(*) FILTER (WHERE mod_administrativo = true) AS administrativo,
        COUNT(*) FILTER (WHERE mod_financeiro = true) AS financeiro,
        COUNT(*) FILTER (WHERE mod_juridico = true) AS juridico,
        COUNT(*) FILTER (WHERE mod_djen = true) AS djen,
        COUNT(*) FILTER (WHERE mod_whatsapp = true) AS whatsapp
      FROM cliente_contratos
    `);
    return {
      administrativo: Number(row.administrativo),
      financeiro: Number(row.financeiro),
      juridico: Number(row.juridico),
      djen: Number(row.djen),
      whatsapp: Number(row.whatsapp),
    };
  }

  async listModulosExclusivos() {
    return this.moduloExclusivoRepo.find({ order: { nome: 'ASC' } });
  }

  async createModuloExclusivo(body: { nome: string; descricao?: string }) {
    const m = this.moduloExclusivoRepo.create({ nome: body.nome, descricao: body.descricao || null });
    return this.moduloExclusivoRepo.save(m);
  }

  async deleteModuloExclusivo(id: number) {
    await this.moduloExclusivoRepo.delete(id);
  }

  async sendBoasVindas(pessoaId: number): Promise<{ message: string }> {
    const pessoa = await this.findOne(pessoaId);
    if (!pessoa.email) throw new BadRequestException('Esta pessoa não possui e-mail cadastrado');

    const smtpConfig = await this.smtpRepo.findOne({ where: {} });
    if (!smtpConfig?.host) throw new BadRequestException('Configure o servidor SMTP em Cadastros → Configuração de SMTP antes de enviar e-mails');

    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.porta,
      secure: smtpConfig.porta === 465,
      auth: smtpConfig.usuario ? { user: smtpConfig.usuario, pass: smtpConfig.senha } : undefined,
      tls: smtpTls(smtpConfig),
      // Sem criptografia o envio é recusado (impede que alguém no caminho tire o STARTTLS).
      requireTLS: Number(smtpConfig.porta || 587) !== 465,
    });

    const from = smtpConfig.remetente
      ? `"${smtpConfig.nomePadrao || 'Qualidata Tecnologia'}" <${smtpConfig.remetente}>`
      : '"Qualidata Tecnologia" <noreply@qualidata.com.br>';

    const loginAcesso = pessoa.cpfCnpj || '(não informado)';
    const nomeCliente = pessoa.nome || 'Cliente';

    const logoPath = join(process.cwd(), 'src', 'assets', 'qualidata-logo.jpg');
    let logoAttachment: any[] = [];
    try {
      const logoContent = readFileSync(logoPath);
      logoAttachment = [{ filename: 'qualidata-logo.jpg', content: logoContent, cid: 'qualidata-logo' }];
    } catch {
      // logo não encontrada, segue sem ela
    }

    await transporter.sendMail({
      from,
      to: pessoa.email,
      subject: 'Bem-vindo(a) ao Global Office — Qualidata Tecnologia',
      attachments: logoAttachment,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #ffffff;">
          <div style="background: #0d1f3d; padding: 32px 40px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: 1px;">Global Office</h1>
            <p style="color: #a0b4d6; margin: 6px 0 0; font-size: 14px;">Sistema de Gestão Qualidata</p>
          </div>

          <div style="padding: 36px 40px; background: #f8fafc; border-left: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0;">
            <p style="color: #1e293b; font-size: 16px; margin: 0 0 16px;">Prezado(a) <strong>${nomeCliente}</strong>,</p>

            <p style="color: #475569; font-size: 15px; line-height: 1.7; margin: 0 0 16px;">
              É com grande satisfação que recebemos você na <strong>Qualidata</strong>. Agradecemos pela confiança depositada em nosso serviço e estamos prontos para iniciar essa parceria.
            </p>

            <p style="color: #475569; font-size: 15px; line-height: 1.7; margin: 0 0 24px;">
              Seu contrato já está ativo e seu ambiente de acesso foi liberado. Abaixo estão os dados para acessar o sistema:
            </p>

            <div style="background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 24px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 8px 0; color: #64748b; font-size: 14px; width: 110px;">Login:</td>
                  <td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">${loginAcesso}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Usuário:</td>
                  <td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">Gerente</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Senha:</td>
                  <td style="padding: 8px 0; color: #1e293b; font-size: 14px; font-weight: 600;">123456</td>
                </tr>
              </table>
            </div>

            <div style="text-align: center; margin-bottom: 24px;">
              <a href="https://www.globalofficeweb.com.br"
                 style="display: inline-block; background: #1e54b7; color: #ffffff; padding: 14px 32px;
                        text-decoration: none; border-radius: 8px; font-size: 15px; font-weight: 600;">
                🔗 Acessar o Sistema
              </a>
              <p style="color: #94a3b8; font-size: 12px; margin: 8px 0 0;">www.globalofficeweb.com.br</p>
            </div>

            <div style="background: #fef3c7; border: 1px solid #fbbf24; border-radius: 8px; padding: 14px 18px; margin-bottom: 24px;">
              <p style="color: #92400e; font-size: 14px; margin: 0;">
                ⚠️ Recomendamos que, no primeiro acesso, você altere sua senha para garantir a segurança dos dados.
              </p>
            </div>

            <p style="color: #475569; font-size: 15px; line-height: 1.7; margin: 0 0 24px;">
              Caso tenha qualquer dúvida sobre o uso da plataforma, nossa equipe de suporte está à disposição para ajudar.
            </p>

            <p style="color: #1e293b; font-size: 15px; margin: 0;">
              Seja muito bem-vindo(a)!<br><br>
              <strong>Atenciosamente,</strong><br>
              <strong>Equipe da Qualidata Tecnologia</strong>
            </p>
          </div>

          <div style="background: #0d1f3d; padding: 24px 40px; text-align: center;">
            <img src="cid:qualidata-logo" alt="Qualidata Tecnologia" style="height: 48px; margin-bottom: 10px;" />
            <p style="color: #64748b; font-size: 12px; margin: 0;">© Qualidata Tecnologia — Global Office</p>
          </div>
        </div>
      `,
    });

    return { message: `E-mail de boas-vindas enviado para ${pessoa.email}` };
  }
}
