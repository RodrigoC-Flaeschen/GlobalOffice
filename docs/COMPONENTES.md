# Componentes e padrões visuais do app

Toda tela nova usa estes componentes e utilitários, em vez de montar a sua própria versão.

## Cores e tamanhos

- **Cores**: só as do tema (`globaloffice/src/index.css`, bloco `@theme`). A cor da marca é a
  escala `brand-*` (azul do logo, `#1E6FD9`), a mesma do site institucional.
  Nas telas use as classes (`bg-brand-600`, `text-gray-700`...). Onde a classe não chega
  (relatório impresso, `style={{...}}`, cores de categoria), use `cor` de `styles/cores.ts`.
  Nada de `#hex` solto no código.
- **Menu lateral**: fundo `bg-menu` (os logos do menu foram feitos para ele).
- **Rótulos de campo**: `labelCls` (12 px, letra normal: "Data de vencimento"). Nada de rótulo em caixa alta.
- **Fontes miúdas**: `text-2xs` (10 px), `text-3xs` (9 px), `text-theme-xs` (11 px). Nada de `text-[10px]`.
- **Camadas (o que fica na frente)**: uma escala só, no `@theme`. Nada de `z-[999]` ou `zIndex: 9999`.

  | Classe | Valor | Para quê |
  |---|---|---|
  | `z-suspenso` | 30 | listas suspensas e balões dentro da tela |
  | `z-fundo-menu` | 40 | fundo escuro do menu no celular |
  | `z-menu` | 50 | menu lateral |
  | `z-topo` | 60 | cabeçalho |
  | `z-janela` | 100 | janelas (`Janela` soma 10 a cada janela aberta por cima de outra) |
  | `z-aviso` | 1000 | avisos (toast) e o aviso de sessão expirada |

## Formatação (`utils/formatar.ts`)

| Função | Exemplo |
|---|---|
| `formatarMoeda(v)` | `R$ 1.234,56` |
| `formatarNumero(v, casas)` | `1.234,56` |
| `formatarPercentual(v)` | `12,50%` |
| `formatarData(d)` | `08/12/2026` |
| `formatarDataHora(d)` | `08/12/2026 10:05` |
| `formatarMesAno("2026-12")` | `12/2026` |

Valor vazio ou inválido vira `—`.

## Componentes (`components/ui`)

| Componente | Para quê |
|---|---|
| `Janela` | Toda janela (modal). Fecha com Esc (`aoFechar`), segura o Tab, foca o primeiro campo e devolve o foco ao fechar. |
| `Botao` | Botões `primario`, `secundario`, `perigo`, `discreto`. `carregando` trava o clique duplo. |
| `EtiquetaStatus` | Status (aberto, quitado, cancelado...) com texto amigável e cor do tema. Status novo: inclua na tabela do componente. |
| `ListaVazia` | Lista ou tabela vazia, com a ação que resolve (`acao`, ex.: "Cadastrar taxa"). Com busca/filtro ativo, passe `filtro={busca.trim() ? { termo: busca, aoLimpar } : undefined}`: vira "Nenhum resultado para …" com "Limpar busca"/"Limpar filtros". `comoLinha` dentro de `<tbody>`, `compacto` em listas dentro de formulário. |
| `ErroCarregamento` | Lista ou tela que não carregou: "Não foi possível carregar … — Tentar de novo", **no lugar da tabela** (nunca "Nenhum registro"). `comoLinha` dentro de `<tbody>`. |
| `EsqueletoTabela`, `EsqueletoFormulario` | Carregando: linhas cinza no formato do conteúdo, em vez do círculo girando. `comoLinhas colunas={N}` dentro de `<tbody>`. |
| `MensagemCampo` | Erro de preenchimento logo abaixo do campo (com `useErrosCampos`). |
| `DateInput`, `FileDropZone` | Data dd/mm/aaaa e envio de arquivos. |

Também em uso: `ConfirmDialog` (confirmação de exclusão, já usa `Janela` e `Botao`; se `onConfirm`
devolver uma Promise, a janela mostra "Excluindo…" e trava os botões até terminar — feche a janela no
`finally`, não antes),
`Pagination`, `Toast`, `IdBadge` e `SimpleTableCrud` (tabelas de um campo só).

## Estados de uma listagem (ordem)

```tsx
{carregando ? <EsqueletoTabela colunas={6} />
 : erroCarga ? <ErroCarregamento oQue="as taxas" aoTentarDeNovo={carregar} />
 : itens.length === 0 ? <ListaVazia titulo="Nenhuma taxa cadastrada" acao={{ rotulo: "Cadastrar taxa", aoClicar: abrirNovo }} filtro={...} />
 : <table>...</table>}
```

## Tabelas

- **Ordenar pela coluna** (`hooks/useOrdenacao.ts` + `components/ui/ThOrdenavel.tsx`):
  ```tsx
  const ordem = useOrdenacao(filtrados);
  const { paginatedItems, ... } = usePagination(ordem.itens, undefined, { naUrl: true });
  <ThOrdenavel ordem={ordem} campo="valor" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
  ```
  1º clique: do menor para o maior; 2º: do maior para o menor; 3º: volta à ordem original. Compara
  números, datas e textos no jeito brasileiro (sem ligar para acento); vazios ficam no fim.
