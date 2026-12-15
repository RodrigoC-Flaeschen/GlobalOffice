/*
 * Mensagem de erro logo abaixo do campo. Use junto com useErrosCampos:
 *   <MensagemCampo campos={campos} nome="descricao" />
 * ou solta: <MensagemCampo id="erro-cpf" mensagem={erroCpf} />
 */
import { AlertCircle } from "lucide-react";
import type { ErrosCampos } from "../../hooks/useErrosCampos";

type Props = { campos: ErrosCampos; nome: string } | { id: string; mensagem?: string | null };

export function MensagemCampo(props: Props) {
  const mensagem = "campos" in props ? props.campos.erro(props.nome) : props.mensagem;
  const id = "campos" in props ? props.campos.idErro(props.nome) : props.id;
  if (!mensagem) return null;
  return (
    <span id={id} role="alert" className="mt-1 flex items-center gap-1 text-xs text-error-600 dark:text-error-400">
      <AlertCircle size={13} aria-hidden="true" className="shrink-0" />
      {mensagem}
    </span>
  );
}

export default MensagemCampo;
