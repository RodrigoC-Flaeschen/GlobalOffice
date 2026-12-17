import { useState, useEffect, useRef } from "react";
import {
  inputCls, selectCls, labelCls, textareaCls,
} from "../../styles/form";
import { Loader2, X } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";
import { verificarDocumentoRepetido } from "../../utils/documentoPessoa";
import { Janela } from "../ui/Janela";
import { EsqueletoFormulario } from "../ui/Esqueleto";

import { DateInput } from "../ui/DateInput";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "./CadastroRapidoTabela";
import { comItemNovo } from "./cadastroRapido";
interface PfForm {
  tipoCliente: boolean; tipoFornecedor: boolean; tipoVendedor: boolean;
  tipoAuxiliar: boolean; tipoFuncionario: boolean; tipoParteAdversa: boolean;
  receberEmailNf: boolean; retencaoIss: boolean;
  cpf: string; classificacao: string; nome: string; tratamento: string; pastaArqFisico: string;
  cep: string; endereco: string; numero: string; codMunicipio: string; complemento: string;
  bairro: string; cidade: string; uf: string; sexo: string; email: string; estadoCivil: string;
  vendedorParceiro: string; telefone: string; celular: string; dataNascimento: string;
  rg: string; orgaoRg: string; ctps: string; nit: string; profissao: string; naturalidade: string;
  nacionalidade: string; conjuge: string; nascimentoConjuge: string; nomeMae: string;
  nomePai: string; ramoAtividade: string; tabelaHonorarios: string; valorHora: string;
  matricula: string; observacoes: string;
}

interface PjForm {
  receberEmailNf: boolean; retencaoIss: boolean;
  cnpj: string; contribuinte: string; classificacao: string; razaoSocial: string; fantasia: string;
  pastaArqFisico: string; cep: string; endereco: string; numero: string; codMunicipio: string;
  complemento: string; bairro: string; cidade: string; uf: string; cnae: string; email: string;
  site: string; telefone: string; celular: string; vendedorParceiro: string;
  representante: string; cargo: string; celularRepresentante: string;
  inscricaoEstadual: string; inscricaoMunicipal: string; codigoContabil: string;
  ramoAtividade: string; tabelaHonorarios: string; valorHora: string; observacoes: string;
}

const emptyPf: PfForm = {
  tipoCliente: false, tipoFornecedor: false, tipoVendedor: false,
  tipoAuxiliar: false, tipoFuncionario: false, tipoParteAdversa: false,
  receberEmailNf: false, retencaoIss: false,
  cpf: "", classificacao: "", nome: "", tratamento: "", pastaArqFisico: "",
  cep: "", endereco: "", numero: "", codMunicipio: "", complemento: "",
  bairro: "", cidade: "", uf: "", sexo: "M", email: "", estadoCivil: "",
  vendedorParceiro: "", telefone: "", celular: "", dataNascimento: "",
  rg: "", orgaoRg: "", ctps: "", nit: "", profissao: "", naturalidade: "",
  nacionalidade: "", conjuge: "", nascimentoConjuge: "", nomeMae: "",
  nomePai: "", ramoAtividade: "", tabelaHonorarios: "", valorHora: "",
  matricula: "", observacoes: "",
};

const emptyPj: PjForm = {
  receberEmailNf: false, retencaoIss: false,
  cnpj: "", contribuinte: "", classificacao: "", razaoSocial: "", fantasia: "",
  pastaArqFisico: "", cep: "", endereco: "", numero: "", codMunicipio: "",
  complemento: "", bairro: "", cidade: "", uf: "", cnae: "", email: "",
  site: "", telefone: "", celular: "", vendedorParceiro: "",
  representante: "", cargo: "", celularRepresentante: "",
  inscricaoEstadual: "", inscricaoMunicipal: "", codigoContabil: "",
  ramoAtividade: "", tabelaHonorarios: "", valorHora: "", observacoes: "",
};

const UF_ESTADOS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

interface NovaPessoaModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  pessoaId?: number;
}

