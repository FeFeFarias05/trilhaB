# Spec 012 — Polimento visual: login, página 404 e números da memória de cálculo

Status: aprovada.

## Por quê

Pedido da Fernanda (2026-12-21), depois de testar o cockpit no Chrome: deixar o login mais bonito; trocar a página de erro 404, que é escura e em inglês; e mostrar a memória de cálculo com o mesmo formato do resto da tela. Hoje a memória mostra `130000.00` e `2026-04-10`, enquanto o resto usa `R$ 130.000,00` e `10/04/2026`.

## O quê

1. **Login.** Mesma identidade do cockpit (nome "Auditoria Contratual" e "Cockpit do auditor", cores, raios e sombras dos tokens já existentes, ícone do marcador), cartão centralizado, título e frase de apoio, campos com rótulo, botão com estado de carregamento, mensagem de erro e aviso de sessão expirada como hoje. Uma linha de apoio: "Ambiente de demonstração: use um dos usuários de teste descritos no README." Sem credenciais na tela. Responsivo de 320 px a desktop, contraste AA, foco visível, rótulos e `autocomplete` mantidos. Nenhuma dependência nova.
2. **Página 404.** `not-found` em português, com o visual do cockpit (fundo claro, mesmo cartão), mensagem "Página não encontrada" e link "Voltar ao início". Não diferencia "não existe" de "não é da sua regional" (continua igual para o auditor).
3. **Memória de cálculo.** Valores formatados só na exibição, sem alterar o dado: entradas por chave (valores em reais como `R$ 130.000,00`; datas como `10/04/2026`; percentuais como `98%` sem casas inúteis; quantidades e ordens como número simples) e, nos passos e no resultado (texto vindo da trilhaA), números com duas casas decimais viram reais, exceto quando seguidos de `%`, e datas `AAAA-MM-DD` viram `DD/MM/AAAA`. Valor que não casar o padrão fica como veio. Não usar `parseFloat` nem `Number` para dinheiro.

## Casos de uso

| Caso | Resultado |
|---|---|
| Login com senha errada | mensagem de erro com `role="alert"`, sem detalhe técnico |
| Abrir `/exceptions/999` ou de outra regional | página 404 em português, igual nos dois casos |
| Memória do E3 (C-009) | "Saldo acumulado após a nota: R$ 130.000,00", "Data de emissão da nota: 10/04/2026", passos e resultado também em reais |
| Memória com percentual de SLA | `93%` e `98%`, sem `R$` |

## Fora de escopo

Mudar dados, rotas, regras ou textos do backend; modo escuro; novas telas.
