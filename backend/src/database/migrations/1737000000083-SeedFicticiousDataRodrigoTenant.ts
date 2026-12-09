import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Dados fictícios para testes, vinculados ao cliente
 * Rodrigo Castro Flaeschen (CNPJ/CPF 003.134.461-56).
 *
 * Popula 3 registros em cada uma das telas do menu "Tabelas" (as que são
 * específicas por cliente — as tabelas fiscais globais como CFOP/CSOSN/CST
 * já são compartilhadas por todos os clientes e não precisam de duplicata),
 * além de 5 registros na tela "Pessoas / Clientes".
 */
const TENANT_ID = '3841859b-283e-4a21-8f72-892e1ea89de2';

export class SeedFicticiousDataRodrigoTenant1737000000083 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Tabelas simples (tipo, descricao) ──────────────────────────────────────
    const simpleTypes: Record<string, string[]> = {
      areas: ['Cível', 'Trabalhista', 'Tributário'],
      'assuntos-tarefas': ['Elaboração de Petição', 'Revisão de Contrato', 'Reunião com Cliente'],
      'centros-custos': ['Administrativo', 'Comercial', 'Financeiro'],
      'class-advogados': ['Sênior', 'Pleno', 'Júnior'],
      'class-financeiras': ['Receita Operacional', 'Despesa Fixa', 'Despesa Variável'],
      'class-processos': ['Alta Prioridade', 'Prioridade Normal', 'Baixa Prioridade'],
      'class-tarefas': ['Urgente', 'Rotina', 'Planejada'],
      'classe-processos': ['Procedimento Comum', 'Execução Fiscal', 'Mandado de Segurança'],
      'compromissos-prazos': ['Prazo Recursal', 'Audiência Designada', 'Prazo para Contestação'],
      'fases-acordo': ['Proposta Enviada', 'Em Negociação', 'Acordo Fechado'],
      'fases-processo': ['Petição Inicial', 'Instrução', 'Sentença'],
      'historico-padrao': ['Cliente contatado por telefone', 'Documentos recebidos', 'Processo protocolado'],
      'instrucoes-padronizadas': ['Enviar comprovante de residência', 'Assinar procuração', 'Anexar RG e CPF'],
      'itens-cobranca': ['Honorários Advocatícios', 'Custas Processuais', 'Taxa de Urgência'],
      'just-cancelamento': ['Cliente desistiu', 'Erro de cadastro', 'Duplicidade'],
      'just-inutilizacao': ['Erro de numeração', 'Nota emitida em duplicidade', 'Dados incorretos'],
      'objeto-acao': ['Cobrança', 'Indenização por Danos Morais', 'Rescisão Contratual'],
      'obs-padronizada': ['Aguardando retorno do cliente', 'Processo em análise', 'Documentação pendente'],
      'opcoes-pagamento': ['À Vista', 'Parcelado em 3x', 'Boleto Mensal'],
      'orgao-julgador': ['1ª Vara Cível de Brasília', 'TRT 10ª Região', 'TRF 1ª Região'],
      qualificacoes: ['Autônomo', 'Empresário', 'Aposentado'],
      'ramos-direito': ['Direito Civil', 'Direito Trabalhista', 'Direito Tributário'],
      relatores: ['Des. João da Silva', 'Des. Maria Oliveira', 'Juiz Carlos Souza'],
      'situacoes-acordo': ['Em Aberto', 'Cumprido', 'Descumprido'],
      'situacoes-processo': ['Em Andamento', 'Suspenso', 'Arquivado'],
      'tarefas-financeiras': ['Emitir Nota Fiscal', 'Conferir Pagamento', 'Enviar Cobrança'],
      'tipos-abono': ['Falta Justificada', 'Licença Médica', 'Férias'],
      'tipos-acao': ['Ação de Cobrança', 'Ação Trabalhista', 'Ação Declaratória'],
      'tipos-atendimento': ['Presencial', 'Videoconferência', 'Telefônico'],
      'tipos-audiencia': ['Conciliação', 'Instrução e Julgamento', 'Una'],
      'tipos-cobranca': ['Amigável', 'Judicial', 'Protesto'],
      'tipos-compromisso': ['Reunião Interna', 'Audiência', 'Prazo Fatal'],
      'tipos-contrato': ['Prestação de Serviços', 'Honorários', 'Confidencialidade'],
      'tipos-execucao': ['Execução Fiscal', 'Execução de Título Extrajudicial', 'Execução Trabalhista'],
      'tipos-movimento': ['Entrada', 'Saída', 'Transferência'],
      'tipos-tarefa': ['Jurídica', 'Administrativa', 'Financeira'],
      'tipos-sentenca': ['Procedente', 'Improcedente', 'Parcialmente Procedente'],
      'classificacoes-clientes': ['Cliente VIP', 'Cliente Padrão', 'Cliente Eventual'],
      'grupos-clientes': ['Pessoa Física', 'Pessoa Jurídica', 'Grupo Econômico ABC'],
      tratamentos: ['Sr.', 'Sra.', 'Dr.'],
      materias: ['Direito Civil', 'Direito Trabalhista', 'Direito Tributário'],
      profissoes: ['Advogado', 'Contador', 'Empresário'],
      'ramos-atividade': ['Comércio Varejista', 'Prestação de Serviços', 'Indústria'],
      'tipos-contato': ['Telefone Principal', 'E-mail Comercial', 'WhatsApp'],
      'tipos-documentos': ['RG', 'CPF', 'Comprovante de Residência'],
      'especialidades-advogados': ['Trabalhista', 'Cível', 'Tributário'],
    };

    for (const [tipo, descricoes] of Object.entries(simpleTypes)) {
      const values = descricoes
        .map((d) => `('${tipo}', '${TENANT_ID}', '${d.replace(/'/g, "''")}', true)`)
        .join(',\n        ');
      await queryRunner.query(`
        INSERT INTO tabelas_itens (tipo, tenant_id, descricao, ativo) VALUES
        ${values}
        ON CONFLICT DO NOTHING;
      `);
    }

    // ── Tabelas com código (tipo, codigo, descricao) ────────────────────────────
    const codeTypes: Record<string, [string, string][]> = {
      'tabela-honorarios': [
        ['001', 'Honorário Fixo'],
        ['002', 'Honorário por Êxito'],
        ['003', 'Honorário Contratual'],
      ],
    };

    for (const [tipo, rows] of Object.entries(codeTypes)) {
      const values = rows
        .map(([codigo, d]) => `('${tipo}', '${TENANT_ID}', '${codigo}', '${d.replace(/'/g, "''")}', true)`)
        .join(',\n        ');
      await queryRunner.query(`
        INSERT INTO tabelas_itens (tipo, tenant_id, codigo, descricao, ativo) VALUES
        ${values}
        ON CONFLICT DO NOTHING;
      `);
    }

    // ── Assuntos do Atendimento (hierárquico: parent = especialidades-advogados) ─
    await queryRunner.query(`
      INSERT INTO tabelas_itens (tipo, tenant_id, descricao, ativo, parent_id)
      SELECT 'assuntos-atendimento', '${TENANT_ID}', v.descricao, true, e.id
      FROM (VALUES
        ('Consulta Inicial', 'Trabalhista'),
        ('Audiência', 'Cível'),
        ('Orientação Fiscal', 'Tributário')
      ) AS v(descricao, especialidade)
      JOIN tabelas_itens e
        ON e.tipo = 'especialidades-advogados'
       AND e.tenant_id = '${TENANT_ID}'
       AND e.descricao = v.especialidade
      ON CONFLICT DO NOTHING;
    `);

    // ── Pessoas / Clientes ───────────────────────────────────────────────────────
    await queryRunner.query(`
      INSERT INTO pessoas (
        tipo, tenant_id, nome, cpf_cnpj, razao_social, fantasia,
        cidade, uf, email, telefone, celular, tipo_cliente, ativo
      ) VALUES
        ('pf', '${TENANT_ID}', 'Carlos Eduardo Mendes', '123.456.789-00', NULL, NULL, 'Brasília', 'DF', 'carlos.mendes@exemplo.com', '', '(61) 99999-0001', true, true),
        ('pf', '${TENANT_ID}', 'Fernanda Lima Souza', '234.567.890-11', NULL, NULL, 'Brasília', 'DF', 'fernanda.souza@exemplo.com', '', '(61) 99999-0002', true, true),
        ('pj', '${TENANT_ID}', 'Comércio Alfa Ltda', '12.345.678/0001-90', 'Comércio Alfa Ltda', 'Alfa Comércio', 'Brasília', 'DF', 'contato@alfacomercio.exemplo.com', '(61) 3333-0001', '', true, true),
        ('pj', '${TENANT_ID}', 'Construtora Beta S.A.', '23.456.789/0001-01', 'Construtora Beta S.A.', 'Beta Construções', 'Brasília', 'DF', 'contato@betaconstrucoes.exemplo.com', '(61) 3333-0002', '', true, true),
        ('pf', '${TENANT_ID}', 'Juliana Costa Ribeiro', '345.678.901-22', NULL, NULL, 'Brasília', 'DF', 'juliana.ribeiro@exemplo.com', '', '(61) 99999-0003', true, true)
      ON CONFLICT DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM tabelas_itens WHERE tenant_id = '${TENANT_ID}';`);
    await queryRunner.query(`
      DELETE FROM pessoas WHERE tenant_id = '${TENANT_ID}' AND cpf_cnpj IN (
        '123.456.789-00', '234.567.890-11', '12.345.678/0001-90',
        '23.456.789/0001-01', '345.678.901-22'
      );
    `);
  }
}
