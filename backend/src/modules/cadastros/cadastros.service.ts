/*
 * CadastrosService — CRUD genérico para todos os recursos do módulo Cadastros.
 * Cada entidade tem métodos findAll, findOne, create, update, remove.
 * Isolamento multi-tenant aplicado em todas as queries via tenantId do JwtPayload.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { AdvogadoEntity } from './entities/advogado.entity';
import { AdvogadoContrarioEntity } from './entities/advogado-contrario.entity';
import { ImpostoEntity } from './entities/imposto.entity';
import { ProdutoEntity } from './entities/produto.entity';
import { ServicoEntity } from './entities/servico.entity';
import { TaxaEntity } from './entities/taxa.entity';
import { ContaFinanceiraEntity } from './entities/conta-financeira.entity';
import { FormaPagamentoEntity } from './entities/forma-pagamento.entity';
import { PlanoContaEntity } from './entities/plano-conta.entity';
import { GrupoEconomicoIntegranteEntity } from './entities/grupo-economico-integrante.entity';
import { EstruturaDreEntity } from './entities/estrutura-dre.entity';
import { stripProtectedFields, tenantIdOf } from 'src/common/tenant';

@Injectable()
export class CadastrosService {
  constructor(
    @InjectRepository(AdvogadoEntity)
    private readonly advogadosRepo: Repository<AdvogadoEntity>,

    @InjectRepository(AdvogadoContrarioEntity)
    private readonly advContrariosRepo: Repository<AdvogadoContrarioEntity>,

    @InjectRepository(ImpostoEntity)
    private readonly impostosRepo: Repository<ImpostoEntity>,

    @InjectRepository(ProdutoEntity)
    private readonly produtosRepo: Repository<ProdutoEntity>,

    @InjectRepository(ServicoEntity)
    private readonly servicosRepo: Repository<ServicoEntity>,

    @InjectRepository(TaxaEntity)
    private readonly taxasRepo: Repository<TaxaEntity>,

    @InjectRepository(ContaFinanceiraEntity)
    private readonly contasRepo: Repository<ContaFinanceiraEntity>,

    @InjectRepository(FormaPagamentoEntity)
    private readonly formasPgtoRepo: Repository<FormaPagamentoEntity>,

    @InjectRepository(PlanoContaEntity)
    private readonly planoContasRepo: Repository<PlanoContaEntity>,

    @InjectRepository(GrupoEconomicoIntegranteEntity)
    private readonly grupoIntegrantesRepo: Repository<GrupoEconomicoIntegranteEntity>,

    @InjectRepository(EstruturaDreEntity)
    private readonly estruturaDreRepo: Repository<EstruturaDreEntity>,
  ) {}

  // ─── Helpers ────────────────────────────────────────────────────────────────

  // Sempre um uuid válido (403 se o usuário não tiver tenant). Nunca null: o TypeORM
  // ignora `where: { tenantId: null }` e retornaria registros de todos os clientes.
  private tenantWhere(user: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(user) };
  }

  // ─── Advogados ──────────────────────────────────────────────────────────────

  findAllAdvogados(user: JwtPayload) {
    return this.advogadosRepo.find({ where: this.tenantWhere(user), order: { nome: 'ASC' } });
  }

  async findOneAdvogado(id: number, user: JwtPayload) {
    const item = await this.advogadosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Advogado não encontrado');
    return item;
  }

  createAdvogado(body: Partial<AdvogadoEntity>, user: JwtPayload) {
    const item = this.advogadosRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.advogadosRepo.save(item);
  }

  async updateAdvogado(id: number, body: Partial<AdvogadoEntity>, user: JwtPayload) {
    const item = await this.findOneAdvogado(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.advogadosRepo.save(item);
  }

  async removeAdvogado(id: number, user: JwtPayload) {
    const item = await this.findOneAdvogado(id, user);
    await this.advogadosRepo.remove(item);
  }

  // ─── Advogados Contrários ──────────────────────────────────────────────────

  findAllAdvContarios(user: JwtPayload) {
    return this.advContrariosRepo.find({ where: this.tenantWhere(user), order: { nome: 'ASC' } });
  }

  async findOneAdvContrario(id: number, user: JwtPayload) {
    const item = await this.advContrariosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Advogado contrário não encontrado');
    return item;
  }

  createAdvContrario(body: Partial<AdvogadoContrarioEntity>, user: JwtPayload) {
    const item = this.advContrariosRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.advContrariosRepo.save(item);
  }

  async updateAdvContrario(id: number, body: Partial<AdvogadoContrarioEntity>, user: JwtPayload) {
    const item = await this.findOneAdvContrario(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.advContrariosRepo.save(item);
  }

  async removeAdvContrario(id: number, user: JwtPayload) {
    const item = await this.findOneAdvContrario(id, user);
    await this.advContrariosRepo.remove(item);
  }

  // ─── Impostos ───────────────────────────────────────────────────────────────

  findAllImpostos(user: JwtPayload) {
    return this.impostosRepo.find({ where: this.tenantWhere(user), order: { descricao: 'ASC' } });
  }

  async findOneImposto(id: number, user: JwtPayload) {
    const item = await this.impostosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Imposto não encontrado');
    return item;
  }

  createImposto(body: Partial<ImpostoEntity>, user: JwtPayload) {
    const item = this.impostosRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.impostosRepo.save(item);
  }

  async updateImposto(id: number, body: Partial<ImpostoEntity>, user: JwtPayload) {
    const item = await this.findOneImposto(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.impostosRepo.save(item);
  }

  async removeImposto(id: number, user: JwtPayload) {
    const item = await this.findOneImposto(id, user);
    await this.impostosRepo.remove(item);
  }

  // ─── Produtos ───────────────────────────────────────────────────────────────

  findAllProdutos(user: JwtPayload) {
    return this.produtosRepo.find({ where: this.tenantWhere(user), order: { descricao: 'ASC' } });
  }

  async findOneProduto(id: number, user: JwtPayload) {
    const item = await this.produtosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Produto não encontrado');
    return item;
  }

  createProduto(body: Partial<ProdutoEntity>, user: JwtPayload) {
    const item = this.produtosRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.produtosRepo.save(item);
  }

  async updateProduto(id: number, body: Partial<ProdutoEntity>, user: JwtPayload) {
    const item = await this.findOneProduto(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.produtosRepo.save(item);
  }

  async removeProduto(id: number, user: JwtPayload) {
    const item = await this.findOneProduto(id, user);
    await this.produtosRepo.remove(item);
  }

  async updateProdutoPhoto(id: number, file: Express.Multer.File, user: JwtPayload) {
    const item = await this.findOneProduto(id, user);
    const photoUrl = `/uploads/fotos/${file.filename}`;
    await this.produtosRepo.update(item.id, { photoUrl });
    return { photoUrl };
  }

  // ─── Serviços ───────────────────────────────────────────────────────────────

  findAllServicos(user: JwtPayload) {
    return this.servicosRepo.find({ where: this.tenantWhere(user), order: { descricao: 'ASC' } });
  }

  async findOneServico(id: number, user: JwtPayload) {
    const item = await this.servicosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Serviço não encontrado');
    return item;
  }

  createServico(body: Partial<ServicoEntity>, user: JwtPayload) {
    const item = this.servicosRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.servicosRepo.save(item);
  }

  async updateServico(id: number, body: Partial<ServicoEntity>, user: JwtPayload) {
    const item = await this.findOneServico(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.servicosRepo.save(item);
  }

  async removeServico(id: number, user: JwtPayload) {
    const item = await this.findOneServico(id, user);
    await this.servicosRepo.remove(item);
  }

  // ─── Taxas ──────────────────────────────────────────────────────────────────

  findAllTaxas(user: JwtPayload) {
    return this.taxasRepo.find({ where: this.tenantWhere(user), order: { descricao: 'ASC' } });
  }

  async findOneTaxa(id: number, user: JwtPayload) {
    const item = await this.taxasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Taxa não encontrada');
    return item;
  }

  createTaxa(body: Partial<TaxaEntity>, user: JwtPayload) {
    const item = this.taxasRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.taxasRepo.save(item);
  }

  async updateTaxa(id: number, body: Partial<TaxaEntity>, user: JwtPayload) {
    const item = await this.findOneTaxa(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.taxasRepo.save(item);
  }

  async removeTaxa(id: number, user: JwtPayload) {
    const item = await this.findOneTaxa(id, user);
    await this.taxasRepo.remove(item);
  }

  // ─── Contas Financeiras ──────────────────────────────────────────────────────

  findAllContas(user: JwtPayload) {
    return this.contasRepo.find({ where: this.tenantWhere(user), order: { descricao: 'ASC' } });
  }

  async findOneConta(id: number, user: JwtPayload) {
    const item = await this.contasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Conta financeira não encontrada');
    return item;
  }

  createConta(body: Partial<ContaFinanceiraEntity>, user: JwtPayload) {
    const item = this.contasRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.contasRepo.save(item);
  }

  async updateConta(id: number, body: Partial<ContaFinanceiraEntity>, user: JwtPayload) {
    const item = await this.findOneConta(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.contasRepo.save(item);
  }

  async removeConta(id: number, user: JwtPayload) {
    const item = await this.findOneConta(id, user);
    await this.contasRepo.remove(item);
  }

  // ─── Formas de Pagamento ─────────────────────────────────────────────────────

  findAllFormasPgto(user: JwtPayload) {
    return this.formasPgtoRepo.find({ where: this.tenantWhere(user), order: { descricao: 'ASC' } });
  }

  async findOneFormaPgto(id: number, user: JwtPayload) {
    const item = await this.formasPgtoRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Forma de pagamento não encontrada');
    return item;
  }

  createFormaPgto(body: Partial<FormaPagamentoEntity>, user: JwtPayload) {
    const item = this.formasPgtoRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.formasPgtoRepo.save(item);
  }

  async updateFormaPgto(id: number, body: Partial<FormaPagamentoEntity>, user: JwtPayload) {
    const item = await this.findOneFormaPgto(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.formasPgtoRepo.save(item);
  }

  async removeFormaPgto(id: number, user: JwtPayload) {
    const item = await this.findOneFormaPgto(id, user);
    await this.formasPgtoRepo.remove(item);
  }

  // ─── Plano de Contas ─────────────────────────────────────────────────────────

  findAllPlanoContas(user: JwtPayload) {
    return this.planoContasRepo.find({ where: this.tenantWhere(user), order: { indice: 'ASC' } });
  }

  async findOnePlanoConta(id: number, user: JwtPayload) {
    const item = await this.planoContasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Conta do plano não encontrada');
    return item;
  }

  createPlanoConta(body: Partial<PlanoContaEntity>, user: JwtPayload) {
    const item = this.planoContasRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.planoContasRepo.save(item);
  }

  async updatePlanoConta(id: number, body: Partial<PlanoContaEntity>, user: JwtPayload) {
    const item = await this.findOnePlanoConta(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.planoContasRepo.save(item);
  }

  async removePlanoConta(id: number, user: JwtPayload) {
    const item = await this.findOnePlanoConta(id, user);
    await this.planoContasRepo.remove(item);
  }

  // ─── Grupo Econômico Integrantes ─────────────────────────────────────────────

  findGrupoIntegrantes(grupoEconomicoId: number, user: JwtPayload) {
    return this.grupoIntegrantesRepo.find({
      where: { grupoEconomicoId, ...this.tenantWhere(user) },
      order: { id: 'ASC' },
    });
  }

  createGrupoIntegrante(body: Partial<GrupoEconomicoIntegranteEntity>, user: JwtPayload) {
    const item = this.grupoIntegrantesRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.grupoIntegrantesRepo.save(item);
  }

  async removeGrupoIntegrante(id: number, user: JwtPayload) {
    const item = await this.grupoIntegrantesRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Integrante não encontrado');
    await this.grupoIntegrantesRepo.remove(item);
  }

  // ─── Estrutura DRE ───────────────────────────────────────────────────────────

  findAllEstruturaDre(user: JwtPayload) {
    return this.estruturaDreRepo.find({ where: this.tenantWhere(user), order: { codigo: 'ASC', descricao: 'ASC' } });
  }

  async findOneEstruturaDre(id: number, user: JwtPayload) {
    const item = await this.estruturaDreRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!item) throw new NotFoundException('Registro não encontrado');
    return item;
  }

  createEstruturaDre(body: Partial<EstruturaDreEntity>, user: JwtPayload) {
    const item = this.estruturaDreRepo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) });
    return this.estruturaDreRepo.save(item);
  }

  async updateEstruturaDre(id: number, body: Partial<EstruturaDreEntity>, user: JwtPayload) {
    const item = await this.findOneEstruturaDre(id, user);
    Object.assign(item, stripProtectedFields(body));
    return this.estruturaDreRepo.save(item);
  }

  async removeEstruturaDre(id: number, user: JwtPayload) {
    const item = await this.findOneEstruturaDre(id, user);
    await this.estruturaDreRepo.remove(item);
  }
}
