# Spec 009 — API da linha do tempo do contrato

Status: aprovada em 2026-12-20 ("Approve both").

## Por quê

O PDF pede no BFF "APIs para ... linha do tempo jurídica consolidada do contrato". Hoje a linha do tempo só existe dentro do workspace de um alerta e mostra apenas o item daquele alerta.

## O quê

- `GET /contracts/:id/timeline`, em que `:id` é o código do contrato. Papéis AUDITOR (só a própria regional) e GESTOR. Usa a rota de contexto da trilhaA (spec 011 da A), sem rota nova lá, e confere a regional devolvida (502 se for outra).
- Resposta, em ordem cronológica:
  - `contrato`: código, categoria, regional, início, fim original e fim efetivo;
  - `eventos`: só os aprovados (tipo, início, fim, valor, origem e trecho literal), porque a linha consolidada é o que vale;
  - `precos`: por item de serviço, cada versão com valor, início, fim e aditivo de origem;
  - `truncado`: repassado da trilhaA.
- Sem cláusulas nem exceções (já têm rotas próprias), sem texto de IA.
- Código do contrato validado como no `/ask`; fora do padrão, 400 sem chamar a trilhaA.

## Fora do escopo

- Tela nova: a linha do tempo visual continua na página do alerta.

## Aceite (cada linha vira teste)

| Caso | Resultado |
|---|---|
| AUDITOR da regional | 200 com contrato, eventos e preços em ordem |
| AUDITOR de outra regional | 404 repassado da trilhaA |
| trilhaA devolve outra regional | 502 sem dados |
| GESTOR | 200 |
| Código inválido ou sem token | 400 ou 401, sem chamar a trilhaA |
| Resposta não traz cláusulas, exceções nem saldo | conferido no teste |
