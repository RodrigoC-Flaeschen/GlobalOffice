/*
 * ConfigNfsePage — configuração da NFS-e de cada empresa, com o bloco da
 * reforma tributária 2026 (IBS/CBS).
 * Rota: /financeiro/config/nfse · API: /v1/financeiro/config/nfse
 */
import { useCallback, useEffect, useState } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  sectionTitleCls,
  formAlertCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePermission } from "../../../hooks/usePermission";
import { Toast } from "../../../components/common/Toast";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoFormulario } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";

/** Mesmos códigos de backend/src/common/fiscal/reforma-tributaria.ts (leiaute nacional da NFS-e). */
const FINALIDADES = [
  { valor: "0", rotulo: "NFS-e regular" },
  { valor: "1", rotulo: "NFS-e de crédito" },
  { valor: "2", rotulo: "NFS-e de débito" },
];
const REGIMES_SN = [
  { valor: "1", rotulo: "Tributos federais e municipal pelo Simples Nacional" },
  { valor: "2", rotulo: "Tributos federais pelo Simples Nacional e ISS pela NFS-e" },
  { valor: "3", rotulo: "Tributos federais e municipal pela NFS-e (fora do Simples)" },
];

interface ConfigApi {
  municipio: string | null;
  ambiente: string;
  usuarioWebservice: string | null;
  senhaWebservice: string;
  serieRps: string | null;
  proximoNumeroRps: number | null;
  aliquotaIss: number | null;
  codigoServico: string | null;
  finalidade: number;
  regimeApuracaoSn: number | null;
  percentualTributosSn: number | null;
}

interface EmpresaNfse {
  empresaId: number;
  empresa: string;
  principal: boolean;
  simplesNacional: boolean;
  config: ConfigApi | null;
}

const vazio = {
  municipio: "",
  ambiente: "homologacao",
  usuarioWebservice: "",
  senhaWebservice: "",
  serieRps: "",
  proximoNumeroRps: "",
  aliquotaIss: "",
  codigoServico: "",
  finalidade: "0",
  regimeApuracaoSn: "",
  percentualTributosSn: "",
};
type Form = typeof vazio;

const texto = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const paraForm = (c: ConfigApi | null): Form =>
  c
    ? {
        municipio: texto(c.municipio),
        ambiente: c.ambiente,
        usuarioWebservice: texto(c.usuarioWebservice),
        senhaWebservice: c.senhaWebservice,
        serieRps: texto(c.serieRps),
        proximoNumeroRps: texto(c.proximoNumeroRps),
        aliquotaIss: texto(c.aliquotaIss).replace(".", ","),
        codigoServico: texto(c.codigoServico),
        finalidade: String(c.finalidade),
        regimeApuracaoSn: texto(c.regimeApuracaoSn),
        percentualTributosSn: texto(c.percentualTributosSn).replace(".", ","),
      }
    : { ...vazio };

