# Como pedir desenvolvimento

## Pelo GitHub (quadro de demandas)

1. Abra **Issues → New issue** e escolha: ✨ Nova funcionalidade, 🐞 Erro ou 🔧 Melhoria.
2. Preencha principalmente os **critérios de aceite**: eles viram os testes automáticos.
3. Acompanhe pela lista de Issues (filtre pelas etiquetas) ou, se quiser um quadro visual,
   crie em **Projects → New project → Board** com as colunas
   Triagem → A fazer → Em desenvolvimento → Em homologação → Concluído e ligue-o ao repositório.
4. Para o Claude implementar, adicione a etiqueta **`claude`** ou comente **`@claude implemente esta demanda`**.
   Ele cria um branch, programa, escreve os testes e abre um Pull Request ligado à issue.
5. No Pull Request, o **CI** roda todos os testes e o **Agente de testes** comenta o resultado.
6. Teste você mesmo na homologação (`HOMOLOGACAO.md`): `git pull` no branch do PR + `docker compose up -d --build`.
7. Se estiver bom, aprove e faça o merge. Se não, comente `@claude ...` com o que ajustar.

## Pelo chat do projeto no Claude

Você também pode continuar pedindo pelo chat do projeto. O trabalho vira um Pull Request
neste repositório e passa pelo mesmo CI e Agente de testes.

## Etiquetas

| Etiqueta | Uso |
|---|---|
| `demanda`, `bug`, `melhoria` | Tipo do pedido (o formulário já coloca) |
| `triagem` | Ainda não analisado |
| `administrativo`, `financeiro`, `juridico`, `comum` | Módulo |
| `prioridade:alta` / `media` / `baixa` | Prioridade |
| `claude` | Mandar o Claude implementar |
| `seguranca` | Envolve isolamento de dados ou acesso |
