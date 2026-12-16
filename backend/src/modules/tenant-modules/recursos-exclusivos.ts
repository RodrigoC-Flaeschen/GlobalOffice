/*
 * Recursos que a Qualidata liga por cliente, dentro de um módulo contratado, na área
 * "Módulos exclusivos" do contrato do cliente. Cada um vira uma linha em tenant_features
 * e é o mesmo código usado por @RequireFeature e pelo featureKey do menu.
 */
import { ModuleCode } from './entities/tenant-module.entity';

export interface RecursoExclusivo {
  featureKey: string;
  moduleCode: ModuleCode;
  nome: string;
  descricao: string;
}

export const RECURSOS_EXCLUSIVOS: readonly RecursoExclusivo[] = [
  {
    featureKey: 'diarios',
    moduleCode: ModuleCode.JURIDICO,
    nome: 'Diários (publicações)',
    descricao: 'Gestor de publicações, captura pelos robôs e configurações',
  },
  {
    featureKey: 'anamnese_ia',
    moduleCode: ModuleCode.JURIDICO,
    nome: 'Anamnese e IA jurídica',
    descricao: 'Anamnese Jurídica e as funções de inteligência artificial',
  },
  {
    featureKey: 'cobrancas',
    moduleCode: ModuleCode.JURIDICO,
    nome: 'Cobranças/Execuções',
    descricao: 'Cadastro e consulta de devedores e geração de petições',
  },
];
