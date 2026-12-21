---
name: owasp
description: Use ao criar ou revisar endpoints, autenticação, autorização, validação de entrada, consultas ao banco ou integrações externas. Checklist OWASP API Security Top 10 aplicado ao domínio de auditoria contratual multi-regional.
---

# OWASP API Security

Aplique este checklist a todo código que receba entrada ou exponha dados.

## Checklist

1. **Autorização por objeto (BOLA):** todo acesso a `/contracts/:id` valida que o contrato pertence à regional do usuário. Nunca confiar só no id da URL.
2. **Autorização por função:** guards de papel em cada rota; decisão humana só para quem tem papel de auditor.
3. **Autenticação:** JWT assinado, expiração curta, segredo em variável de ambiente.
4. **Mass assignment:** DTOs com whitelist (`ValidationPipe` com `whitelist` e `forbidNonWhitelisted`); nunca aceitar campos de saldo ou status do cliente.
5. **Injeção:** consultas parametrizadas; nenhuma concatenação de SQL com entrada.
6. **Validação de entrada:** tipos, tamanhos, formatos de data e limites de paginação em todo DTO.
7. **Consumo de recursos:** paginação obrigatória, limite de tamanho de corpo, rate limit em `/ask` e nas rotas de IA.
8. **Exposição excessiva de dados:** respostas com DTO explícito, sem entidades cruas do banco.
9. **Configuração:** CORS restrito, headers de segurança, sem stack trace em produção.
10. **Consumo de APIs terceiras:** timeout, retry com limite e tratamento de falha no Gemini; tratar resposta da IA como entrada não confiável e validar contra schema.
11. **Prompt injection:** texto de documentos nunca é tratado como instrução; a saída da IA nunca executa ação sem aprovação humana.

## Como usar

Liste cada item aplicável ao diff, diga se passa ou falha e aponte arquivo e linha das falhas.

## Extras da Trilha B (Next.js + BFF)

12. **XSS:** nunca `dangerouslySetInnerHTML` com texto de cláusula ou saída da IA; renderizar como texto.
13. **Token:** JWT em cookie `httpOnly`, `secure` e `sameSite`; nunca em `localStorage`.
14. **BFF:** o navegador só fala com o BFF; a URL e credenciais da API da trilhaA nunca chegam ao cliente.
15. **Regional:** o BFF deriva a regional do token, nunca de parâmetro enviado pelo cliente.
16. **Streaming:** limitar duração e tamanho da resposta da IA e tratar desconexão do cliente.
