import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Seed: dados base do tenant Master (Qualidata / 26.481.887/0001-70).
 * Inclui: pessoas cadastradas, perfis de acesso, empresa, escritórios,
 *         estrutura organizacional, config SMTP, IA, WhatsApp e menu do sistema.
 */
export class SeedMasterData1737000000080 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Pessoas cadastradas no master
    await queryRunner.query(`
      INSERT INTO pessoas (id, tipo, tenant_id, nome, cpf_cnpj, razao_social, fantasia, tratamento, cep, endereco, numero, complemento, bairro, cidade, uf, cod_municipio, email, telefone, celular, sexo, data_nascimento, estado_civil, tipo_cliente, tipo_fornecedor, tipo_vendedor, tipo_auxiliar, tipo_funcionario, tipo_parte_adversa, ativo) VALUES
        (1, 'pf', NULL, 'Rodrigo Castro Flaeschen', '003.134.461-56', NULL, NULL, 'Sr', '70660045', 'Quadra AOS 4 Bloco E', '409', '', 'Área Octogonal', 'Brasília', 'DF', '5300108', 'rodrigo@qualidatainformatica.com.br', '', '(61) 98203-2112', 'M', '1987-12-22', 'Casado(a)', true, false, false, false, false, false, true),
        (2, 'pf', NULL, 'Gustavo Castro Flaeschen', '998.295.171-87', NULL, NULL, '', '70660045', 'Quadra AOS 4 Bloco E', '', '', 'Área Octogonal', 'Brasília', 'DF', '5300108', '', '', '(61) 98502-2112', 'M', '', '', true, false, true, false, true, false, true),
        (3, 'pf', NULL, 'Eduardo Flaeschen', '468.013.407-00', NULL, NULL, '', '70660045', 'Quadra AOS 4 Bloco E', '', '', 'Área Octogonal', 'Brasília', 'DF', '5300108', 'eduardo@qualidatainformatica.com.br', '', '(61) 98203-2122', 'M', '', '', true, false, false, false, false, false, true),
        (4, 'pj', NULL, 'QD Tecnologia da Informação', '09.324.545/0001-28', 'QD Tecnologia da Informação', 'QD Tec', NULL, '70660045', 'Quadra AOS 4 Bloco E', '', '', 'Área Octogonal', 'Brasília', 'DF', '5300108', 'rodrigo@qdtec.com.br', '', '', NULL, NULL, NULL, true, false, false, false, false, false, true),
        (5, 'pj', NULL, 'Qualidata Informatica', '26.481.887/0001-70', 'Qualidata Informatica', '', NULL, '70660045', 'Quadra AOS 4 Bloco E', '', '', 'Área Octogonal', 'Brasília', 'DF', '5300108', '', '', '', NULL, NULL, NULL, true, false, false, false, false, false, false)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Perfis de usuário
    await queryRunner.query(`
      INSERT INTO profiles (id, tenant_id, nome, descricao) VALUES
        (2, NULL, 'Consulta', 'Clientes que so podem visualizar as informações'),
        (3, NULL, 'Estagiario', 'Clientes que podem visualizar e incluir dados no sistema'),
        (4, NULL, 'Funcionario', 'este perfil pode visualizar, incluir e alterar a informações'),
        (5, NULL, 'Premium', 'Esse acesso pode visualizar, incluir, alterar e excluir algumas informações'),
        (6, 'd95450ea-1d7e-4117-813a-8dd9024b68a7', 'Estagiário', 'perfil com definições de acesso controlado'),
        (7, 'd95450ea-1d7e-4117-813a-8dd9024b68a7', 'Desenvolvedor', 'Perfil com mais permissões')
      ON CONFLICT (id) DO NOTHING;
    `);

    // Empresa Qualidata
    await queryRunner.query(`
      INSERT INTO empresas (id, tenant_id, cnpj, principal, razao_social, fantasia, cep, endereco, numero, complemento, bairro, cidade, uf, cod_municipio, email_financeiro, telefone, email_contador) VALUES
        (2, 'd95450ea-1d7e-4117-813a-8dd9024b68a7', '26.481.887/0001-70', true, 'Qualdiata Informatica LTDA', 'Qualidata', '70660-045', 'Quadra AOS 4 Bloco E', '', '', 'Área Octogonal', 'Brasília', 'DF', '5300108', NULL, '', NULL)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Escritórios
    await queryRunner.query(`
      INSERT INTO escritorios (id, tenant_id, escritorio, cnpj, cep, endereco, numero, bairro, cidade, uf, telefone, email, empresa_id) VALUES
        (1, NULL, 'Qualidata', '26.481.887/0001-70', NULL, NULL, NULL, NULL, 'Brasília', 'DF', '', '', 2),
        (2, NULL, 'QD', '', '', '', '', '', '', '', '', '', 3)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Estrutura Organizacional
    await queryRunner.query(`
      INSERT INTO estrutura_organizacional (id, tenant_id, escritorio_id, setor, sigla, empresa_id) VALUES
        (1, NULL, 1, 'Desenvolvimento', 'Dev', 2)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Configuração SMTP (senha e tokens ficam em branco: preencher pela tela, nunca no código)
    await queryRunner.query(`
      INSERT INTO smtp_configs (id, tenant_id, remetente, nome_padrao, host, porta, usuario, senha, copia_automatica) VALUES
        (1, NULL, 'globaloffice@qdtec.com.br', 'Global Office', 'smtp.qdtec.com.br', 587, 'globaloffice@qdtec.com.br', '', false)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Configs de IA
    await queryRunner.query(`
      INSERT INTO ia_configs (id, tenant_id, provider, email, token) VALUES
        (1, NULL, 'chatgpt', 'eduardo@qdtec.com.br', ''),
        (2, NULL, 'gemini', 'eduardo.flaeschen@gmail.com', '')
      ON CONFLICT (id) DO NOTHING;
    `);

    // Config WhatsApp
    await queryRunner.query(`
      INSERT INTO whatsapp_configs (id, tenant_id, telefone, token) VALUES
        (1, NULL, '61985022112', '')
      ON CONFLICT (id) DO NOTHING;
    `);

    // Configuração do menu do sistema
    await queryRunner.query(`
      INSERT INTO sistema_configs (id, chave, valor) VALUES
        ('d42930d1-4dc0-4d25-8060-66b7c4acda83', 'menu-sistema', '{"ia":[],"tabelas":[{"key":"areas","label":"Áreas","sistemas":["juridico"]},{"key":"assuntos-atendimento","label":"Assuntos do Atendimento","sistemas":["administrativo"]},{"key":"assuntos-tarefas","label":"Assuntos de Tarefas","sistemas":["administrativo"]},{"key":"autenticacao-2fa","label":"Autenticação 2 Fatores","sistemas":["juridico","financeiro","administrativo"]},{"key":"centros-custos","label":"Centros de Custos","sistemas":["financeiro"]},{"key":"cfop","label":"CFOP","sistemas":["financeiro"]},{"key":"classe-processos","label":"Classe de Processos","sistemas":["juridico"]},{"key":"class-advogados","label":"Classif. de Advogados","sistemas":["juridico"]},{"key":"class-clientes","label":"Classif. de Clientes","sistemas":["juridico","financeiro","administrativo"]},{"key":"class-processos","label":"Classif. de Processos","sistemas":["juridico"]},{"key":"class-tarefas","label":"Classif. de Tarefas","sistemas":["administrativo"]},{"key":"class-financeiras","label":"Classif. Financeiras","sistemas":["financeiro"]},{"key":"compromissos-prazos","label":"Compromissos de Prazos","sistemas":["juridico"]},{"key":"csosn","label":"CSOSN","sistemas":["financeiro"]},{"key":"cst-cofins","label":"CST COFINS","sistemas":["financeiro"]},{"key":"cst-icms","label":"CST ICMS","sistemas":["financeiro"]},{"key":"cst-ipi","label":"CST IPI","sistemas":["financeiro"]},{"key":"cst-pis","label":"CST PIS","sistemas":["financeiro"]},{"key":"especialidades-adv","label":"Especialidades de Advogados","sistemas":["juridico"]},{"key":"fases-acordo","label":"Fases do Acordo","sistemas":["juridico"]},{"key":"fases-processo","label":"Fases de Processo","sistemas":["juridico"]},{"key":"grupos-clientes","label":"Grupos de Clientes","sistemas":["juridico","financeiro","administrativo"]},{"key":"historico-padrao","label":"Histórico Padrão","sistemas":["juridico","financeiro","administrativo"]},{"key":"instrucoes-padronizadas","label":"Instruções Padronizadas","sistemas":["juridico"]},{"key":"itens-cobranca","label":"Itens para Cobrança","sistemas":["financeiro"]},{"key":"just-cancelamento","label":"Justif. de Cancelamento","sistemas":["financeiro"]},{"key":"just-inutilizacao","label":"Justif. de Inutilização","sistemas":["financeiro"]},{"key":"materias","label":"Matérias","sistemas":["juridico","administrativo"]},{"key":"natureza-operacao","label":"Natureza da Operação","sistemas":["financeiro"]},{"key":"objeto-acao","label":"Objeto da Ação","sistemas":["juridico"]},{"key":"obs-padronizada","label":"Observação Padronizada","sistemas":["juridico","financeiro","administrativo"]},{"key":"opcoes-pagamento","label":"Opções de Pagamento","sistemas":["financeiro","juridico"]},{"key":"orgao-julgador","label":"Órgão Julgador","sistemas":["juridico"]},{"key":"origem-mercadorias","label":"Origem de Mercadorias","sistemas":["financeiro"]},{"key":"profissoes","label":"Profissões","sistemas":["juridico"]},{"key":"qualificacoes","label":"Qualificações","sistemas":["juridico"]},{"key":"ramos-atividade","label":"Ramos da Atividade","sistemas":["juridico","financeiro","administrativo"]},{"key":"ramos-direito","label":"Ramos do Direito","sistemas":["juridico"]},{"key":"relatores","label":"Relatores","sistemas":["juridico"]},{"key":"situacoes-acordo","label":"Situações do Acordo","sistemas":["juridico"]},{"key":"situacoes-processo","label":"Situações do Processo","sistemas":["juridico"]},{"key":"tab-honorarios","label":"Tabela para Honorários","sistemas":["juridico"]},{"key":"tarefas-financeiras","label":"Tarefas Financeiras","sistemas":["juridico","financeiro","administrativo"]},{"key":"tipos-acao","label":"Tipos de Ação","sistemas":["juridico"]},{"key":"tipos-abono","label":"Tipos de Abono","sistemas":[]},{"key":"tipos-atendimento","label":"Tipos de Atendimento","sistemas":["administrativo"]},{"key":"tipos-audiencia","label":"Tipos de Audiência","sistemas":["juridico"]},{"key":"tipos-cobranca","label":"Tipos de Cobrança","sistemas":["financeiro"]},{"key":"tipos-compromisso","label":"Tipos de Compromisso","sistemas":["administrativo"]},{"key":"tipos-contato","label":"Tipos de Contato","sistemas":["financeiro","juridico","administrativo"]},{"key":"tipos-contrato","label":"Tipos de Contrato","sistemas":["financeiro"]},{"key":"tipos-documento","label":"Tipos de Documento","sistemas":["juridico","financeiro","administrativo"]},{"key":"tipos-execucao","label":"Tipos de Execução","sistemas":["juridico"]},{"key":"tipos-movimento","label":"Tipos de Movimento","sistemas":["financeiro"]},{"key":"tipos-tarefa","label":"Tipos de Tarefa","sistemas":["administrativo"]},{"key":"tipos-sentenca","label":"Tipos de Sentença","sistemas":["juridico"]},{"key":"tratamentos","label":"Tratamentos","sistemas":["juridico","financeiro","administrativo"]}],"juridico":[{"key":"acordos-cadastro","label":"Cadastro de Acordos","subgroup":"Acordos de Pagamento"},{"key":"acordos-consulta","label":"Consulta Acordos","subgroup":"Acordos de Pagamento"},{"key":"audiencias-consulta","label":"Consulta Audiências","subgroup":"Audiências"},{"key":"audiencias-registro","label":"Registro de Audiências","subgroup":"Audiências"},{"key":"prepostos","label":"Cadastro de Prepostos","subgroup":"Audiências"},{"key":"atualizacao-monetaria","label":"Atualização Monetária","subgroup":"Cálculos"},{"key":"devedores-cadastro","label":"Cadastro de Devedores","subgroup":"Cobranças / Execuções"},{"key":"devedores-consulta","label":"Consulta Devedores","subgroup":"Cobranças / Execuções"},{"key":"gerar-peticao","label":"Gerar Petição","subgroup":"Cobranças / Execuções"},{"key":"contratos-honor-cadastro","label":"Cadastro Cont. Honorários","subgroup":"Contrato Honorários"},{"key":"contratos-honor-consulta","label":"Consulta Cont. Honorários","subgroup":"Contrato Honorários"},{"key":"contratos-honor-parcelas","label":"Parcelas Cont. Honorários","subgroup":"Contrato Honorários"},{"key":"diarios-publicacoes","label":"Consulta Publicações","subgroup":"Diários"},{"key":"diarios-destaques","label":"Destaques nas Publicações","subgroup":"Diários"},{"key":"diarios-nomes","label":"Nomes Credenciados","subgroup":"Diários"},{"key":"diarios-gestor","label":"Gestor de Publicações","subgroup":"Diários"},{"key":"diarios-excecoes-orgaos","label":"Exceções — Órgãos","subgroup":"Diários"},{"key":"diarios-excecoes-varas","label":"Exceções — Varas","subgroup":"Diários"},{"key":"diarios-tarefas","label":"Tarefas Vinc. Publicação","subgroup":"Diários"},{"key":"foros-cadastro","label":"Cadastro de Foros","subgroup":"Foros"},{"key":"foros-consulta","label":"Consulta Foros","subgroup":"Foros"},{"key":"jurisprudencias-pesquisa","label":"Pesquisa Jurisprudências","subgroup":"Jurisprudências"},{"key":"jurisprudencias-registro","label":"Registro Jurisprudências","subgroup":"Jurisprudências"},{"key":"anamnese","label":"Anamnese Jurídica","subgroup":"Processual"},{"key":"andamentos","label":"Cadastro de Andamentos","subgroup":"Processual"},{"key":"prazos-cadastro","label":"Cadastro de Prazos","subgroup":"Processual"},{"key":"processos-cadastro","label":"Cadastro de Processos","subgroup":"Processual"},{"key":"prazos-consulta","label":"Consulta Prazos Judiciais","subgroup":"Processual"},{"key":"processos-consulta","label":"Consulta Processos","subgroup":"Processual"},{"key":"graficos","label":"Gráficos Judiciais","subgroup":"Processual"},{"key":"financeiro-juridico","label":"Financeiro Jurídico","subgroup":"Processual"},{"key":"pasta-automatica","label":"Pasta Automática","subgroup":"Processual"},{"key":"pre-participantes","label":"Pré-participantes","subgroup":"Processual"},{"key":"tarefas-processo","label":"Tarefas Vinc. Processo","subgroup":"Processual"}],"whatsapp":[{"key":"whatsapp-historico","label":"Histórico de Mensagens"}],"cadastros":[{"key":"advogados","label":"Advogados","sistemas":["juridico"]},{"key":"advogado-contrario","label":"Advogado Contrário","sistemas":["juridico"]},{"key":"impostos","label":"Impostos","sistemas":["financeiro"]},{"key":"pessoas","label":"Pessoas / Clientes","sistemas":["juridico","financeiro","administrativo"]},{"key":"produtos","label":"Produtos","sistemas":["financeiro"]},{"key":"servicos","label":"Serviços","sistemas":["juridico","financeiro"]},{"key":"taxas","label":"Taxas","sistemas":["financeiro"]},{"key":"consulta-pessoas","label":"Consulta de Pessoas","sistemas":["juridico","financeiro","administrativo"]},{"key":"contas-financeiras","label":"Contas Financeiras","sistemas":["financeiro"]},{"key":"empresas","label":"Empresas","sistemas":["juridico","financeiro","administrativo"]},{"key":"escritorios","label":"Escritórios","sistemas":["juridico","financeiro","administrativo"]},{"key":"estrutura-org","label":"Estrutura Organizacional","sistemas":["juridico","financeiro","administrativo"]},{"key":"estrutura-dre","label":"Estrutura DRE","sistemas":["financeiro"]},{"key":"formas-pagamento","label":"Formas de Pagamento","sistemas":["juridico","financeiro"]},{"key":"grupos-economicos","label":"Grupos Econômicos","sistemas":["financeiro"]},{"key":"perfis","label":"Perfis de Acesso","sistemas":["juridico","financeiro","administrativo"]},{"key":"plano-contas","label":"Plano de Contas","sistemas":["financeiro"]},{"key":"tabela-honorarios","label":"Tabela de Honorários","sistemas":["juridico"]},{"key":"usuarios","label":"Usuários","sistemas":["juridico","financeiro","administrativo"]}],"financeiro":[{"key":"boletos-remessa","label":"Arquivo de Remessa","subgroup":"Boletos"},{"key":"boletos-retorno","label":"Arquivo de Retorno","subgroup":"Boletos"},{"key":"boletos-cadastro","label":"Cadastro de Boletos","subgroup":"Boletos"},{"key":"boletos-consulta","label":"Consulta Boletos","subgroup":"Boletos"},{"key":"comissoes-consulta","label":"Consulta Comissões","subgroup":"Comissões"},{"key":"comissoes-controle","label":"Controle de Comissões","subgroup":"Comissões"},{"key":"conciliacao","label":"Conciliação Bancária","subgroup":"Contas"},{"key":"contas-consulta","label":"Consulta Contas","subgroup":"Contas"},{"key":"contas-movimentacao","label":"Movimentação de Contas","subgroup":"Contas"},{"key":"contratos-cadastro","label":"Cadastro de Contratos","subgroup":"Contratos"},{"key":"contratos-consulta","label":"Consulta Contratos","subgroup":"Contratos"},{"key":"titulos-cobranca","label":"Títulos de Cobrança","subgroup":"Contratos"},{"key":"dre","label":"Consulta DRE","subgroup":"Acesso Direto"},{"key":"fluxo-caixa","label":"Consulta Fluxo de Caixa","subgroup":"Acesso Direto"},{"key":"propostas","label":"Controle de Propostas","subgroup":"Acesso Direto"},{"key":"despesas-consulta","label":"Consulta Despesas","subgroup":"Despesas"},{"key":"despesas-estornos","label":"Estornos de Despesas","subgroup":"Despesas"},{"key":"despesas-lancamento","label":"Lançamento Despesas","subgroup":"Despesas"},{"key":"despesas-quitacao","label":"Quitação de Despesas","subgroup":"Despesas"},{"key":"estoque-consulta","label":"Consulta Estoque","subgroup":"Estoque"},{"key":"estoque-movimentacao","label":"Movimentação de Estoque","subgroup":"Estoque"},{"key":"cobranca-unidades","label":"Cadastro de Unidades","subgroup":"Gestão de Cobrança"},{"key":"cobranca-importacao","label":"Importação Excel","subgroup":"Gestão de Cobrança"},{"key":"cobranca-registros","label":"Registros de Cobrança","subgroup":"Gestão de Cobrança"},{"key":"cobranca-relatorios","label":"Relatórios da Cobrança","subgroup":"Gestão de Cobrança"},{"key":"cobranca-textos","label":"Textos para Notificações","subgroup":"Gestão de Cobrança"},{"key":"nfse-xml-contador","label":"Enviar XML Contador","subgroup":"NFSe"},{"key":"nfse-importacao","label":"Importação do XML","subgroup":"NFSe"},{"key":"nfse-status","label":"Status do Serviço","subgroup":"NFSe"},{"key":"rascunho-consulta","label":"Consulta Rascunhos","subgroup":"Rascunho"},{"key":"rascunho-lancamento","label":"Lançamento Rascunhos","subgroup":"Rascunho"},{"key":"receitas-consulta","label":"Consulta Receitas","subgroup":"Receitas"},{"key":"receitas-estornos","label":"Estornos de Receitas","subgroup":"Receitas"},{"key":"receitas-lancamento","label":"Lançamento Receitas","subgroup":"Receitas"},{"key":"receitas-quitacao","label":"Quitação de Receitas","subgroup":"Receitas"}],"configuracoes":[{"key":"controle-acesso","label":"Controle de Acesso","sistemas":["juridico","financeiro","administrativo"]},{"key":"whatsapp-config","label":"Configurar WhatsApp","sistemas":["whatsapp"]},{"key":"smtp","label":"Config. de SMTP","sistemas":["juridico","financeiro","administrativo"]},{"key":"diarios-config","label":"Configurações Diários","sistemas":["juridico"],"subgroup":"Diários"},{"key":"config-boletos","label":"Configurar Boletos","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"config-comissoes","label":"Configurar Comissões","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"config-nfe","label":"Configurar NFe","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"config-nfse","label":"Configurar NFSe","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"config-cobranca","label":"Config. Gestão Cobrança","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"modelos-notas","label":"Modelos de Notas","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"padrao-receitas","label":"Padrão para Receitas","sistemas":["financeiro"],"subgroup":"Configurações"},{"key":"ia-chatgpt","label":"Configurar ChatGPT","sistemas":["juridico","financeiro","administrativo"],"subgroup":"IA"},{"key":"ia-gemini","label":"Configurar Google Gemini","sistemas":["juridico","financeiro","administrativo"],"subgroup":"IA"},{"key":"ia-claude","label":"Configurar Claude IA","subgroup":"IA"}],"administrativo":[{"key":"agenda-atendimento","label":"Agenda do Atendimento","subgroup":"Agendas"},{"key":"agenda","label":"Agenda","subgroup":"Agendas"},{"key":"registro-eventos","label":"Registro de Eventos","subgroup":"Agendas"},{"key":"consulta-atendimento","label":"Consulta Atendimento","subgroup":"Atendimento"},{"key":"registro-atendimento","label":"Registro e Acompanhamento","subgroup":"Atendimento"},{"key":"banco-horas-consulta","label":"Consulta Banco de Horas","subgroup":"Banco de Horas"},{"key":"cronometros","label":"Cronômetros","subgroup":"Banco de Horas"},{"key":"lancamento-atividades","label":"Lançamento de Atividades","subgroup":"Banco de Horas"},{"key":"tarefas-consulta","label":"Consulta Tarefas","subgroup":"Controladoria"},{"key":"fluxo-tarefas","label":"Fluxo de Tarefas","subgroup":"Controladoria"},{"key":"quadro-atividades","label":"Quadro de Atividades","subgroup":"Controladoria"},{"key":"kanban","label":"Quadro Kanban","subgroup":"Controladoria"},{"key":"registro-tarefas","label":"Registro de Tarefas","subgroup":"Controladoria"},{"key":"docs-digitalizados","label":"Documentos Digitalizados","subgroup":"Documentos"},{"key":"docs-registrados","label":"Documentos Registrados","subgroup":"Documentos"},{"key":"editor-docs","label":"Editor de Documentos","subgroup":"Documentos"},{"key":"geracao-impressao","label":"Geração para Impressão","subgroup":"Documentos"},{"key":"conf-folha","label":"Configurações de Folha","subgroup":"Documentos"}]}'::jsonb)
      ON CONFLICT (id) DO NOTHING;
    `);

    // Os INSERTs acima usam IDs explícitos em colunas SERIAL — avança as
    // sequências para não colidir com o próximo cadastro feito pela tela.
    const sequences: Array<[string, string]> = [
      ['pessoas_id_seq', 'pessoas'],
      ['profiles_id_seq', 'profiles'],
      ['empresas_id_seq', 'empresas'],
      ['escritorios_id_seq', 'escritorios'],
      ['estrutura_organizacional_id_seq', 'estrutura_organizacional'],
      ['smtp_configs_id_seq', 'smtp_configs'],
      ['ia_configs_id_seq', 'ia_configs'],
      ['whatsapp_configs_id_seq', 'whatsapp_configs'],
    ];
    for (const [seq, table] of sequences) {
      await queryRunner.query(`
        SELECT setval(
          '${seq}',
          COALESCE((SELECT MAX(id) FROM ${table}), 1),
          (SELECT MAX(id) FROM ${table}) IS NOT NULL
        )
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const MASTER_ID = 'd95450ea-1d7e-4117-813a-8dd9024b68a7';
    await queryRunner.query(`DELETE FROM sistema_configs WHERE chave = 'menu-sistema';`);
    await queryRunner.query(`DELETE FROM whatsapp_configs WHERE tenant_id = '${MASTER_ID}';`);
    await queryRunner.query(`DELETE FROM ia_configs WHERE tenant_id = '${MASTER_ID}';`);
    await queryRunner.query(`DELETE FROM smtp_configs WHERE tenant_id = '${MASTER_ID}';`);
    await queryRunner.query(`DELETE FROM estrutura_organizacional WHERE tenant_id = '${MASTER_ID}';`);
    await queryRunner.query(`DELETE FROM escritorios WHERE tenant_id = '${MASTER_ID}';`);
    await queryRunner.query(`DELETE FROM empresas WHERE tenant_id = '${MASTER_ID}';`);
    await queryRunner.query(`DELETE FROM profiles WHERE tenant_id = '${MASTER_ID}' OR tenant_id IS NULL;`);
    await queryRunner.query(`DELETE FROM pessoas WHERE tenant_id IS NULL;`);
  }
}
