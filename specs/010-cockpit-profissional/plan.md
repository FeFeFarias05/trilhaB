# Plano — Spec 010

Ordem pensada para entregar valor cedo e manter os testes passando a cada passo.

1. **Base:** tokens novos em `globals.css` (fundo cinza claro, painel branco, raio 1rem, sombras, escala de fonte com `clamp`), link "Pular para o conteúdo", `<title>` por tela e `jest-axe` instalado.
2. **Estrutura:** componente `Estrutura` com menu lateral (Exceções, Pendências, Sugestões da IA, com contadores; papel e Sair no rodapé). No celular (< 900 px) vira barra superior com botão "Menu" que abre o painel (`aria-expanded`, Esc fecha, foco volta ao botão). As abas atuais viram links do menu com `aria-current`.
3. **Início:** saudação com resumo ("Olá · Regional Nordeste · 7 alertas abertos, 1 de gravidade alta"), indicadores com ícone e frase de apoio, lista de exceções com 6 colunas e nomes por extenso (`lib/nomes-excecao.ts`), que no celular vira um cartão por exceção. Mesma linha visual para Pendências e Sugestões.
4. **Página do alerta:** cabeçalho com código, nome e contrato; linha do tempo em etapas com marcadores e a vigente destacada; memória de cálculo com valor cobrado e devido; cláusula; minuta; ações de decisão; assistente com 2 ou 3 perguntas prontas. Cada bloco com a frase "de onde vem". Duas colunas no desktop, uma no celular.
5. **Login:** painel centralizado no mesmo estilo.
6. **Conferência:** testes existentes ajustados, `jest-axe` nos componentes principais, contraste calculado de cada par novo, navegador em 320, 768 e 1280 px, só teclado e zoom 200%, revisão com a skill `acessibilidade` e o code-reviewer.

Sem mudança no BFF nem na trilhaA. Sem biblioteca de componentes nova: CSS Modules e ícones SVG inline (sem pacote de ícones).
