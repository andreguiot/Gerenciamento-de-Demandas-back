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
| `compliance.teste@example.com` | Solicitante em Compliance | — |
| `comercial.teste@example.com` | Solicitante no Comercial | — |
| `operacoes.teste@example.com` | Solicitante em Operações | — |
| `empresa.teste@example.com` | Solicitante na Empresa de teste | — |

As quatro contas adicionais permitem testar o login por escopo. Elas entram pelo formulário comum e não têm tipos de demanda habilitados no seed.

Reaplicar o seed preserva registros existentes, incluindo senhas e vínculos revogados. As permissões da tabela são dados de exemplo para demonstrar tipos compartilhados e exclusivos por escopo.

## Catálogo de tipos de demanda

`GET /tipos-demanda` requer `Authorization: Bearer <accessToken>` e retorna os tipos ativos autorizados para o escopo do vínculo vigente de Solicitante. A resposta inclui `id`, `nome` e `checklist`. Cada pergunta tem `codigo`, `texto`, `obrigatoria` e `exigeConfirmacao`.

Uma sessão inválida recebe HTTP 401. Uma conta sem exatamente um vínculo ativo de Solicitante recebe HTTP 403. Cada tipo também retorna `formulario` com os campos obrigatórios e a indicação de prazo e anexo obrigatório. Um tipo sem configuração de abertura retorna `formulario: null`.

## Abertura e acompanhamento

Rode `pnpm db:migrate`. No Swagger, faça login e use **Authorize** antes de chamar as rotas.

| Rota | Operação |
| --- | --- |
| `POST /solicitacoes` | Abre uma demanda como `RECEBIDA` e retorna seu detalhe. |
| `GET /solicitacoes` | Lista os próprios pedidos do mais recente para o mais antigo. |
| `GET /solicitacoes/:id` | Mostra formulário, checklist, status e metadados dos anexos do próprio pedido. |
| `PATCH /solicitacoes/:id/cancelamento` | Cancela um pedido próprio em aberto e retorna seu detalhe. |
| `GET /solicitacoes/:id/anexos/:anexoId` | Baixa um anexo do próprio pedido. |

No `POST`, use `multipart/form-data` com `tipoDemandaId` do catálogo, `dadosFormulario` e `respostasChecklist` como objetos JSON serializados. Envie `dataLimite` no formato `AAAA-MM-DD` quando aplicável e use o campo `anexos` para até três arquivos PDF ou DOCX de até 5 MiB cada.

Para **Revisão de contrato com fornecedor**, envie a minuta, o prazo e estes campos:

```json
{
  "razao_social": "Fornecedor de teste",
  "cnpj": "12.345.678/0001-95",
  "objeto_contrato": "Prestação de serviços",
  "valor": "1250.50",
  "vigencia_inicio": "2027-01-01",
  "vigencia_fim": "2027-12-31"
}
```

Com o checklist do seed, envie `{"aprovacao_gestor":true,"contrato_anterior":false}`. A aprovação exige confirmação e a pergunta sobre contrato anterior aceita `false`.

Para **Contrato com cliente**, envie `nome_cliente`, `tipo_servico_contratado`, `condicoes_comerciais` e `assessor_responsavel`. O checklist do seed exige `{"condicoes_aprovadas":true}`. Anexo e prazo são opcionais.

O servidor usa o usuário e o escopo da sessão para registrar e consultar os pedidos. A consulta de um pedido ou anexo alheio retorna HTTP 404.

Para cancelar, envie o `PATCH` com o ID do pedido e sem corpo. A API retorna HTTP 200 com o status `CANCELADA_PELO_SOLICITANTE` e a data `canceladaEm`. O pedido continua em **Meus pedidos**, com formulário, checklist e anexos disponíveis. Repetir o cancelamento retorna a data original. Um pedido concluído retorna HTTP 409 e um pedido fora da autoria ou do escopo da sessão retorna HTTP 404.

### Anexos em desenvolvimento local

Use `ANEXOS_STORAGE=local` e o PostgreSQL do Docker Compose indicado no `.env.example`. A API cria a pasta privada `.uploads` no primeiro envio. Para usar outro diretório, configure `ANEXOS_LOCAL_DIR`; mantenha-o fora de pastas servidas publicamente. O fluxo completo pode ser testado sem credenciais do Supabase.

Mantenha um banco separado para cada ambiente. Trocar o modo de armazenamento muda onde a API procura as chaves, sem copiar os arquivos entre os ambientes.

### Anexos no Supabase Storage

1. No projeto Supabase, crie um bucket privado, por exemplo `alocc-anexos`. Use um bucket distinto para cada ambiente.
2. Configure `ANEXOS_STORAGE=supabase`. Preencha `SUPABASE_URL` com a URL do projeto, `SUPABASE_STORAGE_BUCKET` com o nome do bucket e `SUPABASE_SECRET_KEY` com uma chave secreta do servidor (ou a chave legada `service_role`). Mantenha essa chave no backend.
3. Pare a versão anterior da API antes de aplicar a migration. Caso existam anexos gravados no PostgreSQL, ela copia os arquivos para o bucket antes de remover a coluna de binários. Uma falha preserva os registros no banco e permite repetir a migration com o mesmo bucket. Ao reverter a migration, os arquivos voltam ao PostgreSQL e as cópias no bucket são preservadas.

