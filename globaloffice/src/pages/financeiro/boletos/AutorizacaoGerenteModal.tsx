/*
 * Pedido de autorização do gerente: o operador alterou o valor do boleto e precisa do
 * login e da senha de um gerente para gravar (igual ao sistema antigo).
 */
import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import {
  inputCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
} from "../../../styles/form";

export interface AutorizacaoGerente {
  login: string;
  senha: string;
}

interface Props {
  /** Grava com a autorização; devolve a mensagem de erro, ou null se deu certo. */
  autorizar: (autorizacao: AutorizacaoGerente) => Promise<string | null>;
  aoFechar: () => void;
}

export function AutorizacaoGerenteModal({ autorizar, aoFechar }: Props) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!login.trim() || !senha) {
      setErro("Informe o login e a senha do gerente.");
      return;
    }
    setEnviando(true);
    const mensagem = await autorizar({ login: login.trim(), senha });
    setEnviando(false);
    if (mensagem) {
      setErro(mensagem);
      setSenha("");
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <form onSubmit={enviar} className={`${modalBoxCls} !max-w-sm`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Autorização do gerente</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
            <X size={18} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Alterar o valor do boleto precisa da autorização de um gerente. Peça para ele digitar o login e a senha.
          </p>
          <div>
            <label htmlFor="autorizacao-login" className={labelCls}>Login do gerente</label>
            <input id="autorizacao-login" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="off" autoFocus className={inputCls} />
          </div>
          <div>
            <label htmlFor="autorizacao-senha" className={labelCls}>Senha</label>
            <input id="autorizacao-senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" className={inputCls} />
          </div>
          {erro && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erro}</p>
          )}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" carregando={enviando} icone={<ShieldCheck size={16} />}>Autorizar e gravar</Botao>
        </div>
      </form>
    </Janela>
  );
}
