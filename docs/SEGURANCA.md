# Segurança — o que o sistema faz e o que configurar

Resumo das proteções (varredura de segurança de dezembro/2026, PR 20) e do que precisa
ser configurado em cada instalação.

## Configurar em produção

| Variável | Para quê | Se não definir |
|---|---|---|
| `JWT_SECRET` (32+ caracteres) | assina o login | a API gera um aleatório em `JWT_SECRET_FILE`; sem nenhum dos dois ela não sobe. Valores que já estiveram no código são recusados. |
| `DATA_SECRET_KEY` | criptografa senhas de SMTP e chaves de IA/WhatsApp no banco | gera em `DATA_SECRET_FILE`. **Guarde essa chave**: se ela mudar, as senhas guardadas precisam ser digitadas de novo. |
| `FRONTEND_URL`, `CORS_ORIGINS` | endereços exatos que podem chamar a API pelo navegador | só o `FRONTEND_URL` |
| `ENABLE_SWAGGER` | documentação `/api/docs` | desligada em produção |
| `RECAPTCHA_SECRET_KEY` | "Não sou um robô" | a chave de teste do Google sempre aprova: use a chave real |
| `LOGIN_RATE_LIMIT` | tentativas de login por minuto, por endereço | 10 |
| `DB_BIND` | em que endereço o banco escuta (docker compose) | `127.0.0.1` |

Senha do usuário `master`: quem entra com a senha de fábrica (`Master@2025`) é obrigado a
trocar no mesmo acesso. Troque já nas instalações existentes.

## Regras que o código garante

- **Usuários e perfis**: só o gerente/administrador altera, reseta, exclui ou troca a foto de
  outro usuário. Gerente com perfil restrito não mexe em quem tem acesso total nem concede
  acesso total. No próprio cadastro só dados pessoais (senha em "Trocar senha"). Perfis e
  permissões: só quem tem acesso total. Reset feito pela gerência obriga a trocar a senha e
  derruba as sessões abertas. Regras em `backend/src/modules/users/user-access.ts`.
- **Sessão**: renovar a sessão repete as checagens do login (usuário ativo, validade, horário,
  cliente ativo). Usuário desativado ou com senha resetada perde as sessões.
- **Login**: mensagem única para CNPJ/usuário/senha errados; limite por endereço; bloqueio de
  15 minutos depois de 10 senhas erradas no mesmo login; código 2FA aleatório seguro, guardado
  como hash e invalidado no primeiro erro.
- **Configurações sensíveis** (SMTP, 2FA, IA, WhatsApp): só o administrador do cliente altera.
  Senhas e chaves nunca voltam inteiras para a tela e ficam criptografadas no banco. O teste de
  SMTP não aceita endereços internos nem portas que não são de e-mail. E-mail exige TLS.
- **Uploads** (`backend/src/common/upload`): nome gerado pelo servidor, lista de extensões,
  limite de tamanho, imagens conferidas pelo conteúdo. Só as fotos são públicas; documentos e
  anexos saem por rotas com login que conferem o cliente, sempre como download seguro.
- **Planilhas importadas** são lidas numa thread separada, com tempo máximo (a biblioteca
  `xlsx` do npm tem falhas conhecidas e a versão corrigida não está no npm).
- **Telas**: HTML montado com dados de usuários passa por `globaloffice/src/utils/htmlSeguro.ts`
  (DOMPurify) antes de aparecer em prévias, impressões e modelos de documento.
- **Cabeçalhos**: helmet na API e cabeçalhos de segurança no nginx (que roda sem root).

## Pendências conhecidas

- RLS: a liberação total (`app.rls_bypass`) ainda é uma configuração da sessão. O ideal é um
  usuário de banco separado para a parte central (fica para quando os usuários do banco
  forem revistos).
- Renovação da sessão sem troca do token a cada uso (rotação), para não derrubar quem usa o
  sistema em várias abas.
- `typeorm` 1.x e a troca do `xlsx` por uma biblioteca mantida.
- Proteger a branch `main` no GitHub (Settings → Branches): o PC de homologação baixa e roda
  o que entra nela.
