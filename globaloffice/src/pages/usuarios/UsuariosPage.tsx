/*
 * UsuariosPage for GlobalOffice
 * Full CRUD for system users with create/edit modal, pagination, and delete confirmation
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { ArrowRightLeft, Plus, Pencil, Trash2, Loader2, Users, X, Check, X as XIcon, Search, Eye, EyeOff, LayoutGrid, CalendarDays, Star } from "lucide-react";
import { usersService, profilesService } from "../../services/users.service";
import { SystemUser, CreateUserDto, UpdateUserDto, HorarioIntervalo, UserProfile } from "../../types/user.types";
import { getErrorMessage, api } from "../../services/api";
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { useMenu } from '../../hooks/useMenu';
import { Toast } from '../../components/common/Toast';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { IdBadge } from '../../components/common/IdBadge';
import { Pagination } from '../../components/common/Pagination';
import { inputCls as sharedInputCls, selectCls, labelCls as sharedLabelCls, maskCpf, maskPhone, iconBtnCls, iconBtnDangerCls, fieldErrorCls } from '../../styles/form';
import { Janela } from "../../components/ui/Janela";
import { TrocarExecutorJanela } from "./TrocarExecutorJanela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";

import { DateInput } from "../../components/ui/DateInput";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
type ModalMode = null | "create" | "edit";

const DIAS_SEMANA = [
  { label: 'Segunda', value: 1 },
  { label: 'Terça', value: 2 },
  { label: 'Quarta', value: 3 },
  { label: 'Quinta', value: 4 },
  { label: 'Sexta', value: 5 },
  { label: 'Sábado', value: 6 },
  { label: 'Domingo', value: 0 },
];


const inputCls = sharedInputCls;
const labelCls = sharedLabelCls;
const sectionTitle = "text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 mt-4";

interface Opcao { id: number; descricao: string; }

interface UserFormProps {
  initial?: SystemUser | null;
  onSubmit: (dto: CreateUserDto | UpdateUserDto, photoFile?: File | null) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  error: string;
  isEditing: boolean;
  isOperadorSelf?: boolean;
  profiles: UserProfile[];
  lotacoes: Opcao[];
  gradesHorario: Opcao[];
  gruposClientes: Opcao[];
  coresDestaque: Opcao[];
  empresas: Opcao[];
  sindicatos: Opcao[];
}

const emptyIntervalos: HorarioIntervalo[] = [
  { inicio: '', fim: '' },
  { inicio: '', fim: '' },
  { inicio: '', fim: '' },
];

const UserForm: React.FC<UserFormProps> = ({
  initial,
  onSubmit,
  onCancel,
  isLoading,
  error,
  isEditing,
  isOperadorSelf = false,
  profiles,
  lotacoes: _lotacoes,
  gradesHorario,
  gruposClientes: _gruposClientes,
  coresDestaque: _coresDestaque,
  empresas,
  sindicatos: _sindicatos,
}) => {
  const [erroFoto, setErroFoto] = useState('');
  const [form, setForm] = useState({
    nome: initial?.nome || '',
    login: initial?.login || '',
    email: initial?.email || '',
    cpf: initial?.cpf || '',
    celular: initial?.celular || '',
    senha: '',
    confirmarSenha: '',
    tipo: initial?.tipo || 'gerente' as 'gerente' | 'operador',
    gender: initial?.gender || '' as 'M' | 'F' | '',
    photoUrl: initial?.photoUrl || '',
    perfilId: initial?.perfilId ? String(initial.perfilId) : '',
    lotacao: initial?.lotacao || '',
    gradeHorario: initial?.gradeHorario || '',
    limitarGrupo: initial?.limitarGrupo || '',
    diasSemana: initial?.horarioAcesso?.diasSemana || [] as number[],
    intervalos: initial?.horarioAcesso?.intervalos?.length
      ? [...initial.horarioAcesso.intervalos, ...emptyIntervalos].slice(0, 3)
      : [...emptyIntervalos],
    dataExpiracao: initial?.dataExpiracao?.split('T')[0] || '',
    corDestaque: initial?.corDestaque || '',
    isActive: initial?.isActive ?? true,
    sessaoMin: initial?.sessaoMin ? String(initial.sessaoMin) : '',
    editarAtendimento: initial?.editarAtendimento ?? false,
    editarAtendimentoFinanceiro: initial?.editarAtendimentoFinanceiro ?? false,
    acessoTarefas: initial?.acessoTarefas ? initial.acessoTarefas.split(',') : [] as string[],
    pessoaId: initial?.pessoaId ? String(initial.pessoaId) : '',
    pessoaNome: initial?.pessoaNome || '',
    empresa: initial?.empresa || '',
    escritorio: initial?.escritorio || '',
    sindicato: initial?.sindicato || '',
  });
  const [senhaError, setSenhaError] = useState('');
  const [perfilError, setPerfilError] = useState('');
  const [showSenha, setShowSenha] = useState(false);
  const [showConfirmar, setShowConfirmar] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const resolvePhotoUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http') || url.startsWith('blob:')) return url;
    const apiBase = (import.meta.env.VITE_API_URL as string) ?? 'http://localhost:3000/api';
    return `${apiBase.replace(/\/api$/, '')}${url}`;
  };

  const [photoPreview, setPhotoPreview] = useState<string>(resolvePhotoUrl(initial?.photoUrl || ''));
  const [selectedEmpresaId, setSelectedEmpresaId] = useState<number | null>(null);
  const [selectedEscritorioId, setSelectedEscritorioId] = useState<number | null>(null);
  const [localEscritorios, setLocalEscritorios] = useState<Opcao[]>([]);
  const [localLotacoes, setLocalLotacoes] = useState<Opcao[]>([]);
  const [pessoasBusca, setPessoasBusca] = useState<{ id: number; nome: string }[]>([]);
  const [buscandoPessoa, setBuscandoPessoa] = useState(false);

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  // Inicializa empresaId quando editar usuário que já tem empresa salva
  useEffect(() => {
    if (!initial?.empresa || !empresas.length || selectedEmpresaId) return;
    const found = empresas.find(e => e.descricao === initial.empresa);
    if (found) setSelectedEmpresaId(found.id);
  }, [empresas]);

  // Carrega escritórios filtrados pela empresa selecionada
  useEffect(() => {
    if (!selectedEmpresaId) { setLocalEscritorios([]); setSelectedEscritorioId(null); return; }
    api.get('/v1/escritorios', { params: { empresaId: selectedEmpresaId } }).then((r) => {
      const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
      setLocalEscritorios(lista.map((e: any) => ({ id: e.id, descricao: e.escritorio })));
    }).catch(() => setLocalEscritorios([]));
  }, [selectedEmpresaId]);

  // Carrega lotações filtradas pelo escritório selecionado
  useEffect(() => {
    if (!selectedEscritorioId) { setLocalLotacoes([]); return; }
    api.get('/v1/estrutura-organizacional', { params: { escritorioId: selectedEscritorioId } }).then((r) => {
      const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
      setLocalLotacoes(lista.map((s: any) => ({ id: s.id, descricao: s.sigla ? `${s.setor} (${s.sigla})` : s.setor })));
    }).catch(() => setLocalLotacoes([]));
  }, [selectedEscritorioId]);

  const buscarPessoas = async (nome: string) => {
    set('pessoaNome', nome);
    set('pessoaId', '');
    if (nome.length < 2) { setPessoasBusca([]); return; }
    setBuscandoPessoa(true);
    try {
      const r = await api.get(`/v1/pessoas?nome=${encodeURIComponent(nome)}&limit=10`);
      const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
      setPessoasBusca(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
    } catch { setPessoasBusca([]); }
    finally { setBuscandoPessoa(false); }
  };

  const selecionarPessoa = (p: { id: number; nome: string }) => {
    set('pessoaId', String(p.id));
    set('pessoaNome', p.nome);
    setPessoasBusca([]);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErroFoto('A foto deve ter no máximo 10 MB. Escolha uma imagem menor.');
      e.target.value = '';
      return;
    }
    setErroFoto('');
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const toggleDia = (dia: number) => {
    setForm((f) => ({
      ...f,
      diasSemana: f.diasSemana.includes(dia)
        ? f.diasSemana.filter((d) => d !== dia)
        : [...f.diasSemana, dia],
    }));
  };

  const setIntervalo = (idx: number, campo: 'inicio' | 'fim', valor: string) => {
    setForm((f) => {
      const intervalos = [...f.intervalos];
      intervalos[idx] = { ...intervalos[idx], [campo]: valor };
      return { ...f, intervalos };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSenhaError('');
    setPerfilError('');
    if (form.senha && form.senha !== form.confirmarSenha) {
      setSenhaError('As senhas não conferem.');
      return;
    }
    if (!isEditing && !form.senha) {
      setSenhaError('A senha é obrigatória.');
      return;
    }
    if (form.tipo === 'operador' && !form.perfilId) {
      setPerfilError('Usuário do tipo Operador deve ter um Perfil vinculado.');
      return;
    }

    const horarioAcesso = form.diasSemana.length > 0 || form.intervalos.some(i => i.inicio)
      ? {
          diasSemana: form.diasSemana,
          intervalos: form.intervalos.filter(i => i.inicio || i.fim),
        }
      : undefined;

    const t = (v: string) => v.trim() || undefined;
    const base = {
      nome: form.nome.trim(),
      email: t(form.email),
      cpf: t(form.cpf),
      celular: t(form.celular),
      gender: (form.gender || undefined) as 'M' | 'F' | undefined,
      photoUrl: t(form.photoUrl),
      perfilId: form.perfilId ? Number(form.perfilId) : undefined,
      lotacao: t(form.lotacao),
      gradeHorario: t(form.gradeHorario),
      limitarGrupo: t(form.limitarGrupo),
      dataExpiracao: form.dataExpiracao || undefined,
      corDestaque: t(form.corDestaque),
      empresa: t(form.empresa),
      escritorio: t(form.escritorio),
      sindicato: t(form.sindicato),
      sessaoMin: form.sessaoMin ? Number(form.sessaoMin) : undefined,
      acessoTarefas: form.acessoTarefas.length > 0 ? form.acessoTarefas.join(',') : undefined,
      editarAtendimento: form.editarAtendimento,
      editarAtendimentoFinanceiro: form.editarAtendimentoFinanceiro,
      pessoaId: form.pessoaId ? Number(form.pessoaId) : undefined,
      isActive: form.isActive,
      horarioAcesso,
    };

    if (isEditing) {
      const updatePayload: any = { ...base, login: form.login };
      if (form.senha) updatePayload.senha = form.senha;
      onSubmit(updatePayload as UpdateUserDto, photoFile);
    } else {
      onSubmit({
        ...base,
        login: form.login,
        senha: form.senha,
        tipo: form.tipo,
      } as CreateUserDto, photoFile);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-lg p-3">
          {error}
        </div>
      )}

      {/* ── Linha 1: Nome + CPF + Foto ── */}
      <div className="grid grid-cols-12 gap-3 items-end">
        <div className="col-span-5">
          <label htmlFor="usuarios-nome" className={labelCls}>Nome *</label>
          <input id="usuarios-nome" required value={form.nome} onChange={(e) => set('nome', e.target.value)} className={inputCls} />
        </div>
        <div className="col-span-3">
          <label htmlFor="usuarios-cpf" className={labelCls}>CPF</label>
          <input id="usuarios-cpf" value={form.cpf} onChange={(e) => set('cpf', maskCpf(e.target.value))} placeholder="000.000.000-00" className={inputCls} />
        </div>
        <div className="col-span-4 flex items-center gap-3 justify-end">
          <div className="flex flex-col items-end">
            <label htmlFor="usuarios-foto-do-usuario" className={labelCls}>Foto do usuário</label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-dashed border-brand-400 text-brand-600 dark:text-brand-400 text-2xs font-medium cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 transition">
              <span>📷 Selecionar imagem</span>
              <input id="usuarios-foto-do-usuario" type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
            </label>
            {erroFoto && <p role="alert" className={fieldErrorCls}>{erroFoto}</p>}
          </div>
          <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-600 flex-shrink-0 border-2 border-gray-300 dark:border-gray-500">
            {photoPreview
              ? <img src={photoPreview} alt="Foto" className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">Foto</div>
            }
          </div>
        </div>
      </div>

      {/* ── Linha 2: Login + Senha + Confirma Senha ── */}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="usuarios-login" className={labelCls}>Login *</label>
          <input id="usuarios-login" required autoComplete="off" value={form.login} onChange={(e) => set('login', e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{isEditing ? 'Nova Senha' : 'Senha *'}</label>
          <div className="relative">
            <input
              type={showSenha ? 'text' : 'password'}
              required={!isEditing}
              autoComplete="new-password"
              placeholder={isEditing ? 'Deixe em branco para não alterar' : ''}
              value={form.senha}
              onChange={(e) => set('senha', e.target.value)}
              className={`${inputCls} pr-9`}
            />
            <button
              type="button"
              onClick={() => setShowSenha((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              tabIndex={-1}
            >
              {showSenha ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div>
          <label className={labelCls}>{isEditing ? 'Confirmar Nova Senha' : 'Confirma Senha *'}</label>
          <div className="relative">
            <input
              type={showConfirmar ? 'text' : 'password'}
              required={!isEditing}
              autoComplete="new-password"
              placeholder={isEditing ? 'Deixe em branco para não alterar' : ''}
              value={form.confirmarSenha}
              onChange={(e) => set('confirmarSenha', e.target.value)}
              className={`${inputCls} pr-9 ${senhaError ? 'border-red-400' : ''}`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmar((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              tabIndex={-1}
            >
              {showConfirmar ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {senhaError && <p className="text-xs text-red-500 mt-1">{senhaError}</p>}
        </div>
      </div>

      {/* ── Contato ── */}
      <div className="flex items-end gap-3">
        <div className="w-1/2 shrink-0">
          <label htmlFor="usuarios-e-mail" className={labelCls}>E-mail</label>
          <input id="usuarios-e-mail" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className={inputCls} />
        </div>
        <div className="w-44 shrink-0">
          <label htmlFor="usuarios-celular" className={labelCls}>Celular</label>
          <input id="usuarios-celular" value={form.celular} onChange={(e) => set('celular', maskPhone(e.target.value))} placeholder="(00) 00000-0000" className={inputCls} />
        </div>
        <div className="shrink-0">
          <label className={labelCls}>Sexo</label>
          <div className="flex gap-4 mt-1">
            {[{ label: 'Feminino', value: 'F' }, { label: 'Masculino', value: 'M' }].map((opt) => (
              <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="gender"
                  value={opt.value}
                  checked={form.gender === opt.value}
                  onChange={() => set('gender', opt.value)}
                  className="text-brand-600 focus:ring-brand-500"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* ── Empresa / Escritório / Lotação ── */}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="usuarios-empresa" className={labelCls}>Empresa</label>
          <select id="usuarios-empresa"
            value={selectedEmpresaId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value) || null;
              setSelectedEmpresaId(id);
              set('empresa', empresas.find(o => o.id === id)?.descricao ?? '');
              set('escritorio', '');
            }}
            className={selectCls}
          >
            <option value="">-- Selecionar --</option>
            {empresas.map((o) => <option key={o.id} value={o.id}>{o.descricao}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="usuarios-escritorio" className={labelCls}>Escritório</label>
          <select id="usuarios-escritorio"
            value={form.escritorio}
            onChange={(e) => {
              set('escritorio', e.target.value);
              set('lotacao', '');
              const found = localEscritorios.find(o => o.descricao === e.target.value);
              setSelectedEscritorioId(found?.id ?? null);
            }}
            disabled={!selectedEmpresaId}
            className={`${selectCls} ${!selectedEmpresaId ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <option value="">{selectedEmpresaId ? '-- Selecionar --' : '-- Selecione uma empresa --'}</option>
            {localEscritorios.map((o) => <option key={o.id} value={o.descricao}>{o.descricao}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="usuarios-lotacao-setor" className={labelCls}>Lotação / Setor</label>
          <select id="usuarios-lotacao-setor"
            value={form.lotacao}
            onChange={(e) => set('lotacao', e.target.value)}
            disabled={!selectedEscritorioId}
            className={`${selectCls} ${!selectedEscritorioId ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <option value="">{selectedEscritorioId ? '-- Selecionar --' : '-- Selecione um escritório --'}</option>
            {localLotacoes.map((o) => <option key={o.id} value={o.descricao}>{o.descricao}</option>)}
          </select>
        </div>
      </div>

      {/* ── Separador ── */}
      <div className="flex items-center gap-3 pt-1">
        <span className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 whitespace-nowrap">Configuração de acesso</span>
        <div className="flex-1 border-t border-gray-300 dark:border-gray-600" />
        {isOperadorSelf && (
          <span className="text-2xs text-amber-500 font-medium whitespace-nowrap">Somente o Gerente pode alterar</span>
        )}
      </div>

      {/* Bloco bloqueado para Operador editando seu próprio cadastro */}
      <div className={isOperadorSelf ? 'opacity-50 pointer-events-none select-none' : ''}>

      {/* ── Grade de horários (Controle de Ponto, módulo Administrativo) ── */}
      {(gradesHorario.length > 0 || form.gradeHorario) && (
        <div className="w-72 pt-1">
          <label htmlFor="usuarios-grade-horario" className={labelCls}>Grade de horários (ponto)</label>
          <select id="usuarios-grade-horario"
            value={form.gradeHorario}
            onChange={(e) => set('gradeHorario', e.target.value)}
            className={selectCls}
          >
            <option value="">-- Sem grade --</option>
            {form.gradeHorario && !gradesHorario.some((g) => g.descricao === form.gradeHorario) && (
              <option value={form.gradeHorario}>{form.gradeHorario}</option>
            )}
            {gradesHorario.map((g) => <option key={g.id} value={g.descricao}>{g.descricao}</option>)}
          </select>
        </div>
      )}

      {/* ── Tipo / Perfil ── */}
      <div className="flex items-start gap-8 pt-1">
        <div className="shrink-0">
          <label htmlFor="usuarios-situacao" className={labelCls}>Situação</label>
          <label className="flex items-center gap-2 cursor-pointer h-[30px] text-sm text-gray-700 dark:text-gray-300">
            <input id="usuarios-situacao"
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set('isActive', e.target.checked)}
              className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            Ativo
          </label>
        </div>
        <div>
          <label className={labelCls}>Tipo de usuário</label>
          <div className="flex gap-4 mt-1">
            {[
              { label: 'Gerente', value: 'gerente' },
              { label: 'Operador', value: 'operador' },
            ].map((opt) => (
              <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="tipo"
                  value={opt.value}
                  checked={form.tipo === opt.value}
                  onChange={() => {
                    set('tipo', opt.value);
                    if (opt.value !== 'operador') { set('perfilId', ''); setPerfilError(''); }
                  }}
                  className="text-brand-600 focus:ring-brand-500"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>
        <div className="w-44">
          <label htmlFor="usuarios-perfil" className={labelCls}>Perfil</label>
          <select id="usuarios-perfil"
            value={form.perfilId}
            onChange={(e) => { set('perfilId', e.target.value); if (e.target.value) setPerfilError(''); }}
            disabled={form.tipo !== 'operador'}
            className={`${selectCls} ${perfilError ? 'border-red-400' : ''} ${form.tipo !== 'operador' ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <option value="">-- Selecione --</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
          {perfilError && <p className="text-xs text-red-500 mt-1">{perfilError}</p>}
        </div>
        <div className={form.tipo !== 'operador' ? 'opacity-40 pointer-events-none select-none' : ''}>
          <label className={labelCls}>Acesso às tarefas</label>
          <div className="flex items-center gap-6 h-[30px]">
            {[
              { label: 'Tarefas do Setor', value: 'setor' },
              { label: 'Controller', value: 'controller' },
            ].map((opt) => (
              <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={form.acessoTarefas.includes(opt.value)}
                  onChange={() => {
                    const cur = form.acessoTarefas;
                    set('acessoTarefas', cur.includes(opt.value)
                      ? cur.filter((v: string) => v !== opt.value)
                      : [...cur, opt.value]);
                  }}
                  className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>
      </div>


      {/* ── Campos disponíveis apenas para Operador ── */}
      <div className={form.tipo !== 'operador' ? 'opacity-40 pointer-events-none select-none' : ''}>

      {/* ── Sessão Min / Editar Atendimento / Atendimentos Financeiros ── */}
      <div className="flex items-end gap-8 pt-2">
        <div className="w-36 shrink-0">
          <label htmlFor="usuarios-sessao-min" className={labelCls}>Sessão Min</label>
          <select id="usuarios-sessao-min" value={form.sessaoMin} onChange={(e) => set('sessaoMin', e.target.value)} className={selectCls}>
            <option value="">-- Selecionar --</option>
            {[5, 10, 20, 30, 60, 90, 120, 180, 240].map((m) => (
              <option key={m} value={m}>{m} min</option>
            ))}
          </select>
        </div>
        <div className="shrink-0">
          <label htmlFor="usuarios-bloquear-a-partir-de" className={labelCls}>Bloquear a partir de</label>
          <DateInput id="usuarios-bloquear-a-partir-de"
      
      value={form.dataExpiracao}
      onChange={(e) => set('dataExpiracao', e.target.value)}
      className={`${inputCls} w-36`}
     />
        </div>
        <div className="shrink-0">
          <label htmlFor="usuarios-editar-atendimento" className={labelCls}>Editar atendimento</label>
          <label className="flex items-center gap-2 cursor-pointer h-[30px] text-sm text-gray-700 dark:text-gray-300">
            <input id="usuarios-editar-atendimento"
              type="checkbox"
              checked={form.editarAtendimento}
              onChange={(e) => set('editarAtendimento', e.target.checked)}
              className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            Permitir
          </label>
        </div>
        <div className="shrink-0">
          <label htmlFor="usuarios-atendimentos-financeiros" className={labelCls}>Atendimentos Financeiros</label>
          <label className="flex items-center gap-2 cursor-pointer h-[30px] text-sm text-gray-700 dark:text-gray-300">
            <input id="usuarios-atendimentos-financeiros"
              type="checkbox"
              checked={form.editarAtendimentoFinanceiro}
              onChange={(e) => set('editarAtendimentoFinanceiro', e.target.checked)}
              className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            Permitir
          </label>
        </div>
      </div>

      {/* ── Limites de acesso ── */}
      <div>
        <p className={sectionTitle}>Limites de acesso (marque para permitir)</p>
        <div className="flex items-center gap-x-4 gap-y-1 flex-wrap">
          {DIAS_SEMANA.map((d) => (
            <label key={d.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300 whitespace-nowrap">
              <input
                type="checkbox"
                checked={form.diasSemana.includes(d.value)}
                onChange={() => toggleDia(d.value)}
                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              {d.label}
            </label>
          ))}
        </div>
      </div>

      {/* ── Horários de acesso ── */}
      <div>
        <p className={sectionTitle}>Horários com permissão de acesso (se não definido não haverá restrições)</p>
        <div className="grid grid-cols-3 gap-3">
          {([0, 1, 2] as const).map((idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-xs text-gray-500 whitespace-nowrap">{idx + 1}º Intervalo</span>
              <input
                type="time"
                value={form.intervalos[idx].inicio}
                onChange={(e) => setIntervalo(idx, 'inicio', e.target.value)}
                className={`${inputCls} w-28`}
              />
              <span className="text-xs text-gray-400">até</span>
              <input
                type="time"
                value={form.intervalos[idx].fim}
                onChange={(e) => setIntervalo(idx, 'fim', e.target.value)}
                className={`${inputCls} w-28`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* ── Vincular cliente ── */}
      <div className="relative pt-2">
        <label htmlFor="usuarios-vincular-cliente-para-permissa" className={labelCls}>Vincular cliente para permissão de acesso</label>
        <div className="relative">
          <input id="usuarios-vincular-cliente-para-permissa"
            value={form.pessoaNome}
            onChange={(e) => buscarPessoas(e.target.value)}
            placeholder="Digite o nome do cliente para buscar..."
            className={inputCls}
            autoComplete="off"
          />
          {buscandoPessoa && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">Buscando...</span>
          )}
          {pessoasBusca.length > 0 && (
            <ul className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto">
              {pessoasBusca.map((p) => (
                <li
                  key={p.id}
                  onMouseDown={() => selecionarPessoa(p)}
                  className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-brand-50 dark:hover:bg-brand-900/20 cursor-pointer"
                >
                  {p.nome}
                </li>
              ))}
            </ul>
          )}
        </div>
        {form.pessoaId && (
          <p className="text-2xs text-brand-600 mt-0.5">ID vinculado: {form.pessoaId}</p>
        )}
      </div>

      </div>{/* fim campos Operador */}

      </div>{/* fim bloco Configuração de Acesso */}

      {/* ── Botões ── */}
      <div className="flex gap-3 pt-3 border-t border-gray-100 dark:border-gray-700">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2"
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          Gravar Dados
        </button>
      </div>
    </form>
  );
};

// TODOS_MODULOS, FUNCOES_POR_MODULO, MODULOS_ATALHO e ATALHOS_POR_MODULO são gerados dinamicamente do menu real (ver componente)


const TIPO_BADGE: Record<string, string> = {
  gerente: "bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
  operador: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
};

const TIPO_LABEL: Record<string, string> = {
  gerente: "Gerente",
  operador: "Operador",
};

export const UsuariosPage: React.FC = () => {
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [lotacoes, setLotacoes] = useState<Opcao[]>([]);
  const [gradesHorario, setGradesHorario] = useState<Opcao[]>([]);
  const [gruposClientes, setGruposClientes] = useState<Opcao[]>([]);
  const [coresDestaque, setCoresDestaque] = useState<Opcao[]>([]);
  const [empresas, setEmpresas] = useState<Opcao[]>([]);
  const [sindicatos, setSindicatos] = useState<Opcao[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedUser, setSelectedUser] = useState<SystemUser | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useState("");
  const [trocarExecutorAberto, setTrocarExecutorAberto] = useState(false);
  const { toast, showToast } = useToast();
  const { user: loggedUser, refreshUser } = useAuth();
  const { menu } = useMenu();

  // Monta os módulos e telas disponíveis para atalhos dinamicamente, baseado no menu real do usuário
  const modulosAtalho = useMemo(() => {
    if (!menu) return [];
    return menu.items
      .filter(item => item.key !== 'tabelas')
      .filter(item =>
        (item.children && item.children.length > 0) ||
        (item.subGroups && item.subGroups.some(sg => sg.children && sg.children.length > 0))
      )
      .map(item => ({ key: item.key, label: item.label }));
  }, [menu]);

  const atalhosMap = useMemo(() => {
    if (!menu) return {} as Record<string, { path: string; label: string }[]>;
    const map: Record<string, { path: string; label: string }[]> = {};
    for (const item of menu.items) {
      if (item.key === 'tabelas') continue;
      const telas: { path: string; label: string }[] = [];
      if (item.children) {
        for (const child of item.children) {
          if (child.path) telas.push({ path: child.path, label: child.label });
        }
      }
      if (item.subGroups) {
        for (const sg of item.subGroups) {
          for (const child of sg.children) {
            if (child.path) telas.push({ path: child.path, label: child.label });
          }
        }
      }
      map[item.key] = telas;
    }
    return map;
  }, [menu]);

  const allAtalhosFlatDynamic = useMemo(() =>
    Object.entries(atalhosMap).flatMap(([modKey, items]) =>
      items.map(a => ({
        ...a,
        moduloKey: modKey,
        moduloLabel: modulosAtalho.find(m => m.key === modKey)?.label ?? modKey,
      }))
    ),
    [atalhosMap, modulosAtalho]
  );
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; label: string; onConfirm: () => void | Promise<unknown> }>({
    open: false, label: "", onConfirm: () => {},
  });

  // Modais extras
  const [modulosModalUser, setModulosModalUser] = useState<SystemUser | null>(null);
  const [modulosAcessoItens, setModulosAcessoItens] = useState<{ modulo: string; funcao: string }[]>([]);
  const [novoModulo, setNovoModulo] = useState("");
  const [novaFuncao, setNovaFuncao] = useState("");
  const [calendarModalUser, setCalendarModalUser] = useState<SystemUser | null>(null);
  const [calendarId, setCalendarId] = useState("");
  const [atalhoModalUser, setAtalhoModalUser] = useState<SystemUser | null>(null);
  const [atalhosSelecionados, setAtalhosSelecionados] = useState<string[]>([]);
  const [novoModuloAtalho, setNovoModuloAtalho] = useState("");
  const [novoAtalho, setNovoAtalho] = useState("");
  const [savingModal, setSavingModal] = useState(false);

  // Operador só vê o próprio cadastro; Gerente/Master vê todos
  const isOperador = loggedUser?.userType === 'operador';

  const usersFiltrados = useMemo(() => {
    let lista = isOperador
      ? users.filter((u) => u.id === loggedUser?.id)
      : users;
    if (!busca.trim()) return lista;
    const q = busca.toLowerCase();
    return lista.filter(u =>
      [u.nome, u.login, u.email, u.tipo].some(v => String(v ?? '').toLowerCase().includes(q))
    );
  }, [users, busca, isOperador, loggedUser?.id]);
  const ordem = useOrdenacao(usersFiltrados);

  const loadUsers = useCallback(async (page = 1) => {
    setIsLoading(true);
    setLoadError("");
    try {
      const res = await usersService.list(page);
      setUsers(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setLoadError(getErrorMessage(err) || "Erro ao carregar dados. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
    profilesService.list().then((res) => setProfiles(Array.isArray(res) ? res : (res as any)?.data ?? [])).catch(() => {});
    api.get('/v1/estrutura-organizacional').then((r) => {
      const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
      setLotacoes(lista.map((s: any) => ({ id: s.id, descricao: s.sigla ? `${s.setor} (${s.sigla})` : s.setor })));
    }).catch(() => {});
    // Grades do Controle de Ponto: só existem para quem tem o módulo Administrativo.
    api.get('/v1/ponto/grades')
      .then((r) => {
        const lista: { id: number; titulo: string }[] = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
        setGradesHorario(lista.map((g) => ({ id: g.id, descricao: g.titulo })));
      })
      .catch(() => setGradesHorario([]));
    api.get('/v1/tabelas/grupos-clientes').then((r) => setGruposClientes(Array.isArray(r.data) ? r.data : r.data?.data ?? [])).catch(() => {});
    api.get('/v1/tabelas/cores-destaque').then((r) => setCoresDestaque(Array.isArray(r.data) ? r.data : r.data?.data ?? [])).catch(() => {});
    api.get('/v1/empresas').then((r) => {
      const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
      setEmpresas(lista.map((e: any) => ({ id: e.id, descricao: e.razaoSocial || e.fantasia || '' })));
    }).catch(() => {});
    api.get('/v1/tabelas/sindicatos').then((r) => setSindicatos(Array.isArray(r.data) ? r.data : r.data?.data ?? [])).catch(() => {});
  }, [loadUsers]);

  const handleCreate = async (dto: CreateUserDto | UpdateUserDto, photoFile?: File | null) => {
    setFormLoading(true);
    setFormError("");
    try {
      const created = await usersService.create(dto as CreateUserDto);
      if (photoFile && created?.id) {
        try {
          await usersService.uploadPhoto(created.id, photoFile);
        } catch {
          showToast('error', 'Usuário criado, mas houve um erro ao salvar a foto. Edite o cadastro para tentar novamente.');
        }
      }
      setModalMode(null);
      loadUsers();
      showToast('success', 'Usuário cadastrado com sucesso!');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (dto: CreateUserDto | UpdateUserDto, photoFile?: File | null) => {
    if (!selectedUser) return;
    setFormLoading(true);
    setFormError("");
    try {
      await usersService.update(selectedUser.id, dto as UpdateUserDto);
      if (photoFile) {
        try {
          await usersService.uploadPhoto(selectedUser.id, photoFile);
        } catch {
          showToast('error', 'Dados salvos, mas houve um erro ao salvar a foto. Tente novamente.');
        }
      }
      setModalMode(null);
      setSelectedUser(null);
      loadUsers();
      // Se o usuário editado for o próprio usuário logado, atualiza os dados no cabeçalho/sidebar
      if (loggedUser && selectedUser.id === loggedUser.id) {
        await refreshUser();
      }
      showToast('success', 'Usuário alterado com sucesso!');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setFormLoading(false);
    }
  };

  const openModulosModal = (u: SystemUser) => {
    setModulosModalUser(u);
    const existing = u.modulosAcesso ?? [];
    // Suporta tanto formato antigo (string[]) quanto novo ({ modulo, funcao }[])
    const itens = existing.length > 0 && typeof existing[0] === "string"
      ? []
      : (existing as unknown as { modulo: string; funcao: string }[]);
    setModulosAcessoItens(itens);
    setNovoModulo("");
    setNovaFuncao("");
  };

  const handleAddModuloFuncao = () => {
    if (!novoModulo || !novaFuncao) return;
    const jaExiste = modulosAcessoItens.some(i => i.modulo === novoModulo && i.funcao === novaFuncao);
    if (jaExiste) return;
    setModulosAcessoItens(prev => [...prev, { modulo: novoModulo, funcao: novaFuncao }]);
    setNovaFuncao("");
  };

  const handleRemoveModuloFuncao = (idx: number) => {
    setModulosAcessoItens(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveModulos = async () => {
    if (!modulosModalUser) return;
    setSavingModal(true);
    try {
      await api.patch(`/v1/users/${modulosModalUser.id}`, { modulosAcesso: modulosAcessoItens });
      // Atualiza o estado local imediatamente para evitar exibir dados antigos ao reabrir
      setUsers(prev => prev.map(u =>
        u.id === modulosModalUser.id ? { ...u, modulosAcesso: modulosAcessoItens } : u
      ));
      showToast("success", "Módulos com acesso atualizados!");
      setModulosModalUser(null);
    } catch { showToast("error", "Erro ao salvar módulos."); }
    finally { setSavingModal(false); }
  };

  const openCalendarModal = (u: SystemUser) => {
    setCalendarModalUser(u);
    setCalendarId(u.googleCalendarId ?? "");
  };

  const handleSaveCalendar = async () => {
    if (!calendarModalUser) return;
    setSavingModal(true);
    const calendarIdFinal = calendarId.trim() || null;
    try {
      await api.patch(`/v1/users/${calendarModalUser.id}`, { googleCalendarId: calendarIdFinal });
      setUsers(prev => prev.map(u =>
        u.id === calendarModalUser.id ? { ...u, googleCalendarId: calendarIdFinal } : u
      ));
      showToast("success", "Integração com Google Calendar atualizada!");
      setCalendarModalUser(null);
    } catch { showToast("error", "Erro ao salvar integração."); }
    finally { setSavingModal(false); }
  };

  const openAtalhoModal = (u: SystemUser) => {
    setAtalhoModalUser(u);
    setAtalhosSelecionados(u.atalhos ?? []);
    setNovoModuloAtalho("");
    setNovoAtalho("");
  };

  const handleAddAtalho = () => {
    if (!novoAtalho) return;
    if (atalhosSelecionados.includes(novoAtalho)) return;
    setAtalhosSelecionados(prev => [...prev, novoAtalho]);
    setNovoAtalho("");
  };

  const handleRemoveAtalho = (idx: number) => {
    setAtalhosSelecionados(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAtalhos = async () => {
    if (!atalhoModalUser) return;
    setSavingModal(true);
    try {
      await api.patch(`/v1/users/${atalhoModalUser.id}`, { atalhos: atalhosSelecionados });
      setUsers(prev => prev.map(u =>
        u.id === atalhoModalUser.id ? { ...u, atalhos: atalhosSelecionados } : u
      ));
      showToast("success", "Atalhos atualizados!");
      setAtalhoModalUser(null);
    } catch { showToast("error", "Erro ao salvar atalhos."); }
    finally { setSavingModal(false); }
  };

  const handleDelete = (user: SystemUser) => {
    setConfirmDialog({
      open: true,
      label: user.nome,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await usersService.remove(user.id);
            loadUsers();
            showToast('success', `"${user.nome}" excluído com sucesso!`);
          } catch (err) {
            showToast('error', getErrorMessage(err) || 'Erro ao excluir. Tente novamente.');
          }
        } finally {
          setConfirmDialog((prev) => ({ ...prev, open: false }));
        }
      },
    });
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedUser(null);
    setFormError("");
  };

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={confirmDialog.open}
        message={`Tem certeza que deseja excluir "${confirmDialog.label}"? Esta ação não pode ser desfeita.`}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Usuários</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {pagination.total} usuários cadastrados
          </p>
        </div>
        {!isOperador && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTrocarExecutorAberto(true)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
            >
              <ArrowRightLeft size={16} />
              Trocar executor
            </button>
            <button
              onClick={() => {
                setSelectedUser(null);
                setFormError("");
                setModalMode("create");
              }}
              className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl transition text-sm font-medium"
            >
              <Plus size={16} />
              Novo
            </button>
          </div>
        )}
      </div>

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por nome, login, e-mail ou tipo..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <XIcon size={13} />
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <EsqueletoTabela colunas={7} />
        ) : loadError ? (
          <ErroCarregamento aoTentarDeNovo={() => loadUsers()} />
        ) : users.length === 0 ? (
          <ListaVazia icone={<Users size={36} strokeWidth={1.5} />} titulo="Nenhum usuário cadastrado" acao={{ rotulo: "Cadastrar usuário", aoClicar: () => { setSelectedUser(null); setFormError(""); setModalMode("create"); } }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Nome
                  </ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="login" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Login
                  </ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tipo" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Tipo
                  </ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="email" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    E-mail
                  </ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="isActive" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Ativo
                  </ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className="text-right pr-3 pl-4 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-16">
                    ID
                  </ThOrdenavel>
                  <th className="text-right pl-3 pr-4 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-20">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {ordem.itens.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition"
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-brand-100 dark:bg-brand-900/20 flex items-center justify-center">
                          {u.photoUrl ? (
                            <img
                              src={`${(import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/api$/, '')}${u.photoUrl}`}
                              alt={u.nome}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-brand-600 font-semibold text-sm">
                              {u.nome.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-800 dark:text-white whitespace-nowrap">
                          {u.nome}
                        </p>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {u.login}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          TIPO_BADGE[u.tipo] || TIPO_BADGE.operador
                        }`}
                      >
                        {TIPO_LABEL[u.tipo] || u.tipo}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {u.email || <span className="text-gray-300 dark:text-gray-600">—</span>}
                    </td>
                    <td className="px-3 py-3">
                      {u.isActive ? (
                        <Check size={16} className="text-green-500" />
                      ) : (
                        <XIcon size={16} className="text-red-400" />
                      )}
                    </td>
                    <td className="pr-3 pl-4 py-3 text-right">
                      <IdBadge id={u.chave ?? u.id} />
                    </td>
                    <td className="pl-3 pr-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedUser(u);
                            setFormError("");
                            setModalMode("edit");
                          }}
                          className={iconBtnCls}
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        {!isOperador && (
                          <>
                            <button
                              onClick={() => openModulosModal(u)}
                              className={iconBtnCls}
                              title="Definir módulos com acesso"
                            >
                              <LayoutGrid size={15} />
                            </button>
                            <button
                              onClick={() => openCalendarModal(u)}
                              className={iconBtnCls}
                              title="Integração com Google Calendar"
                            >
                              <CalendarDays size={15} />
                            </button>
                            <button
                              onClick={() => openAtalhoModal(u)}
                              className={iconBtnCls}
                              title="Criar atalhos na tela principal"
                            >
                              <Star size={15} />
                            </button>
                            <button
                              onClick={() => handleDelete(u)}
                              className={iconBtnCls}
                              title="Excluir"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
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
          onPageChange={(p) => loadUsers(p)}
        />
      </div>

      {/* Modal — Definir Módulos com Acesso */}
      {modulosModalUser && (
        <Janela aoFechar={() => setModulosModalUser(null)} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white">Definir módulos com acesso</h2>
                <p className="text-xs text-gray-500 mt-0.5">{modulosModalUser.nome}</p>
              </div>
              <button aria-label="Fechar" onClick={() => setModulosModalUser(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Linha de inclusão */}
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label htmlFor="usuarios-modulo" className="block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-1">Módulo</label>
                  <select id="usuarios-modulo"
                    value={novoModulo}
                    onChange={e => { setNovoModulo(e.target.value); setNovaFuncao(""); }}
                    className={selectCls}
                  >
                    <option value="">— Selecione —</option>
                    {modulosAtalho.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                  <label htmlFor="usuarios-funcao" className="block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-1">Função</label>
                  <select id="usuarios-funcao"
                    value={novaFuncao}
                    onChange={e => setNovaFuncao(e.target.value)}
                    className={selectCls}
                    disabled={!novoModulo}
                  >
                    <option value="">— Selecione —</option>
                    {(atalhosMap[novoModulo] ?? [])
                      .slice()
                      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
                      .map(f => <option key={f.label} value={f.label}>{f.label}</option>)}
                  </select>
                </div>
                <button
                  onClick={handleAddModuloFuncao}
                  disabled={!novoModulo || !novaFuncao}
                  className="px-4 py-2 text-sm rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Incluir módulo/função
                </button>
              </div>

              {/* Tabela */}
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Módulo</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Função</th>
                      <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modulosAcessoItens.length === 0 ? (
                      <ListaVazia comoLinha compacto colunas={3} titulo="Nenhum módulo/função adicionado" />
                    ) : modulosAcessoItens.map((item, idx) => (
                      <tr key={idx} className="border-t border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                          {modulosAtalho.find(m => m.key === item.modulo)?.label ?? item.modulo}
                        </td>
                        <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">{item.funcao}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => handleRemoveModuloFuncao(idx)}
                            className={iconBtnCls}
                            title="Remover"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end gap-2 p-5 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <button onClick={() => setModulosModalUser(null)} className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">Cancelar</button>
              <button onClick={handleSaveModulos} disabled={savingModal} className="px-4 py-2 text-sm rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60">
                {savingModal ? "Gravando..." : "Gravar"}
              </button>
            </div>
          </div>
        </Janela>
      )}

      {trocarExecutorAberto && <TrocarExecutorJanela aoFechar={() => setTrocarExecutorAberto(false)} />}

      {/* Modal — Integração com Google Calendar */}
      {calendarModalUser && (
        <Janela aoFechar={() => setCalendarModalUser(null)} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md shadow-xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white">Integração com Google Calendar</h2>
                <p className="text-xs text-gray-500 mt-0.5">{calendarModalUser.nome}</p>
              </div>
              <button aria-label="Fechar" onClick={() => setCalendarModalUser(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <p className="text-xs text-gray-500 dark:text-gray-400">Informe o ID do calendário Google para sincronizar os compromissos deste usuário. O ID pode ser encontrado nas configurações do Google Calendar.</p>
              <div>
                <label htmlFor="usuarios-id-do-calendario-google" className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">ID do Calendário Google</label>
                <input id="usuarios-id-do-calendario-google"
                  type="text"
                  value={calendarId}
                  onChange={e => setCalendarId(e.target.value)}
                  placeholder="exemplo@group.calendar.google.com"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              {calendarId && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 text-xs text-green-700 dark:text-green-400">
                  <Check size={14} />
                  Calendário configurado
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 p-5 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <button onClick={() => setCalendarModalUser(null)} className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">Cancelar</button>
              <button onClick={handleSaveCalendar} disabled={savingModal} className="px-4 py-2 text-sm rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60">
                {savingModal ? "Gravando..." : "Gravar"}
              </button>
            </div>
          </div>
        </Janela>
      )}

      {/* Modal — Atalhos na Tela Principal */}
      {atalhoModalUser && (
        <Janela aoFechar={() => setAtalhoModalUser(null)} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-6 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white">Atalhos na tela principal</h2>
                <p className="text-xs text-gray-500 mt-0.5">{atalhoModalUser.nome}</p>
              </div>
              <button aria-label="Fechar" onClick={() => setAtalhoModalUser(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Linha de inclusão */}
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label htmlFor="usuarios-modulo-2" className="block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-1">Módulo</label>
                  <select id="usuarios-modulo-2"
                    value={novoModuloAtalho}
                    onChange={e => { setNovoModuloAtalho(e.target.value); setNovoAtalho(""); }}
                    className={selectCls}
                  >
                    <option value="">— Selecione —</option>
                    {modulosAtalho.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                  <label htmlFor="usuarios-tela" className="block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-1">Tela</label>
                  <select id="usuarios-tela"
                    value={novoAtalho}
                    onChange={e => setNovoAtalho(e.target.value)}
                    className={selectCls}
                    disabled={!novoModuloAtalho}
                  >
                    <option value="">— Selecione —</option>
                    {(atalhosMap[novoModuloAtalho] ?? [])
                      .filter(a => !atalhosSelecionados.includes(a.path))
                      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
                      .map(a => <option key={a.path} value={a.path}>{a.label}</option>)}
                  </select>
                </div>
                <button
                  onClick={handleAddAtalho}
                  disabled={!novoModuloAtalho || !novoAtalho}
                  className="px-4 py-2 text-sm rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Incluir atalho
                </button>
              </div>

              {/* Tabela */}
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Módulo</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Tela</th>
                      <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {atalhosSelecionados.length === 0 ? (
                      <ListaVazia comoLinha compacto colunas={3} titulo="Nenhum atalho adicionado" />
                    ) : atalhosSelecionados.map((path, idx) => {
                      const info = allAtalhosFlatDynamic.find(a => a.path === path);
                      return (
                        <tr key={idx} className="border-t border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50">
                          <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                            {info?.moduloLabel ?? "—"}
                          </td>
                          <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                            {info?.label ?? path}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              onClick={() => handleRemoveAtalho(idx)}
                              className={iconBtnDangerCls}
                              title="Remover"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end gap-2 p-5 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <button onClick={() => setAtalhoModalUser(null)} className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">Cancelar</button>
              <button onClick={handleSaveAtalhos} disabled={savingModal} className="px-4 py-2 text-sm rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60">
                {savingModal ? "Gravando..." : "Gravar"}
              </button>
            </div>
          </div>
        </Janela>
      )}

      {/* Modal */}
      {(modalMode === "create" || modalMode === "edit") && (
        <Janela aoFechar={closeModal} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-8 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-4xl shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {modalMode === "create"
                  ? "Novo Usuário"
                  : `Editar: ${selectedUser?.nome}`}
              </h2>
              <button aria-label="Fechar"
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <UserForm
                initial={selectedUser}
                onSubmit={modalMode === "create" ? handleCreate : handleUpdate}
                onCancel={closeModal}
                isLoading={formLoading}
                error={formError}
                isEditing={modalMode === "edit"}
                isOperadorSelf={isOperador && selectedUser?.id === loggedUser?.id}
                profiles={profiles}
                lotacoes={lotacoes}
                gradesHorario={gradesHorario}
                gruposClientes={gruposClientes}
                coresDestaque={coresDestaque}
                empresas={empresas}
                sindicatos={sindicatos}
              />
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
};

export default UsuariosPage;
