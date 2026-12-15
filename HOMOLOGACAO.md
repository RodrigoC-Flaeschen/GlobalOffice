# Homologação local do Global Office

Ambiente completo no seu computador: banco PostgreSQL, API e sistema. Ele começa vazio, só com a
Qualidata; os clientes de demonstração são criados pelos testes automáticos (seção 7).

## 1. Instalar (uma vez)

- **Docker Desktop**: https://www.docker.com/products/docker-desktop/ (Windows ou Mac).
  No Windows, aceite ativar o WSL 2 quando ele pedir e reinicie.
- **Git**: https://git-scm.com/downloads (ou GitHub Desktop: https://desktop.github.com/).

## 2. Baixar o código

```bash
git clone https://github.com/RodrigoC-Flaeschen/GlobalOffice.git
cd GlobalOffice
```

## 3. Subir o ambiente

```bash
docker compose up -d --build
```

A primeira vez leva de 5 a 10 minutos. Depois abra:

| O quê | Endereço |
|---|---|
| **Sistema** | http://localhost:8080 |
| Documentação da API (Swagger) | http://localhost:3000/api/docs |
| Banco (DBeaver, pgAdmin…) | `localhost:5433` (só neste computador), banco `globaloffice`, usuário `globaloffice_owner`, senha `owner-homologacao` |

**Segurança da homologação** (ver `docs/SEGURANCA.md`):

- O banco só aceita conexões deste computador. Para liberar na rede, crie um arquivo `.env`
  ao lado do `docker-compose.yml` com `DB_BIND=0.0.0.0` (não recomendado).
- O segredo do login e a chave que protege as senhas de SMTP/IA/WhatsApp são gerados
  sozinhos no primeiro uso e ficam no volume `segredos`. **Não apague esse volume**: sem ele
  todos precisam entrar de novo e as senhas de SMTP/IA/WhatsApp precisam ser digitadas de novo.

Na tela de login, marque **"Não sou um robô"** antes de clicar em Entrar. Na homologação ele usa a chave de
teste do Google: sempre aprova na hora e mostra um aviso vermelho "somente para testes" — isso é esperado.

## 4. Logins de teste

O ambiente nasce só com a Qualidata:

| Cliente (CNPJ no login) | Usuário | Senha |
|---|---|---|
| Qualidata Informática — `26.481.887/0001-70` | `homologacao` | `Teste@123` |

Com ele você cadastra clientes e libera módulos. Cada cliente novo ganha o usuário `gerente`
com a senha inicial **`123456`**; no primeiro acesso o sistema pede para trocar por uma senha
nova, que pode ser qualquer uma (só não pode repetir a senha inicial).

### Clientes de demonstração

Rodar os testes automáticos (seção 7) cria, pela própria API, os clientes abaixo. Depois disso
a senha de todos é **`Teste@123`**:

| Cliente (CNPJ no login) | Usuário | Módulos contratados | Para testar |
|---|---|---|---|
| Qualidata Informática — `26.481.887/0001-70` | `homologacao` | Administração Master | Cadastro de clientes, liberar módulos |
| Escritório Demo Completo — `11.222.333/0001-81` | `gerente` | Administrativo, Financeiro, Jurídico | Tudo, e a conversa entre os módulos |
| Escritório Demo Completo — `11.222.333/0001-81` | `operador` | (mesmos, conforme perfil) | Permissões de perfil de operador |
| Empresa Demo Financeiro — `22.333.444/0001-90` | `gerente` | Só Financeiro | Não pode ver Administrativo nem Jurídico |
| Advocacia Demo Jurídico — `33.444.555/0001-09` | `gerente` | Administrativo + Jurídico | Não pode ver Financeiro |
| Cliente Demo Suspenso — `44.555.666/0001-27` | `gerente` | — | O login deve ser recusado |

Os clientes Demo Completo e Demo Financeiro ganham algumas receitas de exemplo.

**Apagar todos os clientes e começar de novo** (fica só a Qualidata; os bancos dos clientes também
são apagados):

```bash
docker compose exec -T -e SEED_HOMOLOGACAO=1 db sh -s < backend/scripts/homologacao/zerar-clientes.sh
```

