# Gerenciamento de demandas jurídicas

API NestJS do protótipo Alocc, com PostgreSQL e Knex. O frontend React será executado separadamente.

## Desenvolvimento local

1. Com Node.js 22 ou superior e pnpm, copie `.env.example` para `.env`.
2. Gere um segredo com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` e preencha `JWT_SECRET` no `.env`.
3. Execute `docker compose up -d postgres` ou configure `DATABASE_URL` para sua instância PostgreSQL.
4. Execute `pnpm install` e `pnpm db:migrate` para criar as tabelas.
5. Para usar o ambiente de demonstração, configure `DEMO_SEED_PASSWORD` no `.env` com 12 a 256 caracteres e execute `pnpm db:seed` no banco local.
6. Inicie a API com `pnpm dev`. Acesse `http://localhost:3000/health` para verificar a conexão com o banco.

O CORS usa `FRONTEND_ORIGIN`, com padrão local `http://localhost:5173`.

## Swagger

Com a API em execução, acesse `http://localhost:3000/docs`. Execute o login, copie o `accessToken` e cole-o em **Authorize** para consultar o catálogo pela interface. A especificação OpenAPI está em `/docs-json`. A documentação está disponível quando `NODE_ENV` é diferente de `production`.

## Login

`POST /auth/login` recebe JSON com `email` e `senha`. O sucesso retorna HTTP 200 com `accessToken`, `tokenType` igual a `Bearer`, `expiresIn` em segundos e `usuario` com `id`, `nome`, `email` e `atribuicoes`. Cada atribuição informa `papel`, `escopoId`, `escopoNome` e `escopoTipo`. Os identificadores são strings.

O token expira em uma hora. Dados inválidos recebem HTTP 400 e credenciais recusadas recebem HTTP 401.

### Contas de demonstração

Use a senha definida em `DEMO_SEED_PASSWORD` para fazer o primeiro login nessas contas.

| E-mail | Vínculos | Tipos no catálogo |
| --- | --- | --- |
| `rh@gmail.com` | Solicitante no RH | Revisão de contrato com fornecedor |
| `financeiro@gmail.com` | Solicitante no Financeiro | Revisão de contrato com fornecedor e Contrato com cliente |
| `juridico@gmail.com` | Atendente no Jurídico | — |
| `juridico.duplo@example.com` | Solicitante e Atendente no Jurídico | Revisão de contrato com fornecedor |

Reaplicar o seed preserva registros existentes, incluindo senhas e vínculos revogados. As permissões da tabela são dados de exemplo para demonstrar tipos compartilhados e exclusivos por escopo.

## Catálogo de tipos de demanda

`GET /tipos-demanda` requer `Authorization: Bearer <accessToken>` e retorna os tipos ativos autorizados para o escopo do vínculo vigente de Solicitante. A resposta inclui `id`, `nome` e `checklist`. Cada pergunta tem `codigo`, `texto`, `obrigatoria` e `exigeConfirmacao`.

Uma sessão inválida recebe HTTP 401. Uma conta sem exatamente um vínculo ativo de Solicitante recebe HTTP 403. A API obtém o escopo dos vínculos da conta e utiliza as tabelas `tipo_demanda` e `tipo_demanda_escopo`.

## Comandos

| Comando | Finalidade |
| --- | --- |
| `pnpm build` | Compilar a API. |
| `pnpm start` | Executar a API compilada. |
| `pnpm lint` | Verificar o código. |
| `pnpm test` | Executar os testes de saúde, autenticação e catálogo. |
| `pnpm db:migrate` | Aplicar migrations do Knex. |
| `pnpm db:rollback` | Reverter o último lote de migrations. |
| `pnpm db:seed` | Executar os seeds do Knex. |
