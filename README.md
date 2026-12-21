# Trilha B: cockpit de auditoria contratual

Cockpit em Next.js com BFF em NestJS, que consome a API do repositório [`trilhaA`](https://github.com/FeFeFarias05/trilhaA) por HTTP.

```
web -> bff -> trilhaA API -> db
```

## Passo a passo (do zero até o cockpit)

Para quem vai avaliar: este é o caminho completo. A trilhaB **depende da trilhaA** ([repositório](https://github.com/FeFeFarias05/trilhaA)) porque cálculo, saldo e vigência dos contratos ficam só na API dela, que é determinística; o BFF e o cockpit apenas exibem esses resultados. Por isso o compose desta pasta constrói a API da trilhaA a partir da pasta irmã `../trilhaA`, e os dois repositórios precisam estar lado a lado. A trilhaA também roda sozinha (ver o README dela).

**Antes de começar:** Git, Docker com Compose v2 (Docker Desktop serve) e `openssl`. As portas 3000 e 3002 precisam estar livres. Os dois repositórios são privados: é preciso ter acesso aos dois.

**1. Clonar os dois lado a lado**

```bash
mkdir desafio && cd desafio
git clone https://github.com/FeFeFarias05/trilhaA.git
git clone https://github.com/FeFeFarias05/trilhaB.git
cd trilhaB
```

**2. Criar o `.env`.** O arquivo `.env` não vem no repositório (guarda segredos). Crie o seu a partir do exemplo e preencha os três segredos sem exibi-los:

```bash
cp .env.example .env
sed -i.bak "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
sed -i.bak "s/^SEED_PASSWORD=.*/SEED_PASSWORD=$(openssl rand -hex 8)/" .env
sed -i.bak "s/^APP_DB_PASSWORD=.*/APP_DB_PASSWORD=$(openssl rand -hex 16)/" .env && rm .env.bak
```

A senha dos usuários de teste não é fixa: é o valor de `SEED_PASSWORD` que você gerou no seu `.env`. Para ver no terminal: `grep SEED_PASSWORD .env`. Ao rodar a trilhaB, vale **só o `.env` da trilhaB**: o `.env.example` da trilhaA serve apenas para rodá-la sozinha.

**3. Escolher o modo da IA (Gemini).** É a única decisão que muda o comportamento. Em `.env`:

| Modo | Como | O que acontece |
| --- | --- | --- |
| **Mock** (padrão) | `GEMINI_MODE=mock`, sem chave | Funciona sem internet e sem conta. A minuta é montada com os dados do contrato e chega aos poucos em 5 a 6 s. O assistente de perguntas devolve sempre o mesmo resumo do contrato (vigência, último evento aprovado e saldo), seja qual for a pergunta, e a tela avisa que é uma demonstração; para respostas de verdade, use o modo real. A extração dos documentos usa um leitor de padrões. Resultado repetível. |
| **Real** | `GEMINI_MODE=real` e `GEMINI_API_KEY=<sua chave>` | Chama o Gemini de verdade (`GEMINI_MODEL`, padrão `gemini-3.5-flash-lite`). A chave vem do Google AI Studio e fica só no `.env`, que nunca vai para o Git. O plano gratuito pode usar o conteúdo para treino: os contratos do seed são fictícios. Se o Gemini falhar, a tela mostra erro ou "[resposta interrompida]" (nunca um texto falso no lugar da IA); basta tentar de novo. Limite de 20 pedidos por minuto nas rotas de IA. |

Sem saber qual escolher, deixe `mock`: dá para ver tudo o que o cockpit faz.

**4. Subir tudo.** "Subir" é ligar os quatro serviços de uma vez (banco, API da trilhaA, BFF e web) com um comando:

```bash
docker compose up --build
```

Na primeira vez leva alguns minutos. Quando `docker compose ps` mostrar os quatro serviços `healthy`, abra http://localhost:3000.

**5. Entrar.** Use um destes e-mails com a senha do `SEED_PASSWORD`:

| E-mail | Vê |
| --- | --- |
| auditor.sul@trilha.test | só a regional Sul (4 exceções) |
| auditor.nordeste@trilha.test | só a Nordeste (7 exceções e 1 sugestão da IA) |
| auditor.sudeste@trilha.test | só a Sudeste (1 exceção) |
| gestor@trilha.test | todas as regionais, somente leitura (12 exceções) |

**6. Roteiro de 5 minutos**

1. Como `auditor.sul`: abra a exceção **E3 · Saldo do contrato estourado (C-009)**. O valor, a linha do tempo, a memória de cálculo e a cláusula literal aparecem na hora; a minuta de notificação chega aos poucos, sem bloquear o resto.
2. Clique em **Rejeitar**: o motivo é estruturado (lista) e o comentário tem de 10 a 500 caracteres. Em **Histórico** ficam as decisões.
3. Em **Perguntar sobre o contrato**, use uma das perguntas sugeridas.
4. Tente abrir `http://localhost:3000/exceptions/3`: exceção de outra regional responde "não encontrada", igual a uma que não existe.
5. Saia e entre como `auditor.nordeste`: em **Sugestões da IA** há um evento lido do contrato C-006 esperando aprovação; só vale no cálculo depois que o auditor aprova.
6. Entre como `gestor`: vê as 12 exceções e a pendência do C-013, mas não decide.

**7. Parar e limpar**

```bash
docker compose down        # para, mantém os dados
docker compose down -v     # para e apaga o banco (volta ao estado inicial)
```

**Problemas comuns**

- `unable to prepare context ... ../trilhaA`: a trilhaA não está ao lado; refaça o passo 1.
- O bff ou a a-api reinicia: algum segredo do `.env` ficou com o valor de exemplo ou curto demais. Veja `docker compose logs a-api bff`.
- Porta ocupada: pare o que usa a 3000 ou a 3002.
- Mudou a senha dos usuários: rode `docker compose down -v` e suba de novo.

## Mais documentação

Tudo o que não é necessário para rodar e testar está em [`docs-api.md`](docs-api.md): variáveis do `.env` e serviços, login e token, rotas do BFF (exceções, pendências, decisão humana, minuta, sugestões, linha do tempo e assistente), cockpit, desenvolvimento e riscos conhecidos. As decisões de projeto estão em [`DECISIONS.md`](DECISIONS.md) e o uso de IA em [`PROMPTS.md`](PROMPTS.md). A API da trilhaA tem o README dela: [repositório](https://github.com/FeFeFarias05/trilhaA).
