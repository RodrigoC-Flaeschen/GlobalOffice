/*
 * Botão "+" ao lado de uma lista de tabela auxiliar (Área, Tipo de tarefa, Centro de
 * custos...). Abre uma janela para cadastrar o item na hora, sem sair da tela, e devolve
 * o item criado para a tela já deixá-lo escolhido.
 *
 * Só aparece se o perfil puder incluir na tela da tabela (a API confere a mesma regra).
 *
 * Uso, em volta da lista que a tela já tem:
 *   <ComCadastroRapido tipo="areas" nomeItem="área" aoCriar={(i) => { ...põe na lista e escolhe... }}>
 *     <select ...>...</select>
 *   </ComCadastroRapido>
 */
import { useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import {
  inputCls, labelCls, iconBtnCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../styles/form";
import { api, getErrorMessage } from "../../services/api";
import { Janela } from "../ui/Janela";
import { Botao } from "../ui/Botao";
import { usePermissionDaTabela } from "../../hooks/usePermission";
import { carregarTabela, type ItemTabela } from "./cadastroRapido";

interface BotaoProps {
  /** Tipo da tabela em /v1/tabelas/:tipo (ex.: "tipos-tarefa"). */
  tipo: string;
  /** Nome do item no singular, para o título da janela ("área", "tipo de tarefa"). */
  nomeItem: string;
  /** Recebe o item criado: a tela põe na lista e deixa escolhido. */
  aoCriar: (item: ItemTabela) => void;
}

export function BotaoCadastroRapido({ tipo, nomeItem, aoCriar }: BotaoProps) {
  const [aberto, setAberto] = useState(false);
  const pode = usePermissionDaTabela(tipo);
  if (!pode.canCreate) return null;
  const titulo = `Cadastrar ${nomeItem}`;
  return (
    <>
      <button type="button" className={`${iconBtnCls} shrink-0 self-center`} title={titulo} aria-label={titulo} onClick={() => setAberto(true)}>
        <Plus size={16} />
      </button>
      {aberto && (
        <JanelaNovoItem
          tipo={tipo}
          titulo={titulo}
          aoFechar={() => setAberto(false)}
          aoCriar={(item) => {
            setAberto(false);
            // As outras listas desta tabela passam a trazer o item novo.
            void carregarTabela(tipo, true).catch(() => {});
            aoCriar(item);
          }}
        />
      )}
    </>
  );
}

/** A lista da tela com o "+" ao lado. */
export function ComCadastroRapido({ children, ...props }: BotaoProps & { children: React.ReactNode }) {
  return (
    <div className="flex gap-1 items-center [&>select]:min-w-0">
      {children}
      <BotaoCadastroRapido {...props} />
    </div>
  );
}

function JanelaNovoItem({ tipo, titulo, aoFechar, aoCriar }: { tipo: string; titulo: string; aoFechar: () => void; aoCriar: (i: ItemTabela) => void }) {
  const [descricao, setDescricao] = useState("");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campoId = `nova-${tipo}-descricao`;

  // Formulário próprio: o Enter aqui grava só o item, não o formulário da tela.
  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!descricao.trim()) { setErro("Informe a descrição."); return; }
    setGravando(true);
    try {
      const r = await api.post(`/v1/tabelas/${tipo}`, { descricao: descricao.trim() });
      aoCriar((r.data?.data ?? r.data) as ItemTabela);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  // Fora do formulário da tela no HTML (form dentro de form não vale).
  return createPortal(
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} max-w-md my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar}>
          <div className="p-6 space-y-3">
            <div>
              <label htmlFor={campoId} className={labelCls}>Descrição</label>
              <input id={campoId} maxLength={300} value={descricao} onChange={(e) => { setErro(""); setDescricao(e.target.value); }} className={inputCls} />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={gravando}>Gravar</Botao>
          </div>
        </form>
      </div>
    </Janela>,
    document.body,
  );
}
