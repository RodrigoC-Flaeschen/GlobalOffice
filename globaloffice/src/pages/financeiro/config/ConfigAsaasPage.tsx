/*
 * ConfigAsaasPage — Financeiro > Configurações > Configurar ASAAS.
 * Planos de cobrança ASAAS por módulo e modalidade, ligados a um serviço do cadastro,
 * com a descrição comercial. Por enquanto só o cadastro: a comunicação com a ASAAS vem depois.
 * Rota: /financeiro/config/asaas
 */
import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { Info, Pencil, Plus, Save, Trash2, Wallet, X } from "lucide-react";
import { api, getErrorMessage } from "../../../services/api";
import {
  iconBtnCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  selectCls,
  tableCardCls,
  tdAcoesCls,
  tdCls,
  textareaCls,
  thAcoesCls,
  thCls,
  trRowCls,
} from "../../../styles/form";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePermission } from "../../../hooks/usePermission";
import { formatarMoeda } from "../../../utils/formatar";

interface Plano {
  id: number;
  modulo: string;
  modalidade: string;
  servicoId: number | null;
  servicoDescricao: string | null;
  servicoValor: string | null;
  descricaoComercial: string | null;
  ativo: boolean;
}

interface Servico {
  id: number;
  descricao: string;
  valor: string | number | null;
}

const MODULOS: Record<string, string> = {
  juridico: "Jurídico",
  financeiro: "Financeiro",
  administrativo: "Administrativo",
  crm: "CRM",
};
const MODALIDADES: Record<string, string> = {
  mensal: "Mensal",
  trimestral: "Trimestral",
  semestral: "Semestral",
  anual: "Anual",
};

const FORM_VAZIO = { modulo: "", modalidade: "", servicoId: "", descricaoComercial: "", ativo: true };