O PostgreSQL guarda a chave em `caminho_armazenamento` e os metadados. A API envia e baixa os arquivos usando o bucket privado e valida a propriedade do pedido antes de acessar o Storage. Se a abertura falhar depois de um upload, a API tenta remover objetos que não ficaram referenciados. Se a limpeza falhar, as chaves ficam no log para conferência com o banco.

## Fila jurídica

Rode `pnpm db:migrate`, faça login com uma conta de Atendente jurídico e autorize a sessão em `/docs`. Use `GET /juridico/fila` para ver todas as demandas em aberto ou envie `escopoId` para filtrar a origem. As posições pertencem à fila geral de cada nível, inclusive quando há filtro. A fila ordena de P1 a P4 e, dentro de cada nível, pela posição. Demandas aguardando priorização aparecem depois, por ordem de recebimento, com `prioridade: null`.

Use `POST /juridico/fila/:id/priorizacoes` para definir ou revisar a decisão considerando o prazo, o esforço e o backlog. Exemplo de corpo da requisição.

```json
{
  "prioridade": "P1",
  "ordemNoNivel": 1,
  "esforcoEstimadoHoras": 2.5,
  "justificativa": "Prazo nesta semana e espaço na fila para concluir a revisão."
}
```

A posição vai de 1 até o fim do nível, considerando as outras demandas ativas. A API registra a decisão e ajusta as posições afetadas na mesma transação. Ela preserva o histórico de justificativas e estimativas. Encerramentos retiram o item da fila ativa e preservam seu histórico. Os níveis afetados são recompactados na próxima reordenação. A situação do prazo considera o horário de São Paulo e uma semana de segunda a domingo.

## Andamento jurídico

Rode `pnpm db:migrate` e autorize uma conta de Atendente jurídico em `/docs`. Use o ID de um pedido da fila.

| Rota | Operação |
| --- | --- |
| `GET /juridico/solicitacoes/:id` | Mostra a origem, o formulário, o checklist, os anexos e o histórico de dependências. |
| `GET /juridico/solicitacoes/:id/anexos/:anexoId` | Baixa um anexo vinculado ao pedido. |
| `PATCH /juridico/solicitacoes/:id/analise` | Inicia a análise de um pedido recebido, sem corpo. |
| `POST /juridico/solicitacoes/:id/dependencias` | Recebe `area` e `pendencia` como texto e passa o pedido de `EM_ANALISE` para `AGUARDANDO_OUTRA_AREA`. |
| `PATCH /juridico/solicitacoes/:id/dependencias/:dependenciaId/resolucao` | Recebe `resposta` como texto, guarda o retorno da área e retoma a análise. |

O identificador da dependência aparece na lista `dependencias` do detalhe jurídico. O texto da pendência atual aparece em **Meus pedidos** durante a espera. Ao retomar a análise, a API limpa a pendência atual e conserva a área, a pendência original e a resposta no histórico jurídico.

## Complemento do solicitante

Rode `pnpm db:migrate`. Em **Andamento jurídico** no Swagger, o atendente chama `PATCH /juridico/solicitacoes/:id/pedido-complemento` com o campo JSON `pendencia` em um pedido em análise. Ele aparece em **Meus pedidos** como `AGUARDANDO_SOLICITANTE`.

O autor envia `POST /solicitacoes/:id/complementos` como `multipart/form-data` com `texto` de até 4.000 caracteres, `anexos` ou ambos. São aceitos até três PDFs ou DOCXs de até 5 MiB cada. A resposta retorna HTTP 201, registra o complemento no histórico e devolve o pedido a `EM_ANALISE`.

Os detalhes do solicitante e do Jurídico mostram as respostas no campo `complementos`, com os anexos de cada envio. Para baixar, use a rota de anexos do mesmo pedido. Ao reverter a migration, os arquivos dos complementos voltam a aparecer como anexos do pedido e os registros de resposta são removidos.

## Conclusão jurídica

Rode `pnpm db:migrate`. No Swagger, autorize uma conta de Atendente jurídico e use `PATCH /juridico/solicitacoes/:id/conclusao` em um pedido `EM_ANALISE`. Envie o campo JSON `respostaFinal` com até 4.000 caracteres.

```json
{
  "respostaFinal": "Contrato revisado. A minuta está aprovada para assinatura."
}
```

A API retorna HTTP 200 com o status `CONCLUIDA` e o objeto `atendimento`, que inclui a resposta final, o atendente e a data de conclusão. A demanda sai da fila ativa e permanece em **Meus pedidos**. Para conferir como solicitante, autorize a conta que abriu o pedido e consulte `GET /solicitacoes/:id`. Pedidos fora de análise, inclusive os já concluídos, retornam HTTP 409 na rota de conclusão.

## Comandos

| Comando | Finalidade |
| --- | --- |
| `pnpm build` | Compilar a API. |
| `pnpm start` | Executar a API compilada. |
| `pnpm lint` | Verificar o código. |
| `pnpm test` | Executar os testes automatizados da API. |
| `pnpm db:migrate` | Aplicar migrations do Knex. |
| `pnpm db:rollback` | Reverter o último lote de migrations. |
| `pnpm db:seed` | Executar os seeds do Knex. |
