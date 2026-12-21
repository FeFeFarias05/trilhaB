# Plano 012

Status: aprovado.

- `apps/web/app/login/*`: novo layout e CSS com os tokens de `globals.css`.
- `apps/web/app/not-found.tsx` e CSS: página 404 em português.
- `apps/web/lib/format.ts`, `memo-labels.ts` e `calculation-memo.tsx`: formatação por chave nas entradas e por padrão nos passos e no resultado.
- Testes (Jest + Testing Library) para cada caso da tabela; sem dependência nova.
- Verificação no Docker, e depois no Chrome. Revisão de código e de segurança e privacidade.
- Limite conhecido: a guarda "SLA"/"meta" é literal; qualquer outro número com duas casas decimais no texto dos passos aparece como reais.