export function NovaPessoaModal({ open, onClose, onSaved, pessoaId }: NovaPessoaModalProps) {
  // Mesmas telas pelas quais a API aceita gravar pessoas.
  const pode = usePermission(["pessoas", "registro-atendimento", "cobranca-registros", "devedores-cadastro"]);
  const { user } = useAuth();
  const hasJuridico = (user?.modules ?? []).includes("juridico");

  const [activeTab, setActiveTab] = useState<"pf" | "pj">("pf");
  const [pf, setPf] = useState<PfForm>(emptyPf);
  const [pj, setPj] = useState<PjForm>(emptyPj);
  const [saving, setSaving] = useState(false);
  const salvandoRef = useRef(false);
  const [loadingData, setLoadingData] = useState(false);
  const [formError, setFormError] = useState("");
  const [cepLoadingPf, setCepLoadingPf] = useState(false);
  const [cepLoadingPj, setCepLoadingPj] = useState(false);
  const [cpfError, setCpfError] = useState("");
  const [cnpjError, setCnpjError] = useState("");

  const [classificacoes, setClassificacoes] = useState<{ id: number; descricao: string }[]>([]);
  const [ramosAtividade, setRamosAtividade] = useState<{ id: number; descricao: string }[]>([]);
  const [tabelasHonorarios, setTabelasHonorarios] = useState<{ id: number; descricao: string }[]>([]);
  const [profissoes, setProfissoes] = useState<{ id: number; descricao: string }[]>([]);
  const [vendedores, setVendedores] = useState<{ id: number; nome: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    setPf(emptyPf);
    setPj(emptyPj);
    setActiveTab("pf");
    setFormError("");
    setCpfError("");
    setCnpjError("");
    Promise.all([
      api.get("/v1/tabelas/classificacoes-clientes").then(r => setClassificacoes(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get("/v1/tabelas/ramos-atividade").then(r => setRamosAtividade(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get("/v1/tabelas/tabela-honorarios").then(r => setTabelasHonorarios(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get("/v1/tabelas/profissoes").then(r => setProfissoes(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get("/v1/pessoas?tipoVendedor=true&limit=500").then(r => {
        const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
        setVendedores(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
      }).catch(() => {}),
    ]);

    if (pessoaId) {
      setLoadingData(true);
      api.get(`/v1/pessoas/${pessoaId}`).then(r => {
        const d = r.data?.data ?? r.data;
        if (!d) return;
        const tipo = d.tipo === "pj" ? "pj" : "pf";
        setActiveTab(tipo);
        if (tipo === "pf") {
          setPf({
            tipoCliente: !!d.tipoCliente, tipoFornecedor: !!d.tipoFornecedor,
            tipoVendedor: !!d.tipoVendedor, tipoAuxiliar: !!d.tipoAuxiliar,
            tipoFuncionario: !!d.tipoFuncionario, tipoParteAdversa: !!d.tipoParteAdversa,
            receberEmailNf: !!d.receberEmailNf, retencaoIss: !!d.retencaoIss,
            cpf: d.cpfCnpj ?? d.cpf ?? "", classificacao: d.classificacao ?? "", nome: d.nome ?? "",
            tratamento: d.tratamento ?? "", pastaArqFisico: d.pastaArqFisico ?? "",
            cep: d.cep ?? "", endereco: d.endereco ?? "", numero: d.numero ?? "",
            codMunicipio: d.codMunicipio ?? "", complemento: d.complemento ?? "",
            bairro: d.bairro ?? "", cidade: d.cidade ?? "", uf: d.uf ?? "",
            sexo: d.sexo ?? "M", email: d.email ?? "", estadoCivil: d.estadoCivil ?? "",
            vendedorParceiro: d.vendedorParceiro ? String(d.vendedorParceiro) : "",
            telefone: d.telefone ?? "", celular: d.celular ?? "",
            dataNascimento: d.dataNascimento ? d.dataNascimento.slice(0, 10) : "",
            rg: d.rg ?? "", orgaoRg: d.orgaoRg ?? "", ctps: d.ctps ?? "", nit: d.nit ?? "",
            profissao: d.profissao ?? "", naturalidade: d.naturalidade ?? "",
            nacionalidade: d.nacionalidade ?? "", conjuge: d.conjuge ?? "",
            nascimentoConjuge: d.nascimentoConjuge ? d.nascimentoConjuge.slice(0, 10) : "",
            nomeMae: d.nomeMae ?? "", nomePai: d.nomePai ?? "",
            ramoAtividade: d.ramoAtividade ?? "", tabelaHonorarios: d.tabelaHonorarios ?? "",
            valorHora: d.valorHora ?? "", matricula: d.matricula ?? "", observacoes: d.observacoes ?? "",
          });
        } else {
          setPj({
            receberEmailNf: !!d.receberEmailNf, retencaoIss: !!d.retencaoIss,
            cnpj: d.cpfCnpj ?? d.cnpj ?? "", contribuinte: d.contribuinte ?? "", classificacao: d.classificacao ?? "",
            razaoSocial: d.razaoSocial ?? "", fantasia: d.fantasia ?? "", pastaArqFisico: d.pastaArqFisico ?? "",
            cep: d.cep ?? "", endereco: d.endereco ?? "", numero: d.numero ?? "",
            codMunicipio: d.codMunicipio ?? "", complemento: d.complemento ?? "",
            bairro: d.bairro ?? "", cidade: d.cidade ?? "", uf: d.uf ?? "",
            cnae: d.cnae ?? "", email: d.email ?? "", site: d.site ?? "",
            telefone: d.telefone ?? "", celular: d.celular ?? "",
            vendedorParceiro: d.vendedorParceiro ? String(d.vendedorParceiro) : "",
            representante: d.representante ?? "", cargo: d.cargo ?? "",
            celularRepresentante: d.celularRepresentante ?? "",
            inscricaoEstadual: d.inscricaoEstadual ?? "", inscricaoMunicipal: d.inscricaoMunicipal ?? "",
            codigoContabil: d.codigoContabil ?? "", ramoAtividade: d.ramoAtividade ?? "",
            tabelaHonorarios: d.tabelaHonorarios ?? "", valorHora: d.valorHora ?? "", observacoes: d.observacoes ?? "",
          });
        }
      }).catch(() => {}).finally(() => setLoadingData(false));
    }
  }, [open, pessoaId]);

  if (!open) return null;

  const maskCpf = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  };

  const maskCnpj = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 14);
    if (d.length <= 2) return d;
    if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
    if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
    if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  };

  const maskPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (!d) return "";
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };

  const validarCpf = (cpf: string) => {
    const d = cpf.replace(/\D/g, "");
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    let s = 0;
    for (let i = 0; i < 9; i++) s += parseInt(d[i]) * (10 - i);
    let r = (s * 10) % 11;
    if (r === 10 || r === 11) r = 0;
    if (r !== parseInt(d[9])) return false;
    s = 0;
    for (let i = 0; i < 10; i++) s += parseInt(d[i]) * (11 - i);
    r = (s * 10) % 11;
    if (r === 10 || r === 11) r = 0;
    return r === parseInt(d[10]);
  };

  const validarCnpj = (cnpj: string) => {
    const d = cnpj.replace(/\D/g, "");
    if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
    const calc = (len: number) => {
      let s = 0, pos = len - 7;
      for (let i = len; i >= 1; i--) {
        s += parseInt(d[len - i]) * pos--;
        if (pos < 2) pos = 9;
      }
      return s % 11 < 2 ? 0 : 11 - (s % 11);
    };
    return calc(12) === parseInt(d[12]) && calc(13) === parseInt(d[13]);
  };

  const buscarCep = async (
    cep: string,
    setLoading: (v: boolean) => void,
    onResult: (d: { logradouro: string; bairro: string; localidade: string; uf: string; ibge: string }) => void,
  ) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (res.ok) {
        const data = await res.json();
        if (!data.erro) onResult({ logradouro: data.logradouro || "", bairro: data.bairro || "", localidade: data.localidade || "", uf: data.uf || "", ibge: data.ibge || "" });
      }
    } catch { /* silent */ } finally { setLoading(false); }
  };

  const checarDocumentoRepetido = async (documento: string, setErro: (m: string) => void) => {
    const repetido = await verificarDocumentoRepetido(documento, pessoaId);
    if (repetido) { setErro(repetido.curto); setFormError(repetido.mensagem); }
    else setFormError((atual) => (/^Este (CPF|CNPJ) já está cadastrado/.test(atual) ? "" : atual));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    // Evita gravar duas vezes com clique duplo em Salvar.
    if (salvandoRef.current) return;
    salvandoRef.current = true;
    setSaving(true);
    setFormError("");
    try {
      const tipoFlags = {
        tipoCliente: pf.tipoCliente, tipoFornecedor: pf.tipoFornecedor,
        tipoVendedor: pf.tipoVendedor, tipoAuxiliar: pf.tipoAuxiliar,
        tipoFuncionario: pf.tipoFuncionario, tipoParteAdversa: pf.tipoParteAdversa,
      };
      const body = activeTab === "pf"
        ? { tipo: "pf", ...pf }
        : { tipo: "pj", ...pj, ...tipoFlags };
      if (pessoaId) {
        await api.put(`/v1/pessoas/${pessoaId}`, body);
      } else {
        await api.post("/v1/pessoas", body);
      }
      onClose();
      onSaved();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || "Erro ao salvar. Tente novamente.");
    } finally {
      salvandoRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Janela aoFechar={onClose} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-8 px-4 pb-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-3xl shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white">{pessoaId ? "Dados do Cliente" : "Nova Pessoa"}</h2>
          <button aria-label="Fechar" onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
        </div>

        {loadingData && (
          <EsqueletoFormulario campos={8} />
        )}

        {!loadingData && (<>
        {/* Tabs */}
        <div className="flex items-center px-6 pt-3 gap-2 border-b border-gray-100 dark:border-gray-700">
          <button type="button" onClick={() => setActiveTab("pf")} className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${activeTab === "pf" ? "bg-brand-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-gray-700"}`}>
            Pessoa Física
          </button>
          <button type="button" onClick={() => setActiveTab("pj")} className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${activeTab === "pj" ? "bg-brand-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-gray-700"}`}>
            Pessoa Jurídica
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          {formError && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{formError}</div>}

          {/* Tipo */}
          <div>
            <label className="block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-2">Tipo</label>
            <div className="flex flex-wrap gap-4">
              {([
                ["Cliente", "tipoCliente"],
                ["Fornecedor", "tipoFornecedor"],
                ["Vendedor", "tipoVendedor"],
                ["Auxiliar", "tipoAuxiliar"],
                ...(activeTab === "pf" ? [["Funcionário", "tipoFuncionario"]] : []),
                ...(hasJuridico ? [["Parte Adversa", "tipoParteAdversa"]] : []),
              ] as [string, keyof PfForm][]).map(([label, field]) => (
                <label key={field} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={!!pf[field]} onChange={(e) => setPf((p) => ({ ...p, [field]: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* ─── PESSOA FÍSICA ─── */}
          {activeTab === "pf" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-32">
                  <label htmlFor="nova-pessoa-cpf" className={labelCls}>CPF</label>
                  <input id="nova-pessoa-cpf" value={pf.cpf} onChange={(e) => { setCpfError(""); setPf((p) => ({ ...p, cpf: maskCpf(e.target.value) })); }} onBlur={() => { if (pf.cpf.replace(/\D/g,"").length === 11 && !validarCpf(pf.cpf)) setCpfError("CPF inválido"); else void checarDocumentoRepetido(pf.cpf, setCpfError); }} placeholder="000.000.000-00" className={inputCls + (cpfError ? " border-red-500 focus:ring-red-400" : "")} />
                  {cpfError && <span className="text-2xs text-red-500 mt-0.5 block">{cpfError}</span>}
                </div>
                <div className="w-52">
                  <label htmlFor="nova-pessoa-classificacao" className={labelCls}>Classificação</label>
                  <ComCadastroRapido tipo="classificacoes-clientes" nomeItem="classificação de cliente" aoCriar={(i) => { setClassificacoes((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, classificacao: i.descricao })); }}>
                    <select id="nova-pessoa-classificacao" value={pf.classificacao} onChange={(e) => setPf((p) => ({ ...p, classificacao: e.target.value }))} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {classificacoes.map(c => <option key={c.id} value={c.descricao}>{c.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div className="ml-auto flex items-center gap-4 pb-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={pf.receberEmailNf} onChange={(e) => setPf((p) => ({ ...p, receberEmailNf: e.target.checked }))} className="w-3.5 h-3.5 text-brand-600 rounded" />
                    <span className="text-xs text-gray-600 dark:text-gray-400">Receber e-Mail da NF</span>
                  </label>
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ret. ISS</span>
                  {[["false", "Não"], ["true", "Sim"]].map(([v, l]) => (
                    <label key={v} className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="retIssPf" checked={String(pf.retencaoIss) === v} onChange={() => setPf((p) => ({ ...p, retencaoIss: v === "true" }))} className="w-3 h-3 text-brand-600" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{l}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1"><label htmlFor="nova-pessoa-nome" className={labelCls}>Nome *</label><input id="nova-pessoa-nome" required value={pf.nome} onChange={(e) => setPf((p) => ({ ...p, nome: e.target.value }))} placeholder="Nome completo" className={inputCls} /></div>
                <div className="w-36"><label htmlFor="nova-pessoa-tratamento" className={labelCls}>Tratamento</label><input id="nova-pessoa-tratamento" value={pf.tratamento} onChange={(e) => setPf((p) => ({ ...p, tratamento: e.target.value }))} placeholder="Sr., Sra." className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-pasta-arq-fisico" className={labelCls}>Pasta Arq. Físico</label><input id="nova-pessoa-pasta-arq-fisico" value={pf.pastaArqFisico} onChange={(e) => setPf((p) => ({ ...p, pastaArqFisico: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-28">
                  <label htmlFor="nova-pessoa-cep" className={labelCls}>CEP {cepLoadingPf && <span className="text-brand-500 font-normal normal-case">buscando...</span>}</label>
                  <input id="nova-pessoa-cep" value={pf.cep} onChange={(e) => setPf((p) => ({ ...p, cep: e.target.value }))} onBlur={() => buscarCep(pf.cep, setCepLoadingPf, (d) => setPf((p) => ({ ...p, endereco: d.logradouro, bairro: d.bairro, cidade: d.localidade, uf: d.uf, codMunicipio: d.ibge })))} placeholder="00000-000" className={inputCls} />
                </div>
                <div className="flex-1"><label htmlFor="nova-pessoa-endereco" className={labelCls}>Endereço</label><input id="nova-pessoa-endereco" value={pf.endereco} onChange={(e) => setPf((p) => ({ ...p, endereco: e.target.value }))} placeholder="Rua, Av., etc." className={inputCls} /></div>
                <div className="w-20"><label htmlFor="nova-pessoa-n" className={labelCls}>Nº</label><input id="nova-pessoa-n" value={pf.numero} onChange={(e) => setPf((p) => ({ ...p, numero: e.target.value }))} className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-cod-municipio" className={labelCls}>Cod. Município</label><input id="nova-pessoa-cod-municipio" value={pf.codMunicipio} onChange={(e) => setPf((p) => ({ ...p, codMunicipio: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex gap-3">
                <div className="w-[378px]"><label htmlFor="nova-pessoa-complemento" className={labelCls}>Complemento</label><input id="nova-pessoa-complemento" value={pf.complemento} onChange={(e) => setPf((p) => ({ ...p, complemento: e.target.value }))} className={inputCls} /></div>
                <div className="w-[250px]"><label htmlFor="nova-pessoa-bairro" className={labelCls}>Bairro</label><input id="nova-pessoa-bairro" value={pf.bairro} onChange={(e) => setPf((p) => ({ ...p, bairro: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-[208px]"><label htmlFor="nova-pessoa-cidade" className={labelCls}>Cidade</label><input id="nova-pessoa-cidade" value={pf.cidade} onChange={(e) => setPf((p) => ({ ...p, cidade: e.target.value }))} className={inputCls} /></div>
                <div className="w-20">
                  <label htmlFor="nova-pessoa-uf" className={labelCls}>UF</label>
                  <select id="nova-pessoa-uf" value={pf.uf} onChange={(e) => setPf((p) => ({ ...p, uf: e.target.value }))} className={selectCls}>
                    <option value="">—</option>
                    {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div className="w-36 ml-4">
                  <label className={labelCls}>Sexo</label>
                  <div className="flex gap-4 mt-1.5">
                    {[["M", "Masc."], ["F", "Fem."]].map(([v, l]) => (
                      <label key={v} className="flex items-center gap-1.5 cursor-pointer">
                        <input type="radio" name="sexoPf" value={v} checked={pf.sexo === v} onChange={() => setPf((p) => ({ ...p, sexo: v }))} className="w-3.5 h-3.5 text-brand-600" />
                        <span className="text-xs text-gray-700 dark:text-gray-300">{l}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-[328px]"><label htmlFor="nova-pessoa-email" className={labelCls}>eMail</label><input id="nova-pessoa-email" type="email" value={pf.email} onChange={(e) => setPf((p) => ({ ...p, email: e.target.value }))} placeholder="email@dominio.com" className={inputCls} /></div>
                <div className="w-40">
                  <label htmlFor="nova-pessoa-estado-civil" className={labelCls}>Estado Civil</label>
                  <select id="nova-pessoa-estado-civil" value={pf.estadoCivil} onChange={(e) => setPf((p) => ({ ...p, estadoCivil: e.target.value }))} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {["Solteiro(a)","Casado(a)","Separado(a)","Desquitado(a)","Divorciado(a)","Viúvo(a)"].map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
                <div className="w-[154px]">
                  <label htmlFor="nova-pessoa-vendedor-parceiro" className={labelCls}>Vendedor/Parceiro</label>
                  <select id="nova-pessoa-vendedor-parceiro" value={pf.vendedorParceiro} onChange={(e) => setPf((p) => ({ ...p, vendedorParceiro: e.target.value }))} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {vendedores.map(v => <option key={v.id} value={String(v.id)}>{v.nome}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-32"><label htmlFor="nova-pessoa-telefone" className={labelCls}>Telefone</label><input id="nova-pessoa-telefone" value={pf.telefone} onChange={(e) => setPf((p) => ({ ...p, telefone: maskPhone(e.target.value) }))} placeholder="(61) 3333-3333" className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-celular" className={labelCls}>Celular</label><input id="nova-pessoa-celular" value={pf.celular} onChange={(e) => setPf((p) => ({ ...p, celular: maskPhone(e.target.value) }))} placeholder="(61) 99999-9999" className={inputCls} /></div>
                <div className="w-36"><label htmlFor="nova-pessoa-data-de-nascimento" className={labelCls}>Data de Nascimento</label><DateInput id="nova-pessoa-data-de-nascimento" value={pf.dataNascimento} onChange={(e) => setPf((p) => ({ ...p, dataNascimento: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-40"><label htmlFor="nova-pessoa-rg" className={labelCls}>RG</label><input id="nova-pessoa-rg" value={pf.rg} onChange={(e) => setPf((p) => ({ ...p, rg: e.target.value }))} className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-orgao" className={labelCls}>Órgão</label><input id="nova-pessoa-orgao" value={pf.orgaoRg} onChange={(e) => setPf((p) => ({ ...p, orgaoRg: e.target.value }))} placeholder="SSP/DF" className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-ctps" className={labelCls}>CTPS</label><input id="nova-pessoa-ctps" value={pf.ctps} onChange={(e) => setPf((p) => ({ ...p, ctps: e.target.value }))} className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-nit" className={labelCls}>NIT</label><input id="nova-pessoa-nit" value={pf.nit} onChange={(e) => setPf((p) => ({ ...p, nit: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="nova-pessoa-profissao" className={labelCls}>Profissão</label>
                  <ComCadastroRapido tipo="profissoes" nomeItem="profissão" aoCriar={(i) => { setProfissoes((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, profissao: i.descricao })); }}>
                    <select id="nova-pessoa-profissao" value={pf.profissao} onChange={(e) => setPf((p) => ({ ...p, profissao: e.target.value }))} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {profissoes.map(p => <option key={p.id} value={p.descricao}>{p.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div><label htmlFor="nova-pessoa-naturalidade" className={labelCls}>Naturalidade</label><input id="nova-pessoa-naturalidade" value={pf.naturalidade} onChange={(e) => setPf((p) => ({ ...p, naturalidade: e.target.value }))} className={inputCls} /></div>
                <div><label htmlFor="nova-pessoa-nacionalidade" className={labelCls}>Nacionalidade</label><input id="nova-pessoa-nacionalidade" value={pf.nacionalidade} onChange={(e) => setPf((p) => ({ ...p, nacionalidade: e.target.value }))} placeholder="Brasileiro(a)" className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-[420px]"><label htmlFor="nova-pessoa-conjuge" className={labelCls}>Cônjuge</label><input id="nova-pessoa-conjuge" value={pf.conjuge} onChange={(e) => setPf((p) => ({ ...p, conjuge: e.target.value }))} className={inputCls} /></div>
                <div className="w-36"><label htmlFor="nova-pessoa-nasc-conjuge" className={labelCls}>Nasc. Cônjuge</label><DateInput id="nova-pessoa-nasc-conjuge" value={pf.nascimentoConjuge} onChange={(e) => setPf((p) => ({ ...p, nascimentoConjuge: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex gap-3">
                <div className="flex-1"><label htmlFor="nova-pessoa-nome-da-mae" className={labelCls}>Nome da Mãe</label><input id="nova-pessoa-nome-da-mae" value={pf.nomeMae} onChange={(e) => setPf((p) => ({ ...p, nomeMae: e.target.value }))} className={inputCls} /></div>
                <div className="flex-1"><label htmlFor="nova-pessoa-nome-do-pai" className={labelCls}>Nome do Pai</label><input id="nova-pessoa-nome-do-pai" value={pf.nomePai} onChange={(e) => setPf((p) => ({ ...p, nomePai: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1">
                  <label htmlFor="nova-pessoa-ramo-da-atividade" className={labelCls}>Ramo da Atividade</label>
                  <ComCadastroRapido tipo="ramos-atividade" nomeItem="ramo da atividade" aoCriar={(i) => { setRamosAtividade((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, ramoAtividade: i.descricao })); }}>
                    <select id="nova-pessoa-ramo-da-atividade" value={pf.ramoAtividade} onChange={(e) => setPf((p) => ({ ...p, ramoAtividade: e.target.value }))} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {ramosAtividade.map(r => <option key={r.id} value={r.descricao}>{r.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                {(user?.isMasterTenant || user?.modules?.includes("juridico")) && (
                  <div className="flex-1">
                    <label htmlFor="nova-pessoa-tabela-de-honorarios" className={labelCls}>Tabela de Honorários</label>
                    <ComCadastroRapido tipo="tabela-honorarios" nomeItem="tabela de honorários" aoCriar={(i) => { setTabelasHonorarios((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, tabelaHonorarios: i.descricao })); }}>
                      <select id="nova-pessoa-tabela-de-honorarios" value={pf.tabelaHonorarios} onChange={(e) => setPf((p) => ({ ...p, tabelaHonorarios: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {tabelasHonorarios.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                )}
                <div className="w-32"><label htmlFor="nova-pessoa-valor-hora" className={labelCls}>Valor-hora</label><input id="nova-pessoa-valor-hora" value={pf.valorHora} onChange={(e) => setPf((p) => ({ ...p, valorHora: e.target.value }))} placeholder="R$ 0,00" className={inputCls} /></div>
                <div className="w-36"><label htmlFor="nova-pessoa-matricula" className={labelCls}>Matrícula</label><input id="nova-pessoa-matricula" value={pf.matricula} onChange={(e) => setPf((p) => ({ ...p, matricula: e.target.value }))} className={inputCls} /></div>
              </div>
              <div><label htmlFor="nova-pessoa-observacoes" className={labelCls}>Observações</label><textarea id="nova-pessoa-observacoes" value={pf.observacoes} onChange={(e) => setPf((p) => ({ ...p, observacoes: e.target.value }))} placeholder="Observações gerais..." className={textareaCls} /></div>
            </div>
          )}

          {/* ─── PESSOA JURÍDICA ─── */}
          {activeTab === "pj" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-52">
                  <label htmlFor="nova-pessoa-cnpj" className={labelCls}>CNPJ</label>
                  <input id="nova-pessoa-cnpj" value={pj.cnpj} onChange={(e) => { setCnpjError(""); setPj((p) => ({ ...p, cnpj: maskCnpj(e.target.value) })); }} onBlur={() => { if (pj.cnpj.replace(/\D/g,"").length === 14 && !validarCnpj(pj.cnpj)) setCnpjError("CNPJ inválido"); else void checarDocumentoRepetido(pj.cnpj, setCnpjError); }} placeholder="00.000.000/0000-00" className={inputCls + (cnpjError ? " border-red-500 focus:ring-red-400" : "")} />
                  {cnpjError && <span className="text-2xs text-red-500 mt-0.5 block">{cnpjError}</span>}
                </div>
                <div className="ml-auto flex items-center gap-4 pb-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={pj.receberEmailNf} onChange={(e) => setPj((p) => ({ ...p, receberEmailNf: e.target.checked }))} className="w-3.5 h-3.5 text-brand-600 rounded" />
                    <span className="text-xs text-gray-600 dark:text-gray-400">Receber e-Mail da NF</span>
                  </label>
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ret. ISS</span>
                  {[["false", "Não"], ["true", "Sim"]].map(([v, l]) => (
                    <label key={v} className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="retIssPj" checked={String(pj.retencaoIss) === v} onChange={() => setPj((p) => ({ ...p, retencaoIss: v === "true" }))} className="w-3 h-3 text-brand-600" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{l}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1"><label htmlFor="nova-pessoa-inscricao-estadual" className={labelCls}>Inscrição Estadual</label><input id="nova-pessoa-inscricao-estadual" value={pj.inscricaoEstadual} onChange={(e) => setPj((p) => ({ ...p, inscricaoEstadual: e.target.value }))} className={inputCls} /></div>
                <div className="flex-1"><label htmlFor="nova-pessoa-inscricao-municipal" className={labelCls}>Inscrição Municipal</label><input id="nova-pessoa-inscricao-municipal" value={pj.inscricaoMunicipal} onChange={(e) => setPj((p) => ({ ...p, inscricaoMunicipal: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-64">
                  <label htmlFor="nova-pessoa-contribuinte" className={labelCls}>Contribuinte</label>
                  <select id="nova-pessoa-contribuinte" value={pj.contribuinte} onChange={(e) => setPj((p) => ({ ...p, contribuinte: e.target.value }))} className={selectCls}>
                    <option value="">— Selecione —</option>
                    <option value="1">1 - Contribuinte do ICMS</option>
                    <option value="2">2 - Contribuinte INSENTO</option>
                    <option value="3">3 - NÃO Contribuinte</option>
                  </select>
                </div>
                <div className="w-40">
                  <label htmlFor="nova-pessoa-classificacao-2" className={labelCls}>Classificação</label>
                  <ComCadastroRapido tipo="classificacoes-clientes" nomeItem="classificação de cliente" aoCriar={(i) => { setClassificacoes((l) => comItemNovo(l, i)); setPj((p) => ({ ...p, classificacao: i.descricao })); }}>
                    <select id="nova-pessoa-classificacao-2" value={pj.classificacao} onChange={(e) => setPj((p) => ({ ...p, classificacao: e.target.value }))} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {classificacoes.map(c => <option key={c.id} value={c.descricao}>{c.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div className="w-32"><label htmlFor="nova-pessoa-pasta-arq-fisico-2" className={labelCls}>Pasta Arq. Físico</label><input id="nova-pessoa-pasta-arq-fisico-2" value={pj.pastaArqFisico} onChange={(e) => setPj((p) => ({ ...p, pastaArqFisico: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-[2]"><label htmlFor="nova-pessoa-razao-social" className={labelCls}>Razão Social *</label><input id="nova-pessoa-razao-social" required value={pj.razaoSocial} onChange={(e) => setPj((p) => ({ ...p, razaoSocial: e.target.value }))} className={inputCls} /></div>
                <div className="flex-1"><label htmlFor="nova-pessoa-fantasia" className={labelCls}>Fantasia</label><input id="nova-pessoa-fantasia" value={pj.fantasia} onChange={(e) => setPj((p) => ({ ...p, fantasia: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-28">
                  <label htmlFor="nova-pessoa-cep-2" className={labelCls}>CEP {cepLoadingPj && <span className="text-brand-500 font-normal normal-case">buscando...</span>}</label>
                  <input id="nova-pessoa-cep-2" value={pj.cep} onChange={(e) => setPj((p) => ({ ...p, cep: e.target.value }))} onBlur={() => buscarCep(pj.cep, setCepLoadingPj, (d) => setPj((p) => ({ ...p, endereco: d.logradouro, bairro: d.bairro, cidade: d.localidade, uf: d.uf, codMunicipio: d.ibge })))} placeholder="00000-000" className={inputCls} />
                </div>
                <div className="flex-1"><label htmlFor="nova-pessoa-endereco-2" className={labelCls}>Endereço</label><input id="nova-pessoa-endereco-2" value={pj.endereco} onChange={(e) => setPj((p) => ({ ...p, endereco: e.target.value }))} placeholder="Rua, Av., etc." className={inputCls} /></div>
                <div className="w-20"><label htmlFor="nova-pessoa-n-2" className={labelCls}>Nº</label><input id="nova-pessoa-n-2" value={pj.numero} onChange={(e) => setPj((p) => ({ ...p, numero: e.target.value }))} className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-cod-municipio-2" className={labelCls}>Cod. Município</label><input id="nova-pessoa-cod-municipio-2" value={pj.codMunicipio} onChange={(e) => setPj((p) => ({ ...p, codMunicipio: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1"><label htmlFor="nova-pessoa-complemento-2" className={labelCls}>Complemento</label><input id="nova-pessoa-complemento-2" value={pj.complemento} onChange={(e) => setPj((p) => ({ ...p, complemento: e.target.value }))} className={inputCls} /></div>
                <div className="flex-1"><label htmlFor="nova-pessoa-bairro-2" className={labelCls}>Bairro</label><input id="nova-pessoa-bairro-2" value={pj.bairro} onChange={(e) => setPj((p) => ({ ...p, bairro: e.target.value }))} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-[208px]"><label htmlFor="nova-pessoa-cidade-2" className={labelCls}>Cidade</label><input id="nova-pessoa-cidade-2" value={pj.cidade} onChange={(e) => setPj((p) => ({ ...p, cidade: e.target.value }))} className={inputCls} /></div>
                <div className="w-20">
                  <label htmlFor="nova-pessoa-uf-2" className={labelCls}>UF</label>
                  <select id="nova-pessoa-uf-2" value={pj.uf} onChange={(e) => setPj((p) => ({ ...p, uf: e.target.value }))} className={selectCls}>
                    <option value="">—</option>
                    {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div className="w-32">
                  <label htmlFor="nova-pessoa-cnae" className={labelCls + " flex items-center gap-1"}>CNAE <a href="https://cnae.ibge.gov.br/" target="_blank" rel="noopener noreferrer" title="Consulta CNAE" className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-brand-500 text-white text-3xs font-bold hover:bg-brand-600 transition flex-shrink-0">?</a></label>
                  <input id="nova-pessoa-cnae" value={pj.cnae} onChange={(e) => setPj((p) => ({ ...p, cnae: e.target.value }))} placeholder="0000-0/00" className={inputCls} />
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1"><label htmlFor="nova-pessoa-email-2" className={labelCls}>eMail</label><input id="nova-pessoa-email-2" type="email" value={pj.email} onChange={(e) => setPj((p) => ({ ...p, email: e.target.value }))} placeholder="email@empresa.com" className={inputCls} /></div>
                <div className="flex-1"><label htmlFor="nova-pessoa-site" className={labelCls}>Site</label><input id="nova-pessoa-site" value={pj.site} onChange={(e) => setPj((p) => ({ ...p, site: e.target.value }))} placeholder="www.empresa.com.br" className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="w-32"><label htmlFor="nova-pessoa-telefone-2" className={labelCls}>Telefone</label><input id="nova-pessoa-telefone-2" value={pj.telefone} onChange={(e) => setPj((p) => ({ ...p, telefone: maskPhone(e.target.value) }))} placeholder="(61) 3333-3333" className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-celular-2" className={labelCls}>Celular</label><input id="nova-pessoa-celular-2" value={pj.celular} onChange={(e) => setPj((p) => ({ ...p, celular: maskPhone(e.target.value) }))} placeholder="(61) 99999-9999" className={inputCls} /></div>
                <div className="w-32">
                  <label htmlFor="nova-pessoa-vendedor-parceiro-2" className={labelCls}>Vendedor/Parceiro</label>
                  <select id="nova-pessoa-vendedor-parceiro-2" value={pj.vendedorParceiro} onChange={(e) => setPj((p) => ({ ...p, vendedorParceiro: e.target.value }))} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {vendedores.map(v => <option key={v.id} value={String(v.id)}>{v.nome}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1"><label htmlFor="nova-pessoa-representante" className={labelCls}>Representante</label><input id="nova-pessoa-representante" value={pj.representante} onChange={(e) => setPj((p) => ({ ...p, representante: e.target.value }))} className={inputCls} /></div>
                <div className="w-36"><label htmlFor="nova-pessoa-cargo" className={labelCls}>Cargo</label><input id="nova-pessoa-cargo" value={pj.cargo} onChange={(e) => setPj((p) => ({ ...p, cargo: e.target.value }))} className={inputCls} /></div>
                <div className="w-36"><label htmlFor="nova-pessoa-celular-repres" className={labelCls}>Celular Repres.</label><input id="nova-pessoa-celular-repres" value={pj.celularRepresentante} onChange={(e) => setPj((p) => ({ ...p, celularRepresentante: maskPhone(e.target.value) }))} placeholder="(61) 99999-9999" className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex-1">
                  <label htmlFor="nova-pessoa-ramo-da-atividade-2" className={labelCls}>Ramo da Atividade</label>
                  <ComCadastroRapido tipo="ramos-atividade" nomeItem="ramo da atividade" aoCriar={(i) => { setRamosAtividade((l) => comItemNovo(l, i)); setPj((p) => ({ ...p, ramoAtividade: i.descricao })); }}>
                    <select id="nova-pessoa-ramo-da-atividade-2" value={pj.ramoAtividade} onChange={(e) => setPj((p) => ({ ...p, ramoAtividade: e.target.value }))} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {ramosAtividade.map(r => <option key={r.id} value={r.descricao}>{r.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                {(user?.isMasterTenant || user?.modules?.includes("juridico")) && (
                  <div className="flex-1">
                    <label htmlFor="nova-pessoa-tabela-de-honorarios-2" className={labelCls}>Tabela de Honorários</label>
                    <ComCadastroRapido tipo="tabela-honorarios" nomeItem="tabela de honorários" aoCriar={(i) => { setTabelasHonorarios((l) => comItemNovo(l, i)); setPj((p) => ({ ...p, tabelaHonorarios: i.descricao })); }}>
                      <select id="nova-pessoa-tabela-de-honorarios-2" value={pj.tabelaHonorarios} onChange={(e) => setPj((p) => ({ ...p, tabelaHonorarios: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {tabelasHonorarios.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                )}
                <div className="w-32"><label htmlFor="nova-pessoa-valor-hora-2" className={labelCls}>Valor-hora</label><input id="nova-pessoa-valor-hora-2" value={pj.valorHora} onChange={(e) => setPj((p) => ({ ...p, valorHora: e.target.value }))} placeholder="R$ 0,00" className={inputCls} /></div>
                <div className="w-32"><label htmlFor="nova-pessoa-codigo-contabil" className={labelCls}>Código Contábil</label><input id="nova-pessoa-codigo-contabil" value={pj.codigoContabil} onChange={(e) => setPj((p) => ({ ...p, codigoContabil: e.target.value }))} className={inputCls} /></div>
              </div>
              <div><label htmlFor="nova-pessoa-observacoes-2" className={labelCls}>Observações</label><textarea id="nova-pessoa-observacoes-2" value={pj.observacoes} onChange={(e) => setPj((p) => ({ ...p, observacoes: e.target.value }))} placeholder="Observações gerais..." className={textareaCls} /></div>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">Cancelar</button>
            {(pessoaId ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2">
              {saving && <Loader2 size={16} className="animate-spin" />}
              Gravar
            </button>}
          </div>
        </form>
        </>)}
      </div>
    </Janela>
  );
}
