# Spec 010 — Cockpit profissional, responsivo e acessível

Status: spec e plano aprovados em 2026-12-20 ("Approve both").

## Por quê

A Fernanda achou o cockpit simples demais, pouco responsivo e pouco acessível, e trouxe duas referências de painel moderno (um painel de reuniões e um perfil de cliente). Conferência no navegador em 2026-12-20:

- Na tela inicial, a tabela de exceções tem 11 colunas: no desktop a última coluna (status) fica cortada e no celular (375 px) a tabela rola para o lado, com linhas altas e vazias.
- "R$ 510,21" quebra em duas linhas no cartão do celular.
- Só há 2 regras `@media` em todo o CSS; o workspace lado a lado não tem versão empilhada pensada.
- Falta link "Pular para o conteúdo", o título da página não muda por tela e não há teste automático de acessibilidade.

## O que as referências trazem e onde entra no cockpit

| Referência | No cockpit |
|---|---|
| Menu lateral com seções e contadores (perfil de cliente) ou menu em pílulas no topo (painel de reuniões) | Navegação entre Exceções, Pendências e Sugestões da IA, com o número de itens em cada |
| Saudação e resumo do dia ("Bom dia, … você tem 4 reuniões") | "Olá, auditor da Regional Nordeste · 7 alertas abertos, 1 de gravidade alta" |
| Cartões de indicador com ícone e selo | A faixa de 4 indicadores atual, com ícone e texto de apoio |
| Jornada em etapas com marcadores ("Treatment journey") | Linha do tempo do contrato na página do alerta: início, aditivos, suspensão, prorrogação, encerramento, com a versão vigente na competência destacada |
| Tabela limpa com selos de status e abas com contador | Lista de exceções enxuta (5 a 6 colunas) e, no celular, um cartão por exceção |
| Caixa "Pergunte ao …" com sugestões de pergunta | Assistente do contrato, com 2 ou 3 perguntas prontas clicáveis |
| Cantos bem arredondados, fundo neutro, sombras suaves, tipografia grande nos títulos | Novos tokens de raio, sombra e escala de fonte |

## O quê

- Visual novo em todas as telas (login, início, página do alerta), mantendo regras e rotas atuais; textos só mudam para ficar mais claros (seção Clareza). Nada de dado novo do backend.
- Responsivo de 320 px a desktop largo: menu vira barra compacta no celular; tabela vira cartões; workspace lado a lado vira empilhado.
- Acessível segundo a skill `acessibilidade` (WCAG 2.2 AA): link para pular ao conteúdo, título por tela, foco visível em todo fundo, cor nunca como único sinal, contraste medido, alvos de toque de 24 px ou mais.
- Teste automático com `jest-axe` nos componentes principais, sem violação séria.
- Sem foto de pessoa nem avatar com rosto: o cockpit não exibe dado pessoal; no lugar, iniciais do papel.

## Clareza (pedido da Fernanda: "não sei se está bem claro cada coisa")

- Código da exceção sempre com o nome por extenso ao lado: "E4 · SLA abaixo da meta", não só "E4". Nomes (da spec 001 da trilhaA):
  E1 Preço diferente da LPU vigente · E2 Serviço fora da vigência · E3 Saldo do contrato estourado · E4 SLA abaixo da meta · E5 Fatura sem boletim de medição · E6 Estorno inconsistente · E7 Quantidade faturada acima da medida · E8 Faturamento residual fora do prazo.
- Cada indicador e cada bloco da página do alerta com uma frase curta dizendo o que é e de onde vem ("Calculado pelo sistema, sem IA", "Texto literal do contrato", "Gerado por IA, revise antes de enviar").
- Colunas com nomes em linguagem simples; siglas (SLA, LPU, MIRO) explicadas na primeira vez, com `abbr` ou texto de apoio.
- Estados vazios explicam o que significa e o que fazer ("Nenhuma pendência: todas as faturas têm preço vigente").
- Selos de status e gravidade com texto, nunca só cor.

## Decisões da Fernanda

- 2026-12-20 — Navegação: "Menu lateral" (no celular vira menu que abre por botão).
- 2026-12-20 — Cores: "Azul atual, estilo novo" (azul da marca; fundo cinza claro, painéis brancos arredondados, sombras suaves).
- 2026-12-20 — Lista de exceções: "6 colunas, resto no alerta": Gravidade, Exceção (código + nome), Contrato, Diferença (com a maior/a menor), Status e Abrir; Regional só para o GESTOR; valores, memória de cálculo e botões de decisão ficam na página do alerta.

## Fora do escopo

- Modo escuro, busca global, notificações e foto de usuário (as referências têm, o PDF não pede).
- Página própria do contrato.

## Aceite

