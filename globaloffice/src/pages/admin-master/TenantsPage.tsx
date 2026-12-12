/*
 * TenantsPage for GlobalOffice (admin-master only)
 * Full CRUD for tenants (escritórios) with module management
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Building2,
  X,
  Check,
  Search,
} from "lucide-react";
import { tenantsService } from "../../services/tenants.service";
import { Tenant, CreateTenantDto, TenantStatus, TenantModuleInput } from "../../types/tenant.types";
import { getErrorMessage } from "../../services/api";
import { inputCls, labelCls, thAcoesCls, tdAcoesCls, iconBtnCls } from '../../styles/form';
import { useToast } from '../../hooks/useToast';
import { Toast } from '../../components/common/Toast';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Pagination } from '../../components/common/Pagination';

type ModalMode = null | "create" | "edit";

const STATUS_BADGE: Record<TenantStatus, string> = {
  ativo: "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  inativo: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
  suspenso: "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400",
  trial: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400",
};

const STATUS_LABELS: Record<TenantStatus, string> = {
  ativo: "Ativo",
  inativo: "Inativo",
  suspenso: "Suspenso",
  trial: "Trial (período de teste)",
};

const StatusBadge: React.FC<{ status: TenantStatus }> = ({ status }) => (
  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[status]}`}>
    {STATUS_LABELS[status]}
  </span>
);

function formatCpfCnpj(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/^(\d{3})/, "$1.")
      .replace(/^(\d{3})\.(\d{3})/, "$1.$2.")
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})/, "$1.$2.$3-");
  }
  return digits
    .replace(/^(\d{2})/, "$1.")
    .replace(/^(\d{2})\.(\d{3})/, "$1.$2.")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})/, "$1.$2.$3/")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})/, "$1.$2.$3/$4-");
}

const MODULES_CONFIG = [
  { code: "juridico", label: "Jurídico", hasProcessos: true },
  { code: "financeiro", label: "Financeiro", hasProcessos: false },
  { code: "administrativo", label: "Administrativo", hasProcessos: false },
  { code: "whatsapp", label: "WhatsApp", hasProcessos: false },
];

interface ModuleState {
  active: boolean;
  maxProcessos: number;
}

interface TenantFormProps {
  initial?: Partial<CreateTenantDto>;
  onSubmit: (dto: CreateTenantDto) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  error: string;
}

const TenantForm: React.FC<TenantFormProps> = ({ initial, onSubmit, onCancel, isLoading, error }) => {
  const [nome, setNome] = useState(initial?.nome || "");
  const [cnpj, setCnpj] = useState(initial?.cnpj || "");
  const [status, setStatus] = useState<TenantStatus>(initial?.status || "ativo");
  const [trialDays, setTrialDays] = useState<number>(initial?.trialDays || 30);
  const [modules, setModules] = useState<Record<string, ModuleState>>(
    Object.fromEntries(
      MODULES_CONFIG.map((m) => {
        const existing = initial?.modules?.find((im) => im.code === m.code);
        return [m.code, { active: !!existing, maxProcessos: existing?.maxProcessos || 100 }];
      })
    )
  );

  const toggleModule = (code: string) =>
    setModules((prev) => ({ ...prev, [code]: { ...prev[code], active: !prev[code].active } }));

  const setMaxProcessos = (code: string, val: number) =>
    setModules((prev) => ({ ...prev, [code]: { ...prev[code], maxProcessos: val } }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const activeModules: TenantModuleInput[] = MODULES_CONFIG
      .filter((m) => modules[m.code]?.active)
      .map((m) => ({
        code: m.code,
        ...(m.hasProcessos ? { maxProcessos: modules[m.code].maxProcessos } : {}),
      }));

    onSubmit({
      nome,
      cnpj,
      status,
      ...(status === "trial" ? { trialDays } : {}),
      modules: activeModules,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-lg p-3">{error}</div>
      )}

      {/* Nome */}
      <div>
        <label className={labelCls}>Nome *</label>
        <input required value={nome} onChange={(e) => setNome(e.target.value)}
          placeholder="Nome do escritório ou cliente" className={inputCls} />
      </div>

      {/* CNPJ / CPF */}
      <div>
        <label className={labelCls}>CNPJ / CPF *</label>
        <input required value={cnpj}
          onChange={(e) => {
            const rawNew = e.target.value.replace(/\D/g, "");
            const rawOld = cnpj.replace(/\D/g, "");
            if (rawNew.length === rawOld.length && e.target.value.length < cnpj.length) {
              setCnpj(formatCpfCnpj(rawNew.slice(0, -1)));
            } else {
              setCnpj(formatCpfCnpj(e.target.value));
            }
          }}
          placeholder="00.000.000/0000-00 ou 000.000.000-00"
          className={inputCls} />
      </div>

      {/* Status + Trial Days */}
      <div>
        <label className={labelCls}>Status</label>
        <div className="grid grid-cols-2 gap-2">
          {(["ativo", "trial", "inativo", "suspenso"] as TenantStatus[]).map((s) => (
            <button key={s} type="button" onClick={() => setStatus(s)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition
                ${status === s
                  ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-300"
                  : "border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                }`}
            >
              {status === s && <Check size={13} />}
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        {status === "trial" && (
          <div className="mt-2 flex items-center gap-2 p-3 rounded-xl bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-700">
            <span className="text-xs text-yellow-700 dark:text-yellow-400 font-medium flex-shrink-0">Dias de acesso:</span>
            <input type="number" min={1} max={365} value={trialDays}
              onChange={(e) => setTrialDays(parseInt(e.target.value) || 30)}
              className="w-20 px-2 py-1 rounded-lg border border-yellow-300 dark:border-yellow-600 bg-white dark:bg-gray-700 text-sm text-center text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-400" />
            <span className="text-xs text-yellow-600 dark:text-yellow-400">dias de teste</span>
          </div>
        )}
      </div>

      {/* Módulos */}
      <div>
        <label className={labelCls}>Módulos Contratados</label>
        <div className="space-y-2">
          {MODULES_CONFIG.map((m) => (
            <div key={m.code}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition cursor-pointer
                ${modules[m.code]?.active
                  ? "border-brand-400 bg-brand-50 dark:bg-brand-900/15"
                  : "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50"
                }`}
              onClick={() => toggleModule(m.code)}
            >
              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition
                ${modules[m.code]?.active
                  ? "bg-brand-600 border-brand-600"
                  : "border-gray-300 dark:border-gray-500"
                }`}>
                {modules[m.code]?.active && <Check size={11} className="text-white" />}
              </div>
              <span className={`text-sm font-medium flex-1 ${modules[m.code]?.active ? "text-brand-700 dark:text-brand-300" : "text-gray-600 dark:text-gray-400"}`}>
                {m.label}
              </span>
              {m.hasProcessos && modules[m.code]?.active && (
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <span className="text-xs text-gray-500 dark:text-gray-400">Processos:</span>
                  <input type="number" min={1} value={modules[m.code].maxProcessos}
                    onChange={(e) => setMaxProcessos(m.code, parseInt(e.target.value) || 1)}
                    className="w-20 px-2 py-1 rounded-lg border border-brand-300 dark:border-brand-600 bg-white dark:bg-gray-600 text-sm text-center text-gray-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-500" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onCancel}
          className="flex-1 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">
          Cancelar
        </button>
        <button type="submit" disabled={isLoading}
          className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2"
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          Gravar
        </button>
      </div>
    </form>
  );
};

export const TenantsPage: React.FC = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [busca, setBusca] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [formInitial, setFormInitial] = useState<Partial<CreateTenantDto> | undefined>(undefined);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; label: string; onConfirm: () => void }>({
    open: false, label: "", onConfirm: () => {},
  });

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return tenants;
    const q = busca.toLowerCase();
    return tenants.filter((t) =>
      t.nome?.toLowerCase().includes(q) ||
      t.cnpj?.toLowerCase().includes(q) ||
      t.status?.toLowerCase().includes(q)
    );
  }, [tenants, busca]);

  const loadTenants = useCallback(async (page = 1) => {
    setIsLoading(true);
    setLoadError("");
    try {
      const res = await tenantsService.list(page);
      setTenants(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(getErrorMessage(err) || "Erro ao carregar dados. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTenants();
  }, [loadTenants]);

  const handleCreate = async (dto: CreateTenantDto) => {
    setFormLoading(true);
    setFormError("");
    try {
      await tenantsService.create(dto);
      setModalMode(null);
      loadTenants();
      showToast('success', 'Cliente cadastrado com sucesso!');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (dto: CreateTenantDto) => {
    if (!selectedTenant) return;
    setFormLoading(true);
    setFormError("");
    try {
      await tenantsService.update(selectedTenant.id, dto);
      setModalMode(null);
      setSelectedTenant(null);
      loadTenants();
      showToast('success', 'Cliente alterado com sucesso!');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = (tenant: Tenant) => {
    setConfirmDialog({
      open: true,
      label: tenant.nome,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await tenantsService.remove(tenant.id);
          loadTenants();
          showToast('success', `"${tenant.nome}" desativado com sucesso!`);
        } catch (err) {
          showToast('error', getErrorMessage(err) || 'Erro ao excluir. Tente novamente.');
        }
      },
    });
  };

  const openEdit = (t: Tenant) => {
    setSelectedTenant(t);
    setFormInitial({
      nome: t.nome,
      cnpj: t.cnpj,
      status: t.status,
      trialDays: t.trialDays ?? undefined,
      modules: (t.modules || [])
        .filter((m) => m.isActive)
        .map((m) => ({
          code: m.moduleCode,
          maxProcessos: (m.config as { maxProcessos?: number } | null)?.maxProcessos,
        })),
    });
    setFormError("");
    setModalMode("edit");
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedTenant(null);
    setFormInitial(undefined);
    setFormError("");
  };

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={confirmDialog.open}
        message={`Tem certeza que deseja desativar "${confirmDialog.label}"? Esta ação não pode ser desfeita.`}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Clientes</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {pagination.total} escritórios cadastrados
          </p>
        </div>
        <button
          onClick={() => {
            setSelectedTenant(null);
            setFormError("");
            setModalMode("create");
          }}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl transition text-sm font-medium"
        >
          <Plus size={16} />
          Novo Cliente
        </button>
      </div>

      {/* Table */}
      {loadError && (
        <div className="mb-4 bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-4">
          {loadError}
        </div>
      )}

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="animate-spin text-gray-400" size={32} />
          </div>
        ) : tenants.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-600">
            <Building2 size={48} className="mb-4" />
            <p className="text-lg font-medium">Nenhum cliente cadastrado</p>
            <p className="text-sm mt-1">Clique em "Novo Cliente" para começar</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Nome
                  </th>
                  <th className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    CNPJ
                  </th>
                  <th className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Módulos
                  </th>
                  <th className={thAcoesCls}>
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {itensFiltrados.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition"
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-brand-100 dark:bg-brand-900/20 rounded-lg flex items-center justify-center">
                          <Building2 size={16} className="text-brand-600" />
                        </div>
                        <span className="text-sm font-medium text-gray-800 dark:text-white">
                          {t.nome}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {t.cnpj}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        {(t.modules || []).filter((m) => m.isActive).map((m) => {
                          const initial = m.moduleCode.charAt(0).toUpperCase();
                          const colors: Record<string, string> = {
                            juridico: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
                            financeiro: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
                            administrativo: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
                            whatsapp: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
                          };
                          return (
                            <span
                              key={m.moduleCode}
                              title={m.moduleCode.charAt(0).toUpperCase() + m.moduleCode.slice(1)}
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${colors[m.moduleCode] || "bg-gray-100 text-gray-600"}`}
                            >
                              {initial}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(t)}
                          className={iconBtnCls}
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(t)}
                          className={iconBtnCls}
                          title="Desativar"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          pageSize={15}
          onPageChange={(p) => loadTenants(p)}
        />
      </div>

      {/* Create/Edit Modal */}
      {(modalMode === "create" || modalMode === "edit") && (
        <div className="fixed inset-0 bg-black/50 z-[999999] flex items-start justify-center pt-14 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-xl flex flex-col" style={{ maxHeight: "calc(100vh - 72px)" }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {modalMode === "create" ? "Novo Cliente" : `Editar: ${selectedTenant?.nome}`}
              </h2>
              <button aria-label="Fechar" onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <TenantForm
                initial={modalMode === "edit" ? formInitial : undefined}
                onSubmit={modalMode === "create" ? handleCreate : handleUpdate}
                onCancel={closeModal}
                isLoading={formLoading}
                error={formError}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TenantsPage;
