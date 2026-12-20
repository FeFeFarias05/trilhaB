# Plano — Spec 008

- `globals.css`: tokens novos (azul, verde, claros, borda) e estilo base de foco, links e botões.
- `cockpit.module.css`: trocar cores fixas por tokens; classes `cartao`, `cartaoCabecalho`, `faixaIndicadores`, `indicador`, `selo` com variantes de gravidade e status.
- `lib/indicadores.ts`: função pura `indicadores(excecoes, sugestoes)` que devolve os quatro números (soma em centavos com inteiros, sem ponto flutuante), com teste unitário.
- `app/componentes/faixa-indicadores.tsx`: componente de servidor com os quatro cartões; recebe `null` em lista que falhou e mostra "—".
- `app/page.tsx`: busca exceções e sugestões em paralelo para a faixa, junto com a aba ativa (sem buscar duas vezes a mesma lista).
- Cabeçalho, abas, listas, página do alerta e assistente: trocar classes pelas novas; nenhum texto muda.
- Verificação: testes da web, `next build`, lint, contraste dos pares de cor e conferência no navegador.
