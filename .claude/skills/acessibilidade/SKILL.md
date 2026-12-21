---
name: acessibilidade
description: Use ao criar, alterar ou revisar qualquer tela, componente, formulário, tabela, cor ou estilo do cockpit (apps/web). Checklist WCAG 2.2 nível AA e responsividade aplicado ao cockpit de auditoria contratual.
---

# Acessibilidade e responsividade do cockpit

Meta: WCAG 2.2 nível AA em toda tela, de 320 px de largura até desktop, com teclado, leitor de tela e zoom de 200%.

## Checklist

### Estrutura e semântica
1. **Um `h1` por página** e títulos em ordem (`h2` dentro de `h1`, sem pular nível).
2. **Marcos:** `header`, `nav`, `main` (um só) e `footer`; link "Pular para o conteúdo" como primeiro item focável.
3. **Elemento nativo antes de ARIA:** `button` para ação, `a` para navegação, `table` com `caption`, `th` e `scope` para dados tabulares, `ul`/`ol` para listas. ARIA só quando não existe elemento nativo.
4. **Abas:** `role="tablist"`/`tab`/`tabpanel` com `aria-selected` e setas do teclado, ou links comuns com `aria-current="page"`.
5. **Idioma:** `lang="pt-BR"` no `html`; título da página (`<title>`) muda por tela.

### Teclado e foco
6. Tudo que se clica se alcança com Tab, na ordem visual, e ativa com Enter/Espaço.
7. **Foco visível** em todo elemento, com contraste de 3:1 contra o fundo (inclusive sobre o cabeçalho escuro). Nunca `outline: none` sem substituto.
8. **Diálogos e menus:** foco entra ao abrir, fica preso dentro, Esc fecha e o foco volta para quem abriu.
9. Depois de uma ação (aprovar, rejeitar, enviar), o foco vai para a mensagem de resultado ou para o próximo item, nunca se perde no topo.
10. Área de toque de pelo menos 24×24 px (ideal 44×44 px no celular).

### Cor e conteúdo
11. **Contraste:** texto normal 4,5:1, texto grande (18,66 px negrito ou 24 px) 3:1, bordas de campos e ícones que carregam sentido 3:1. Medir, não estimar.
12. **Cor nunca é o único sinal:** gravidade, status e "a maior/a menor" levam texto ou ícone além da cor.
13. **Valores em dinheiro e datas** no formato brasileiro e lidos inteiros pelo leitor de tela (sem quebrar "R$" do número).
14. Texto de IA marcado como gerado por IA, também para leitor de tela.

### Formulários e mensagens
15. Todo campo tem `label` visível ligado ao campo; dica e limite de caracteres com `aria-describedby`.
16. Erro de campo: texto perto do campo, `aria-invalid="true"` e `aria-describedby` apontando para o erro; resumo em `role="alert"` quando o envio falha.
17. Conteúdo que muda sozinho (streaming da minuta e do assistente, contadores, "salvo") em região `aria-live="polite"`; erro bloqueante em `role="alert"`.
18. Botões de ação desabilitados explicam por quê (texto visível ou `aria-describedby`).

### Responsividade
19. Sem rolagem horizontal da página em 320 px (WCAG 1.4.10): layout em coluna única no celular; workspace lado a lado vira empilhado.
20. **Tabelas largas:** no celular viram cartões (`th` vira rótulo de cada valor) ou ficam dentro de um contêiner com rolagem própria, foco e `aria-label`.
21. Unidades relativas (`rem`, `%`, `minmax`) e `clamp()` para fonte; zoom de 200% e espaçamento de texto aumentado não cortam nem sobrepõem conteúdo (WCAG 1.4.4 e 1.4.12).
22. `prefers-reduced-motion`: sem animação que não seja essencial.

## Como verificar

- **Automático:** `jest-axe` (ou `@axe-core/react`) nos testes de componente; zero violações sérias.
- **Manual em cada tela:** navegar só com teclado; zoom 200%; largura 320 px e 768 px; leitor de tela (VoiceOver: Cmd+F5) lendo título, abas, tabela e mensagens.
- **Contraste:** calcular a razão de cada par de cores novo e registrar na spec.

## Como usar

Liste cada item aplicável ao diff, diga se passa ou falha e aponte arquivo e linha das falhas, com a correção.
