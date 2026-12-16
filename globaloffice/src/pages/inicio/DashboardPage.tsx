/*
 * DashboardPage for GlobalOffice
 * Shows master admin stats panel or client-facing dashboard based on userType
 */

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import { useMenu } from "../../hooks/useMenu";
import { api } from "../../services/api";
import { PainelJuridico, type TotaisJuridico } from "./PainelJuridico";
import {
  Users,
  Scale,
  Clock,
  FileText,
  AlertCircle,
  Loader2,
  LayoutGrid,
  ExternalLink,
} from "lucide-react";

interface StatCard {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  description?: string;
}

interface PessoasStats {
  total: number;
  clientes: number;
  fornecedores: number;
  vendedores: number;
  auxiliares: number;
  funcionarios: number;
}

interface ModulosStats {
  administrativo: number;
  financeiro: number;
  juridico: number;
  djen: number;
  whatsapp: number;
}

const MasterDashboard: React.FC = () => {
  const [stats, setStats] = useState<{ total: number; ativos: number; totalUsers: number; admins: number; operacionais: number } | null>(null);
  const [pessoasStats, setPessoasStats] = useState<PessoasStats | null>(null);
  const [modulosStats, setModulosStats] = useState<ModulosStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/v1/tenants/stats/summary").then((res) => setStats(res.data.data)).catch(() => setStats({ total: 0, ativos: 0, totalUsers: 0, admins: 0, operacionais: 0 })),
      api.get("/v1/pessoas/stats").then((res) => { const val = res.data?.data ?? res.data; setPessoasStats(val); }).catch(() => setPessoasStats({ total: 0, clientes: 0, fornecedores: 0, vendedores: 0, auxiliares: 0, funcionarios: 0 })),
      api.get("/v1/pessoas/modulos-stats").then((res) => { const val = res.data?.data ?? res.data; setModulosStats(val); }).catch(() => setModulosStats({ administrativo: 0, financeiro: 0, juridico: 0, djen: 0, whatsapp: 0 })),
    ]).finally(() => setLoading(false));
  }, []);

  const tipoRows = [
    { label: "Clientes", value: pessoasStats?.clientes ?? 0 },
    { label: "Fornecedores", value: pessoasStats?.fornecedores ?? 0 },
    { label: "Vendedores", value: pessoasStats?.vendedores ?? 0 },
    { label: "Auxiliar", value: pessoasStats?.auxiliares ?? 0 },
    { label: "Funcionário", value: pessoasStats?.funcionarios ?? 0 },
  ];

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-800 dark:text-white mb-6">
        Painel Administrativo Master
      </h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Card Cadastro de Pessoas — expandido com breakdown por tipo */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300 mb-3">
            Cadastro de Pessoas
          </p>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-brand-500 rounded-xl flex items-center justify-center text-white shrink-0">
              {loading ? <Loader2 size={24} className="animate-spin" /> : <Users size={24} />}
            </div>
            <p className="text-3xl font-bold text-gray-800 dark:text-white">
              {loading ? "..." : (pessoasStats?.total ?? 0)}
            </p>
          </div>
          <div className="border-t border-gray-100 dark:border-gray-700 pt-3 space-y-1.5">
            {tipoRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-gray-400">{row.label}</span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">{loading ? "—" : row.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card Usuários Totais */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300 mb-3">Usuários Totais</p>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-purple-500 rounded-xl flex items-center justify-center text-white shrink-0">
              {loading ? <Loader2 size={24} className="animate-spin" /> : <Users size={24} />}
            </div>
            <p className="text-3xl font-bold text-gray-800 dark:text-white">
              {loading ? "..." : (stats?.totalUsers ?? 0)}
            </p>
          </div>
          <div className="border-t border-gray-100 dark:border-gray-700 pt-3 space-y-1.5">
            {[
              { label: "Admin", value: stats?.admins ?? 0 },
              { label: "Operador", value: stats?.operacionais ?? 0 },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-gray-400">{row.label}</span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">{loading ? "—" : row.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card Sistemas Contratados */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300 mb-3">Sistemas Contratados</p>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center text-white shrink-0">
              {loading ? <Loader2 size={24} className="animate-spin" /> : <LayoutGrid size={24} />}
            </div>
            <p className="text-3xl font-bold text-gray-800 dark:text-white">
              {loading ? "..." : ((modulosStats?.administrativo ?? 0) + (modulosStats?.financeiro ?? 0) + (modulosStats?.juridico ?? 0) + (modulosStats?.whatsapp ?? 0))}
            </p>
          </div>
          <div className="border-t border-gray-100 dark:border-gray-700 pt-3 space-y-1.5">
            {[
              { label: "Administrativo", value: modulosStats?.administrativo ?? 0 },
              { label: "Financeiro", value: modulosStats?.financeiro ?? 0 },
              { label: "Jurídico", value: modulosStats?.juridico ?? 0 },
              { label: "WhatsApp", value: modulosStats?.whatsapp ?? 0 },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-gray-400">{row.label}</span>
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">{loading ? "—" : row.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">
            Ações Rápidas
          </h2>
          <div className="space-y-3">
            <Link
              to="/cadastros/pessoas"
              className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-700 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition"
            >
              <Users size={18} className="text-brand-600" />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Cadastro de Pessoas
              </span>
            </Link>
            <Link
              to="/usuarios"
              className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-700 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition"
            >
              <Users size={18} className="text-brand-600" />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Gerenciar Usuários
              </span>
            </Link>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">Sistema</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-green-50 dark:bg-green-900/20">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700 dark:text-gray-300">API Backend</span>
              </div>
              <span className="text-xs text-green-600 font-medium">Online</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-green-50 dark:bg-green-900/20">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700 dark:text-gray-300">Banco de Dados</span>
              </div>
              <span className="text-xs text-green-600 font-medium">Online</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ClientDashboard: React.FC = () => {
  const { user } = useAuth();
  const { menu } = useMenu();

  // Monta mapa path → label a partir do menu real
  const pathLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (!menu) return map;
    for (const item of menu.items) {
      if (item.children) {
        for (const child of item.children) {
          if (child.path) map[child.path] = child.label;
        }
      }
      if (item.subGroups) {
        for (const sg of item.subGroups) {
          for (const child of sg.children) {
            if (child.path) map[child.path] = child.label;
          }
        }
      }
    }
    return map;
  }, [menu]);

  // Monta mapa path → módulo label
  const pathModuloMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (!menu) return map;
    for (const item of menu.items) {
      if (item.children) {
        for (const child of item.children) {
          if (child.path) map[child.path] = item.label;
        }
      }
      if (item.subGroups) {
        for (const sg of item.subGroups) {
          for (const child of sg.children) {
            if (child.path) map[child.path] = item.label;
          }
        }
      }
    }
    return map;
  }, [menu]);

  const atalhos = user?.atalhos ?? [];

  // Com o Jurídico contratado, os processos ativos e o painel de totalizações.
  const temJuridico = !!menu?.items.some((i) => i.moduleCode === "juridico" || i.key === "juridico");
  const [totaisJuridico, setTotaisJuridico] = useState<TotaisJuridico | null>(null);
  useEffect(() => {
    if (!temJuridico) return;
    api.get("/v1/juridico/graficos/totais").then((r) => setTotaisJuridico((r.data?.data ?? r.data) as TotaisJuridico)).catch(() => {});
  }, [temJuridico]);

  const cards: StatCard[] = [
    { label: "Processos Ativos", value: totaisJuridico ? totaisJuridico.ativos.toLocaleString("pt-BR") : "—", icon: <Scale size={24} />, color: "bg-blue-500" },
    { label: "Prazos Hoje", value: "—", icon: <Clock size={24} />, color: "bg-red-500" },
    { label: "Documentos", value: "—", icon: <FileText size={24} />, color: "bg-purple-500" },
    { label: "Pendências", value: "—", icon: <AlertCircle size={24} />, color: "bg-orange-500" },
  ];

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-800 dark:text-white mb-6">Dashboard</h1>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700"
          >
            <div className={`w-12 h-12 ${card.color} rounded-xl flex items-center justify-center text-white mb-4`}>
              {card.icon}
            </div>
            <p className="text-3xl font-bold text-gray-800 dark:text-white mb-1">{card.value}</p>
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">{card.label}</p>
          </div>
        ))}
      </div>

      {temJuridico && <PainelJuridico totais={totaisJuridico} />}

      {/* Acesso Rápido */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
        <h2 className="text-base font-semibold text-gray-700 dark:text-white mb-4">Acesso Rápido</h2>
        {atalhos.length === 0 ? (
          <div className="text-center py-8">
            <Scale size={40} className="text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Nenhum atalho configurado</p>
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Configure atalhos em Usuários → Criar atalhos na tela principal.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {atalhos.map((path) => {
              const label = pathLabelMap[path] ?? path;
              const modulo = pathModuloMap[path];
              return (
                <Link
                  key={path}
                  to={path}
                  className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50 hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:border-brand-200 dark:hover:border-brand-700 transition group"
                >
                  <div className="w-6 h-6 rounded-md bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center shrink-0 group-hover:bg-brand-200 dark:group-hover:bg-brand-800/40 transition">
                    <ExternalLink size={12} className="text-brand-600 dark:text-brand-400" />
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-gray-700 dark:text-gray-200 whitespace-nowrap">{label}</span>
                    {modulo && (
                      <span className="block text-2xs text-gray-400 dark:text-gray-500 whitespace-nowrap">{modulo}</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  return user?.isMasterTenant ? <MasterDashboard /> : <ClientDashboard />;
};


export default DashboardPage;
