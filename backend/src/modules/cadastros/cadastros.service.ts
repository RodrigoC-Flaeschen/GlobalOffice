/*
 * CadastrosService — CRUD genérico para todos os recursos do módulo Cadastros.
 * Cada entidade tem métodos findAll, findOne, create, update, remove.
 * Cada cliente tem o próprio banco: as consultas não precisam filtrar por cliente.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
import { stripProtectedFields } from 'src/common/tenant';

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

  // ─── Advogados ──────────────────────────────────────────────────────────────

  findAllAdvogados() {
    return this.advogadosRepo.find({ order: { nome: 'ASC' } });
  }

  async findOneAdvogado(id: number) {
    const item = await this.advogadosRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Advogado não encontrado');
    return item;
  }

  createAdvogado(body: Partial<AdvogadoEntity>) {
    const item = this.advogadosRepo.create({ ...stripProtectedFields(body) });
    return this.advogadosRepo.save(item);
  }

  async updateAdvogado(id: number, body: Partial<AdvogadoEntity>) {
    const item = await this.findOneAdvogado(id);
    Object.assign(item, stripProtectedFields(body));
    return this.advogadosRepo.save(item);
  }

  async removeAdvogado(id: number) {
    const item = await this.findOneAdvogado(id);
    await this.advogadosRepo.remove(item);
  }

  // ─── Advogados Contrários ──────────────────────────────────────────────────

  findAllAdvContarios() {
    return this.advContrariosRepo.find({ order: { nome: 'ASC' } });
  }

  async findOneAdvContrario(id: number) {
    const item = await this.advContrariosRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Advogado contrário não encontrado');
    return item;
  }

  createAdvContrario(body: Partial<AdvogadoContrarioEntity>) {
    const item = this.advContrariosRepo.create({ ...stripProtectedFields(body) });
    return this.advContrariosRepo.save(item);
  }

  async updateAdvContrario(id: number, body: Partial<AdvogadoContrarioEntity>) {
    const item = await this.findOneAdvContrario(id);
    Object.assign(item, stripProtectedFields(body));
    return this.advContrariosRepo.save(item);
  }

  async removeAdvContrario(id: number) {
    const item = await this.findOneAdvContrario(id);
    await this.advContrariosRepo.remove(item);
  }

  // ─── Impostos ───────────────────────────────────────────────────────────────

  findAllImpostos() {
    return this.impostosRepo.find({ order: { descricao: 'ASC' } });
  }

  async findOneImposto(id: number) {
    const item = await this.impostosRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Imposto não encontrado');
    return item;
  }

  createImposto(body: Partial<ImpostoEntity>) {
    const item = this.impostosRepo.create({ ...stripProtectedFields(body) });
    return this.impostosRepo.save(item);
  }

  async updateImposto(id: number, body: Partial<ImpostoEntity>) {
    const item = await this.findOneImposto(id);
    Object.assign(item, stripProtectedFields(body));
    return this.impostosRepo.save(item);
  }

  async removeImposto(id: number) {
    const item = await this.findOneImposto(id);
    await this.impostosRepo.remove(item);
  }

  // ─── Produtos ───────────────────────────────────────────────────────────────

  findAllProdutos() {
    return this.produtosRepo.find({ order: { descricao: 'ASC' } });
  }

  async findOneProduto(id: number) {
    const item = await this.produtosRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Produto não encontrado');
    return item;
  }

  createProduto(body: Partial<ProdutoEntity>) {
    const item = this.produtosRepo.create({ ...stripProtectedFields(body) });
    return this.produtosRepo.save(item);
  }

  async updateProduto(id: number, body: Partial<ProdutoEntity>) {
    const item = await this.findOneProduto(id);
    Object.assign(item, stripProtectedFields(body));
    return this.produtosRepo.save(item);
  }

  async removeProduto(id: number) {
    const item = await this.findOneProduto(id);
    await this.produtosRepo.remove(item);
  }

  async updateProdutoPhoto(id: number, file: Express.Multer.File) {
    const item = await this.findOneProduto(id);
    const photoUrl = `/uploads/fotos/${file.filename}`;
    await this.produtosRepo.update(item.id, { photoUrl });
    return { photoUrl };
  }

  // ─── Serviços ───────────────────────────────────────────────────────────────

  findAllServicos() {
    return this.servicosRepo.find({ order: { descricao: 'ASC' } });
  }

  async findOneServico(id: number) {
    const item = await this.servicosRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Serviço não encontrado');
    return item;
  }

  createServico(body: Partial<ServicoEntity>) {
    const item = this.servicosRepo.create({ ...stripProtectedFields(body) });
    return this.servicosRepo.save(item);
  }

  async updateServico(id: number, body: Partial<ServicoEntity>) {
    const item = await this.findOneServico(id);
    Object.assign(item, stripProtectedFields(body));
    return this.servicosRepo.save(item);
  }

  async removeServico(id: number) {
    const item = await this.findOneServico(id);
    await this.servicosRepo.remove(item);
  }

  // ─── Taxas ──────────────────────────────────────────────────────────────────

  findAllTaxas() {
    return this.taxasRepo.find({ order: { descricao: 'ASC' } });
  }

  async findOneTaxa(id: number) {
    const item = await this.taxasRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Taxa não encontrada');
    return item;
  }

  createTaxa(body: Partial<TaxaEntity>) {
    const item = this.taxasRepo.create({ ...stripProtectedFields(body) });
    return this.taxasRepo.save(item);
  }

  async updateTaxa(id: number, body: Partial<TaxaEntity>) {
    const item = await this.findOneTaxa(id);
    Object.assign(item, stripProtectedFields(body));
    return this.taxasRepo.save(item);
  }

  async removeTaxa(id: number) {
    const item = await this.findOneTaxa(id);
    await this.taxasRepo.remove(item);
  }

  // ─── Contas Financeiras ──────────────────────────────────────────────────────

  findAllContas() {
    return this.contasRepo.find({ order: { descricao: 'ASC' } });
  }

  async findOneConta(id: number) {
    const item = await this.contasRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Conta financeira não encontrada');
    return item;
  }

  createConta(body: Partial<ContaFinanceiraEntity>) {
    const item = this.contasRepo.create({ ...stripProtectedFields(body) });
    return this.contasRepo.save(item);
  }

  async updateConta(id: number, body: Partial<ContaFinanceiraEntity>) {
    const item = await this.findOneConta(id);
    Object.assign(item, stripProtectedFields(body));
    return this.contasRepo.save(item);
  }

  async removeConta(id: number) {
    const item = await this.findOneConta(id);
    await this.contasRepo.remove(item);
  }

  // ─── Formas de Pagamento ─────────────────────────────────────────────────────

  findAllFormasPgto() {
    return this.formasPgtoRepo.find({ order: { descricao: 'ASC' } });
  }

  async findOneFormaPgto(id: number) {
    const item = await this.formasPgtoRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Forma de pagamento não encontrada');
    return item;
  }

  createFormaPgto(body: Partial<FormaPagamentoEntity>) {
    const item = this.formasPgtoRepo.create({ ...stripProtectedFields(body) });
    return this.formasPgtoRepo.save(item);
  }

  async updateFormaPgto(id: number, body: Partial<FormaPagamentoEntity>) {
    const item = await this.findOneFormaPgto(id);
    Object.assign(item, stripProtectedFields(body));
    return this.formasPgtoRepo.save(item);
  }

  async removeFormaPgto(id: number) {
    const item = await this.findOneFormaPgto(id);
    await this.formasPgtoRepo.remove(item);
  }

  // ─── Plano de Contas ─────────────────────────────────────────────────────────

  findAllPlanoContas() {
    return this.planoContasRepo.find({ order: { indice: 'ASC' } });
  }

  async findOnePlanoConta(id: number) {
    const item = await this.planoContasRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Conta do plano não encontrada');
    return item;
  }

  createPlanoConta(body: Partial<PlanoContaEntity>) {
    const item = this.planoContasRepo.create({ ...stripProtectedFields(body) });
    return this.planoContasRepo.save(item);
  }

  async updatePlanoConta(id: number, body: Partial<PlanoContaEntity>) {
    const item = await this.findOnePlanoConta(id);
    Object.assign(item, stripProtectedFields(body));
    return this.planoContasRepo.save(item);
  }

  async removePlanoConta(id: number) {
    const item = await this.findOnePlanoConta(id);
    await this.planoContasRepo.remove(item);
  }

  // ─── Grupo Econômico Integrantes ─────────────────────────────────────────────

  findGrupoIntegrantes(grupoEconomicoId: number) {
    return this.grupoIntegrantesRepo.find({
      where: { grupoEconomicoId },
      order: { id: 'ASC' },
    });
  }

  createGrupoIntegrante(body: Partial<GrupoEconomicoIntegranteEntity>) {
    const item = this.grupoIntegrantesRepo.create({ ...stripProtectedFields(body) });
    return this.grupoIntegrantesRepo.save(item);
  }

  async removeGrupoIntegrante(id: number) {
    const item = await this.grupoIntegrantesRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Integrante não encontrado');
    await this.grupoIntegrantesRepo.remove(item);
  }

  // ─── Estrutura DRE ───────────────────────────────────────────────────────────

  findAllEstruturaDre() {
    return this.estruturaDreRepo.find({ order: { codigo: 'ASC', descricao: 'ASC' } });
  }

  async findOneEstruturaDre(id: number) {
    const item = await this.estruturaDreRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Registro não encontrado');
    return item;
  }

  createEstruturaDre(body: Partial<EstruturaDreEntity>) {
    const item = this.estruturaDreRepo.create({ ...stripProtectedFields(body) });
    return this.estruturaDreRepo.save(item);
  }

  async updateEstruturaDre(id: number, body: Partial<EstruturaDreEntity>) {
    const item = await this.findOneEstruturaDre(id);
    Object.assign(item, stripProtectedFields(body));
    return this.estruturaDreRepo.save(item);
  }

  async removeEstruturaDre(id: number) {
    const item = await this.findOneEstruturaDre(id);
    await this.estruturaDreRepo.remove(item);
  }
}