export default function ConfigAsaasPage() {
  const pode = usePermission("config-asaas");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [editando, setEditando] = useState<number | "novo" | null>(null);
  const [form, setForm] = useState(FORM_VAZIO);
  const [erroForm, setErroForm] = useState("");
  const [gravando, setGravando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(false);
    try {
      const r = await api.get("/v1/financeiro/config/asaas/planos");
      setPlanos((r.data?.data ?? r.data) as Plano[]);
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    // Lista de serviços para o vínculo; sem acesso a ela, o plano fica sem serviço.
    api.get("/v1/cadastros/servicos")
      .then((r) => setServicos((r.data?.data ?? r.data) as Servico[]))
      .catch(() => setServicos([]));
  }, [carregar]);

  const abrir = (p?: Plano) => {
    setErroForm("");
    setForm(p
      ? { modulo: p.modulo, modalidade: p.modalidade, servicoId: p.servicoId ? String(p.servicoId) : "", descricaoComercial: p.descricaoComercial ?? "", ativo: p.ativo }
      : FORM_VAZIO);
    setEditando(p ? p.id : "novo");
  };

  const gravar = async () => {
    if (!form.modulo || !form.modalidade) {
      setErroForm("Escolha o módulo e a modalidade.");
      return;
    }
    const payload = {
      modulo: form.modulo,
      modalidade: form.modalidade,
      servicoId: form.servicoId ? Number(form.servicoId) : null,
      descricaoComercial: form.descricaoComercial.trim() || null,
      ativo: form.ativo,
    };
    setGravando(true);
    try {
      if (editando === "novo") await api.post("/v1/financeiro/config/asaas/planos", payload);
      else await api.put(`/v1/financeiro/config/asaas/planos/${editando}`, payload);
      showToast("success", "Plano gravado.");
      setEditando(null);
      void carregar();
    } catch (err) {
      setErroForm(isAxiosError(err) && err.response?.status === 409 ? getErrorMessage(err) : "Erro ao gravar o plano. Tente novamente.");
    } finally {
      setGravando(false);
    }
  };

  const remover = (p: Plano) => {
    askConfirm({
      message: `Remover o plano ${MODULOS[p.modulo] ?? p.modulo} ${MODALIDADES[p.modalidade]?.toLowerCase() ?? p.modalidade}?`,
      onConfirm: async () => {
        try {
          await api.delete(`/v1/financeiro/config/asaas/planos/${p.id}`);
          showToast("success", "Plano removido.");
          void carregar();
        } catch {
          showToast("error", "Erro ao remover o plano. Tente novamente.");
        } finally {
          closeDialog();
        }
      },
    });
  };

  const servicoValor = (v: string | number | null) => (v === null || v === "" ? "—" : formatarMoeda(Number(v)));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Configurar ASAAS</h1>
        {pode.canCreate && (
          <Botao onClick={() => abrir()} icone={<Plus size={16} />}>Novo plano</Botao>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-900/20">
        <Info size={18} className="mt-0.5 shrink-0 text-sky-600" />
        <p className="text-sm text-sky-800 dark:text-sky-200">
          Cadastre aqui os planos de cobrança de cada módulo e modalidade, ligados a um serviço do cadastro.
          A emissão das cobranças pela ASAAS será ligada numa próxima etapa.
        </p>
      </div>

      <div className={tableCardCls}>
        {erro ? (
          <ErroCarregamento oQue="os planos" aoTentarDeNovo={carregar} />
        ) : carregando ? (
          <EsqueletoTabela colunas={6} />
        ) : planos.length === 0 ? (
          <ListaVazia
            titulo="Nenhum plano cadastrado"
            descricao="Cadastre o primeiro plano de cobrança."
            icone={<Wallet size={32} />}
            acao={pode.canCreate ? { rotulo: "Novo plano", aoClicar: () => abrir(), icone: <Plus size={15} /> } : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className={thCls}>Módulo</th>
                  <th className={thCls}>Modalidade</th>
                  <th className={thCls}>Serviço</th>
                  <th className={thCls}>Valor do serviço</th>
                  <th className={thCls}>Situação</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {planos.map((p) => (
                  <tr key={p.id} className={trRowCls}>
                    <td className={tdCls}>{MODULOS[p.modulo] ?? p.modulo}</td>
                    <td className={tdCls}>{MODALIDADES[p.modalidade] ?? p.modalidade}</td>
                    <td className={tdCls}>{p.servicoDescricao ?? "—"}</td>
                    <td className={tdCls}>{servicoValor(p.servicoValor)}</td>
                    <td className={tdCls}>
                      <EtiquetaStatus status={p.ativo ? "Ativo" : "Inativo"} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        {pode.canEdit && (
                          <button aria-label="Editar" title="Editar" onClick={() => abrir(p)} className={iconBtnCls}><Pencil size={15} /></button>
                        )}
                        {pode.canDelete && (
                          <button aria-label="Remover" title="Remover" onClick={() => remover(p)} className={iconBtnCls}><Trash2 size={15} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editando !== null && (
        <Janela aoFechar={() => setEditando(null)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-lg`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editando === "novo" ? "Novo plano" : "Editar plano"}</h2>
              <button aria-label="Fechar" onClick={() => setEditando(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {erroForm && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20">{erroForm}</p>}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="asaas-modulo" className={labelCls}>Módulo *</label>
                  <select id="asaas-modulo" className={selectCls} value={form.modulo} onChange={(e) => setForm({ ...form, modulo: e.target.value })}>
                    <option value="">Selecione...</option>
                    {Object.entries(MODULOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="asaas-modalidade" className={labelCls}>Modalidade *</label>
                  <select id="asaas-modalidade" className={selectCls} value={form.modalidade} onChange={(e) => setForm({ ...form, modalidade: e.target.value })}>
                    <option value="">Selecione...</option>
                    {Object.entries(MODALIDADES).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="asaas-servico" className={labelCls}>Serviço (materiais e serviços)</label>
                <select id="asaas-servico" className={selectCls} value={form.servicoId} onChange={(e) => setForm({ ...form, servicoId: e.target.value })}>
                  <option value="">Sem serviço</option>
                  {servicos.map((s) => (
                    <option key={s.id} value={String(s.id)}>{s.descricao} ({servicoValor(s.valor)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asaas-descricao" className={labelCls}>Descrição comercial</label>
                <textarea id="asaas-descricao" rows={4} className={textareaCls} value={form.descricaoComercial}
                  onChange={(e) => setForm({ ...form, descricaoComercial: e.target.value })}
                  placeholder="Texto que o cliente vê na cobrança" />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
                Plano ativo
              </label>
            </div>
            <div className={modalFooterCls}>
              <Botao variante="secundario" onClick={() => setEditando(null)}>Cancelar</Botao>
              <Botao onClick={gravar} carregando={gravando} icone={<Save size={16} />}>Gravar</Botao>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