Num banco recém-criado aparecem também alguns clientes reais antigos que vêm nas migrations
(Rodrigo, Eduardo etc.), sem senha conhecida; o comando acima também os remove.

**Um banco de dados por cliente.** Cada cliente tem o próprio banco (`GlobalOffice_001`, `GlobalOffice_002`...: o número é o
código sequencial do cliente no cadastro central), que
aparece no DBeaver/pgAdmin ao lado do banco central `globaloffice`. Ao cadastrar um cliente novo
pelo perfil master (Cadastro de Pessoas + Contrato), o banco dele é criado na hora; o usuário
`gerente` (senha inicial `123456`, trocada no primeiro acesso) fica dentro desse banco. Detalhes em `docs/BANCO-POR-CLIENTE.md`.

## 5. Atualizar para a versão mais nova

### Na hora, com dois cliques (Windows)

Dê dois cliques em **`atualizar.bat`**, na pasta do projeto (ou rode `.\atualizar.bat` no PowerShell).
Ele faz o `git pull` e o `docker compose up -d --build` e mostra o resultado. O Docker Desktop
precisa estar aberto.

Em qualquer sistema, o mesmo pode ser feito à mão:

```bash
git pull
docker compose up -d --build
```

As migrations novas rodam sozinhas a cada `up`.

### Sozinho, sempre que sair versão nova (Windows)

Instale uma vez, com dois cliques em **`scripts\homologacao\instalar-atualizacao-automatica.bat`**
(ou, no PowerShell, na pasta do projeto: `.\scripts\homologacao\instalar-atualizacao-automatica.bat`).
Não precisa ser administrador.

Isso cria no Windows a tarefa agendada **"GlobalOffice - Atualizar homologacao"**, que a cada
minuto olha se saiu versão nova na `main` do GitHub. Se saiu, ela baixa e reconstrói o
ambiente sozinha, sem abrir janela. Depois de cada merge, é só esperar um ou dois minutos e abrir o navegador.

Ela **não mexe em nada** quando:

- o Docker Desktop está fechado (atualiza quando você abrir);
- há arquivos alterados na pasta do projeto (para não perder o que você mudou);
- a pasta está em outra branch que não a `main`;
- você não está logado no Windows.

Se a construção falhar, ela não insiste na mesma versão: espera a próxima, ou use o `atualizar.bat`.

O histórico fica em **`%LOCALAPPDATA%\GlobalOffice\atualizacao.log`** (cole esse caminho no
Explorador de Arquivos para abrir).

Para remover: dois cliques em `scripts\homologacao\desinstalar-atualizacao-automatica.bat`.
Para mudar o intervalo, rode o instalador de novo no PowerShell com, por exemplo,
`.\scripts\homologacao\instalar-atualizacao-automatica.bat -Minutos 5`.
1 minuto é o menor intervalo que o Agendador de Tarefas do Windows aceita. Uma verificação
nunca começa enquanto a anterior ainda está rodando (por exemplo, no meio de um build).

## 6. Parar, recomeçar do zero

```bash
docker compose down        # para; os dados ficam guardados
docker compose down -v     # para e APAGA o banco e os arquivos enviados (volta ao estado inicial)
```

## 7. Rodar os testes automáticos de navegador (opcional)

Com o ambiente no ar e o Node.js 22 instalado (https://nodejs.org):

```bash
cd e2e
npm ci
npx playwright install chromium
npm test              # cria os clientes de demonstração (se faltarem) e roda tudo, sem abrir janela
npm run test:headed   # abre o navegador e você assiste
npm run report        # abre o relatório com prints de cada falha
```

## Problemas comuns

- **"port is already allocated"**: outra coisa usa a porta 8080, 3000 ou 5433. Troque, por exemplo:
  `WEB_PORT=8081 docker compose up -d` (variáveis `WEB_PORT`, `API_PORT`, `DB_PORT`).
- **Tela de login não entra**: confira o CNPJ do cliente na tabela acima e veja os logs com
  `docker compose logs api --tail=50`.
- **Ver se tudo está de pé**: `docker compose ps` (o `migrate` aparece como "Exited (0)", isso é normal).
