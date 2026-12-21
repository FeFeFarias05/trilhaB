# Spec 008 — Visual do cockpit

Status: aprovada em 2026-12-20 ("Approve the spec").

## Por quê

O cockpit funciona, mas o visual é o padrão de quando foi montado. A entrega precisa parecer um produto de auditoria sóbrio, sem cara de IA genérica.

## Decisões da Fernanda (2026-12-20)

- Cores da Thera: azul, verde e branco.
- Estrutura em cartões, como no Dialtone: cabeçalho do cartão, corpo, borda fina e pouca sombra.
- Fundo claro; azul e verde só em destaques.
- "Yes, add the row": faixa de indicadores no topo da tela inicial.

## Tokens (em `globals.css`, únicos lugares com cor)

| Token | Uso | Valor proposto |
|---|---|---|
| `--azul` | cabeçalho, links, botão principal, aba ativa | `#0B3D91` |
| `--azul-claro` | fundo de destaque, foco | `#E8EEF9` |
| `--verde` | sucesso, "aprovada", indicador positivo | `#127A4B` |
| `--verde-claro` | fundo de selo verde | `#E3F4EC` |
| `--fundo` | fundo da página | `#F5F7FA` |
| `--superficie` | cartões | `#FFFFFF` |
| `--texto` / `--texto-suave` | texto | `#1B1F24` / `#4A5460` |
| `--borda` | bordas | `#D5DBE3` |
| erro e aviso | mantidos | atuais |

Todo par texto/fundo com contraste AA (4,5:1). A gravidade ALTA usa o vermelho de erro, MEDIA o aviso e BAIXA o cinza; a cor nunca é a única informação (o texto do selo diz a gravidade).

## O que muda

- **Cabeçalho:** faixa azul com o nome "Cockpit de Auditoria", usuário, papel, regional e Sair em branco.
- **Faixa de indicadores** (tela inicial, acima das abas), 4 cartões com número grande e rótulo:
  1. Alertas abertos (exceções com status ABERTA e não obsoletas).
  2. Gravidade alta (das abertas).
  3. Cobrado a maior (soma das diferenças A_MAIOR das abertas, em reais).
  4. Sugestões da IA esperando decisão.
  Os números saem das listas que o BFF já devolve; sem rota nem cálculo novo de negócio. Para o GESTOR, somam todas as regionais. Lista vazia mostra 0, nunca some.
- **Abas:** sublinhado azul na ativa, `aria-current`.
- **Listas e tabelas:** dentro de cartões, cabeçalho de tabela com fundo `--fundo`, selos de gravidade e status.
- **Página do alerta:** as três colunas (memória, cláusula, minuta) e o assistente viram cartões com título no cabeçalho do cartão.
- **Botões:** principal azul cheio; secundário com borda azul; foco visível com anel `--azul-claro` + contorno azul.
- **Tipografia:** pilha do sistema, tamanhos 14/16/20/28 px, números da faixa com `font-variant-numeric: tabular-nums`.
- Sem gradientes, emojis, ilustrações ou sombras fortes.

## Fora do escopo

- Gráficos, modo escuro, logotipo.
- Mudança de comportamento: só visual, exceto a faixa de indicadores.

## Aceite

| Caso | Resultado |
|---|---|
| Faixa com exceções abertas, fechadas e obsoletas | conta só as abertas não obsoletas |
| Soma "Cobrado a maior" | soma exata em centavos das diferenças A_MAIOR, formatada em reais; valor fora do formato de centavos mostra "—" |
| Lista vazia | quatro cartões com 0 |
| Falha ao buscar uma lista | o cartão mostra "—" e o resto da página funciona |
| Contraste | todos os pares de cor passam AA |
| Teclado | foco visível em abas, botões e campos |
| Testes atuais | continuam passando (só mudam seletores de estilo, não textos) |
