/*
 * Regras do quadro societário: CPF válido e só números; para buscar no DJEN é preciso
 * um e-mail que receba as publicações.
 */
import { cpfValido, soNumeros } from '../juridico/prepostos/cpf';
import { SocioDto } from './dto/socio.dto';

export interface SocioNormalizado {
  nome: string;
  nomeBusca: string | null;
  cpf: string | null;
  email: string | null;
  buscarDjen: boolean;
  ativo: boolean;
}

/** Devolve os dados prontos para gravar, ou a mensagem do primeiro problema. */
export function normalizarSocio(dto: SocioDto): SocioNormalizado | string {
  const cpf = soNumeros(dto.cpf) || null;
  if (cpf && !cpfValido(cpf)) return 'CPF inválido.';
  const email = dto.email?.trim().toLowerCase() || null;
  const buscarDjen = dto.buscarDjen ?? false;
  if (buscarDjen && !email)
    return 'Para buscar no DJEN, informe o e-mail que recebe as publicações.';
  return {
    nome: dto.nome.trim(),
    nomeBusca: dto.nomeBusca?.trim() || null,
    cpf,
    email,
    buscarDjen,
    ativo: dto.ativo ?? true,
  };
}