/** "2,5" → 2.5; vazio → null. */
const numero = (v: string) => {
  if (!v.trim()) return null;
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export default function ConfigNfsePage() {
  const pode = usePermission("config-nfse");
  const [empresas, setEmpresas] = useState<EmpresaNfse[]>([]);
  const [empresaId, setEmpresaId] = useState<number | null>(null);
  const [form, setForm] = useState<Form>(vazio);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const { toast, showToast } = useToast();

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/config/nfse");
      const lista: EmpresaNfse[] = res.data?.data ?? res.data ?? [];
      setEmpresas(lista);
      const inicial = lista.find((e) => e.principal) ?? lista[0];
      setEmpresaId((atual) => atual ?? inicial?.empresaId ?? null);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const empresa = empresas.find((e) => e.empresaId === empresaId) ?? null;
  useEffect(() => {
    setForm(paraForm(empresa?.config ?? null));
    setErro("");
  }, [empresa]);

  const set = (campo: keyof Form, valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  const gravar = async () => {
    if (!empresa) return;
    setErro("");
    const aliquotaIss = numero(form.aliquotaIss);
    const percentualTributosSn = empresa.simplesNacional ? numero(form.percentualTributosSn) : null;
    if (Number.isNaN(aliquotaIss) || Number.isNaN(percentualTributosSn)) {
      setErro("Confira os percentuais: use números, como 2,50.");
      return;
    }
    if (empresa.simplesNacional && !form.regimeApuracaoSn) {
      setErro("Empresa do Simples Nacional: informe o regime de apuração.");
      return;
    }
    setGravando(true);
    try {
      const res = await api.put(`/v1/financeiro/config/nfse/${empresa.empresaId}`, {
        municipio: form.municipio,
        ambiente: form.ambiente,
        usuarioWebservice: form.usuarioWebservice,
        senhaWebservice: form.senhaWebservice,
        serieRps: form.serieRps,
        proximoNumeroRps: form.proximoNumeroRps ? Number(form.proximoNumeroRps) : null,
        aliquotaIss,
        codigoServico: form.codigoServico,
        finalidade: Number(form.finalidade),
        regimeApuracaoSn: empresa.simplesNacional && form.regimeApuracaoSn ? Number(form.regimeApuracaoSn) : null,
        percentualTributosSn,
      });
      const config: ConfigApi = res.data?.data ?? res.data;
      setEmpresas((lista) => lista.map((e) => (e.empresaId === empresa.empresaId ? { ...e, config } : e)));
      showToast("success", "Configuração da NFS-e gravada.");
    } catch (e) {
      setErro(getErrorMessage(e) || "Não foi possível gravar a configuração.");
    } finally {
      setGravando(false);
    }
  };

  const campo = (id: keyof Form, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`config-nfse-${id}`} className={labelCls}>{rotulo}</label>
      <input
        id={`config-nfse-${id}`}
        className={inputCls}
        value={form[id]}
        onChange={(e) => set(id, e.target.value)}
        disabled={!pode.canEdit}
        {...props}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configuração de NFS-e</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Dados de emissão da nota de serviço de cada empresa.</p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        {carregando ? (
          <EsqueletoFormulario campos={8} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="a configuração da NFS-e" aoTentarDeNovo={carregar} />
        ) : empresas.length === 0 ? (
          <ListaVazia titulo="Nenhuma empresa cadastrada" descricao="Cadastre a empresa em Cadastros > Empresas para configurar a NFS-e." />
        ) : (
          <div className="space-y-6">
            <div className="max-w-md">
              <label htmlFor="config-nfse-empresa" className={labelCls}>Empresa</label>
              <select
                id="config-nfse-empresa"
                className={selectCls}
                value={empresaId ?? ""}
                onChange={(e) => setEmpresaId(Number(e.target.value))}
              >
                {empresas.map((e) => (
                  <option key={e.empresaId} value={e.empresaId}>{e.empresa}{e.principal ? " (principal)" : ""}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {campo("municipio", "Município", { placeholder: "Nome do município" })}
              <div>
                <label htmlFor="config-nfse-ambiente" className={labelCls}>Ambiente</label>
                <select id="config-nfse-ambiente" className={selectCls} value={form.ambiente} onChange={(e) => set("ambiente", e.target.value)} disabled={!pode.canEdit}>
                  <option value="homologacao">Homologação (testes)</option>
                  <option value="producao">Produção</option>
                </select>
              </div>
              {campo("usuarioWebservice", "Usuário do webservice", { autoComplete: "off" })}
              {campo("senhaWebservice", "Senha do webservice", { type: "password", autoComplete: "new-password" })}
              {campo("serieRps", "Série do RPS", { placeholder: "Ex: 1" })}
              {campo("proximoNumeroRps", "Próximo número do RPS", { inputMode: "numeric", placeholder: "Ex: 1" })}
              {campo("aliquotaIss", "Alíquota do ISS (%)", { inputMode: "decimal", placeholder: "Ex: 2,00" })}
              {campo("codigoServico", "Código do serviço", { placeholder: "Ex: 17.14" })}
            </div>

            <fieldset className="space-y-4 border-t border-gray-100 dark:border-gray-700 pt-4">
              <legend className={sectionTitleCls}>Reforma tributária 2026 (IBS/CBS)</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="config-nfse-finalidade" className={labelCls}>Finalidade da emissão</label>
                  <select id="config-nfse-finalidade" className={selectCls} value={form.finalidade} onChange={(e) => set("finalidade", e.target.value)} disabled={!pode.canEdit}>
                    {FINALIDADES.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
                  </select>
                </div>
                {empresa?.simplesNacional ? (
                  <>
                    <div>
                      <label htmlFor="config-nfse-regimeApuracaoSn" className={labelCls}>Regime de apuração do Simples Nacional</label>
                      <select id="config-nfse-regimeApuracaoSn" className={selectCls} value={form.regimeApuracaoSn} onChange={(e) => set("regimeApuracaoSn", e.target.value)} disabled={!pode.canEdit}>
                        <option value="">Selecione</option>
                        {REGIMES_SN.map((r) => <option key={r.valor} value={r.valor}>{r.rotulo}</option>)}
                      </select>
                    </div>
                    {campo("percentualTributosSn", "% total de tributos do Simples Nacional", { inputMode: "decimal", placeholder: "Ex: 6,00" })}
                  </>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-gray-400 self-end pb-2">
                    Regime de apuração e % de tributos só se aplicam a empresas do Simples Nacional.
                  </p>
                )}
              </div>
            </fieldset>

            {erro && <div role="alert" className={formAlertCls}>{erro}</div>}

            {pode.canEdit && (
              <div className="flex justify-end pt-4 border-t border-gray-100 dark:border-gray-700">
                <Botao onClick={gravar} carregando={gravando}>Gravar</Botao>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
