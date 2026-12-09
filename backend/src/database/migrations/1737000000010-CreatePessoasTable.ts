import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePessoasTable1737000000010 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE pessoas (
        id SERIAL PRIMARY KEY,
        tipo VARCHAR(2) NOT NULL DEFAULT 'pf',
        tenant_id UUID,
        nome VARCHAR(200) NOT NULL,
        cpf_cnpj VARCHAR(20),
        razao_social VARCHAR(200),
        fantasia VARCHAR(100),
        tratamento VARCHAR(40),
        cep VARCHAR(20),
        endereco VARCHAR(300),
        numero VARCHAR(20),
        complemento VARCHAR(100),
        bairro VARCHAR(100),
        cidade VARCHAR(100),
        uf VARCHAR(2),
        cod_municipio VARCHAR(20),
        email VARCHAR(200),
        telefone VARCHAR(20),
        celular VARCHAR(20),
        sexo VARCHAR(2),
        data_nascimento VARCHAR(10),
        estado_civil VARCHAR(50),
        profissao VARCHAR(40),
        naturalidade VARCHAR(80),
        nacionalidade VARCHAR(80),
        conjuge VARCHAR(80),
        nascimento_conjuge VARCHAR(10),
        nome_mae VARCHAR(200),
        nome_pai VARCHAR(200),
        rg VARCHAR(20),
        orgao_rg VARCHAR(20),
        ctps VARCHAR(20),
        nit VARCHAR(20),
        classificacao VARCHAR(100),
        pasta_arq_fisico VARCHAR(50),
        vendedor_parceiro VARCHAR(100),
        ramo_atividade VARCHAR(100),
        tabela_honorarios VARCHAR(100),
        valor_hora VARCHAR(20),
        matricula VARCHAR(30),
        contribuinte VARCHAR(2),
        cnae VARCHAR(100),
        site VARCHAR(200),
        representante VARCHAR(100),
        cargo VARCHAR(80),
        celular_representante VARCHAR(20),
        inscricao_estadual VARCHAR(30),
        inscricao_municipal VARCHAR(30),
        codigo_contabil VARCHAR(30),
        receber_email_nf BOOLEAN NOT NULL DEFAULT FALSE,
        retencao_iss BOOLEAN NOT NULL DEFAULT FALSE,
        tipo_cliente BOOLEAN NOT NULL DEFAULT FALSE,
        tipo_fornecedor BOOLEAN NOT NULL DEFAULT FALSE,
        tipo_vendedor BOOLEAN NOT NULL DEFAULT FALSE,
        tipo_auxiliar BOOLEAN NOT NULL DEFAULT FALSE,
        tipo_funcionario BOOLEAN NOT NULL DEFAULT FALSE,
        tipo_parte_adversa BOOLEAN NOT NULL DEFAULT FALSE,
        observacoes TEXT,
        ativo BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_pessoas_tenant ON pessoas(tenant_id);`);
    await queryRunner.query(`CREATE INDEX idx_pessoas_nome ON pessoas(nome);`);
    await queryRunner.query(`CREATE INDEX idx_pessoas_deleted ON pessoas(deleted_at);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS pessoas;`);
  }
}