- **Filtros no endereço** (`hooks/useEstadoNaUrl.ts`): igual ao `useState`, mas guarda o valor na URL
  (`?busca=...&status=...&ordem=valor&dir=desc&pagina=2`). Ao abrir um registro e voltar, a lista está
  igual, e dá para mandar o link já filtrado. Use em busca, filtros e período de toda listagem.
- **Números e datas à direita**: colunas de valor, total, saldo, percentual e data usam `text-right` no
  título e `text-right tabular-nums` na célula.
- **Datas**: sempre `<DateInput>` (dd/mm/aaaa), nunca `<input type="date">` solto.

## Por módulo

- **Totais no topo** (`components/ui/CartoesTotais.tsx` + `utils/totaisFinanceiros.ts`): quadros de Total,
  Recebido/Pago, A receber/A pagar e Vencido nas consultas de Receitas e Despesas. Seguem os filtros e a
  busca; títulos cancelados não entram. A API manda por título `totalAberto` e `totalVencido`.
- **Nota fiscal** (`components/ui/StatusNotaFiscal.tsx`): um status só (Emitida, Pendente, Com erro,
  Cancelada), calculado de `transmitida` + `situacao`. Aceita `aoReenviar` para mostrar o botão
  "Reenviar" quando a tela souber reenviar (hoje o envio à prefeitura/SEFAZ ainda não existe).
- **Prazos** (`components/ui/SemaforoPrazo.tsx`): Vencido (vermelho), Vence hoje (laranja), próximos 7
  dias (amarelo) e No prazo (verde), sempre com texto. Já usado nas tarefas e no Kanban.
- **Kanban**: cada cartão tem "Mover para…" (lista de colunas), que funciona no celular e pelo teclado.
- **Padrão do Jurídico** (pronto para quando as telas forem criadas):
  - `components/juridico/NumeroProcesso.tsx`: número do processo com máscara do CNJ e botão de copiar;
    vai no topo da tela do processo e nas listas.
  - `components/juridico/LinhaDoTempo.tsx`: andamentos do mais novo para o mais antigo.
  - Prazos com `SemaforoPrazo`; audiências na agenda já existente, com data e responsável.

## Formulários

- **Rótulo ligado ao campo**: todo `<label>` tem `htmlFor` e o campo tem o mesmo `id`
  (`<arquivo>-<rótulo>`, ex.: `taxas-descricao`). Assim clicar no rótulo leva ao campo e o leitor de
  tela fala o nome do campo. O `utils/acessibilidade.ts` continua como rede de segurança, mas tela nova
  liga no próprio código.

- **Erro junto do campo** (`hooks/useErrosCampos.ts`):
  ```tsx
  const campos = useErrosCampos();
  if (!campos.validar({ nome: !form.nome.trim() && "Informe o nome." })) return;
  <input {...campos.props("nome")} className={campos.cls("nome", inputCls)} ... />
  <MensagemCampo campos={campos} nome="nome" />
  ```
  O campo fica com a borda em destaque, o cursor vai para o primeiro campo com erro, o leitor de tela lê a
  mensagem e ela some quando a pessoa corrige. Em formulário com essa validação, use `noValidate` no `<form>`.
- **Sem gravação dupla**: `Botao carregando={salvando}` ou, para botões soltos, `useAcaoUnica()`
  (`executar(async () => ...)` roda uma vez só e `ocupado` trava o botão).
- `emailValido()` em `utils/formatar.ts` confere e-mail.
- **CPF/CNPJ** (`utils/documento.ts`): `erroDocumento(valor, "cpf" | "cnpj")` confere o dígito e
  `documentoRepetidoNaLista(...)` avisa "Este CNPJ já está cadastrado para …". Confira ao sair do campo
  com `campos.avisar(...)` (mostra o aviso sem prender o cursor) e de novo ao gravar. Na API, Empresas e
  Escritórios recusam CNPJ repetido no mesmo cliente com 409 (`common/documento/cnpj-unico.ts`).

## Topo e navegação

- O topo mostra o **cliente logado** (`user.clienteNome`) e a **busca rápida** (`layout/BuscaRapida.tsx`, atalho Ctrl+K),
  que acha telas do menu do usuário e, para quem tem Cadastro de Pessoas, clientes pelo nome.
- O menu é buscado uma vez só (`MenuProvider` em `hooks/useMenu.ts`) e compartilhado.
- Endereço sem tela: se está no menu do usuário, aparece "Tela em desenvolvimento" com o nome dela;
  se não está, "Página não encontrada" (`pages/EmDesenvolvimentoPage.tsx`).
- Avisos: use `Toast` (`success`, `error`, `info`) ou erro junto do campo (`fieldErrorCls`). Nunca `alert()`.