| Caso | Resultado |
|---|---|
| Largura 320 px em todas as telas | sem rolagem horizontal da página |
| Tabela de exceções no celular | um cartão por exceção com rótulo em cada valor |
| Navegar só com teclado | todo controle alcançável, foco visível, ordem lógica |
| `jest-axe` nos componentes principais | zero violações sérias |
| Contraste de todos os pares de cor novos | 4,5:1 para texto, 3:1 para bordas e ícones |
| Exceção em qualquer lista | código e nome por extenso |
| Cada bloco do alerta e cada indicador | frase dizendo o que é e de onde vem |
| Rotas e regras existentes | continuam iguais; testes ajustados só onde o texto ficou mais claro |

## Contraste medido (2026-12-20)

| Par | Razão |
|---|---|
| texto / fundo | 15,3 |
| texto suave / fundo | 6,8 |
| branco / azul | 10,0 |
| azul / azul claro | 8,6 |
| verde / branco | 5,4 |
| verde / verde claro | 4,7 |
| erro / fundo de erro | 8,5 |
| aviso / fundo de aviso | 9,0 |
| borda de campo e botão / branco | 4,7 (mínimo 3) |
| contorno de foco / fundo | 8,9 (mínimo 3) |

Largura de 320 px sem rolagem horizontal conferida no navegador em início, pendências, sugestões e página do alerta.

## Revisão de 2026-12-20: paleta de 3 cores

Decisão da Fernanda: "ta muito aislop […] nao use varias cores, use no maximo 3" e "pode ser essas cores, mas com fundo branco" (paleta da Thera).

| Cor | Valor | Uso |
|---|---|---|
| Marinho | `#0a1020` | texto, foco, bordas que carregam sentido, gravidade alta |
| Azul | `#5ab4e8` | preenchimento do botão principal, item ativo do menu, gravidade média, marcador "aplicado" |
| Verde | `#8fd14f` | só marcadores pequenos: competência na linha do tempo e ponto da marca |

- Fundo branco; cinzas são tons do marinho (texto suave `#4a5263`, borda `#e3e6ec`, superfície `#f5f7fa`).
- Azul e verde nunca são texto sobre branco (contraste 2,3:1 e 1,8:1). Sempre preenchimento com texto marinho por cima.
- Sem sombras, sem gradiente, sem ícones em bolhas coloridas; cartões com borda fina; rótulos de seção em fonte monoespaçada.
- Vermelho e amarelo saem: erro e aviso usam borda marinha e a palavra "Erro" ou "Atenção" no texto.

| Par | Contraste |
|---|---|
| marinho / branco | 19,0 |
| texto suave / branco | 7,9 |
| marinho / azul | 8,2 |
| marinho / verde | 10,3 |
| branco / marinho | 19,0 |
| borda forte / branco | 4,7 |
- Botões quadrados e mais destacados (decisão: "os botoes tbm podem estar mais destacados, em quadrado"): canto de 4 px, fonte monoespaçada em maiúsculas espaçadas, borda de 1,5 px; o principal é azul preenchido com texto marinho, os outros têm contorno marinho.
- Ajuste de 2026-12-21 (decisão: "botões quadrados, mas corner radius na gravidade […] só te mandei aquele site com as cores"): a Thera é referência só de cor. Selos de gravidade e de estado arredondados e sem contorno (Alta marinho, Média azul, Baixa cinza); botões quadrados na mesma fonte do resto, sem mono nem maiúsculas; menu lateral branco sem o escudo da marca; sem bordas pontilhadas.
- Barra lateral de 2026-12-21 (decisão: "as duas, a primeira foto vai ser ela minimizada"): aberta no estilo Atlas (fundo cinza claro, grupos "Menu" e "Conta", item ativo em pílula marinho com texto branco, "Sair" como item da lista); recolhida vira coluna de ícones em círculos, com o ativo preenchido de marinho. Botão "Recolher menu"/"Expandir menu" com `aria-expanded`; a escolha fica salva no navegador. Recolhida, cada item mantém o nome para leitor de tela e mostra o nome ao passar o mouse. No celular continua o botão "Menu".
- Página do alerta de 2026-12-21 (decisão: "tá tudo muito branco […] pode ser organizado melhor […] o botão pode ser tipo uma cor"): fundo da página cinza-claro `#eef0f3` com cartões brancos; botões preenchidos de marinho com texto branco (o principal continua azul com texto marinho). Alerta em duas colunas independentes (linha do tempo, memória e cláusula à esquerda; minuta e assistente à direita), uma coluna abaixo de 1100 px. O assistente vira cartão marinho em formato de conversa: pergunta em balão azul, resposta em balão branco com o rótulo "Resposta da IA", perguntas prontas como etiquetas e o campo com o botão "Perguntar" no mesmo bloco.
- Ajuste de 2026-12-21 (decisão: "deixa mais curvado os botões, não tão quadrado" e "o botão de voltar pode ser melhor"): botões com canto de 10 px; "Voltar para as exceções" vira botão claro com contorno e a seta num círculo marinho.
- Ajuste de 2026-12-21 (decisão: "usa um azul não tão escuro, tá parecendo preto"): preenchimentos (botões, item ativo, selo Alta, cartão do assistente, avatar) passam a azul `#1f4e8c` (branco sobre ele 8,1:1); o texto continua `#0a1020`.
