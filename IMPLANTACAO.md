# Implantação da demonstração do Alocc

## Vercel e Render

1. Importe o repositório frontend na Vercel com o preset **Vite**, Node.js **24.x**, instalação `npm ci`, build `npm run build` e saída `dist`. O `vercel.json` faz as rotas diretas do React Router funcionarem. Reserve a URL de produção da Vercel para configurar o CORS.
2. Crie um Render Postgres exclusivo para a demonstração e um Render Web Service Node na mesma região e workspace. Para o serviço, use a raiz do repositório backend, build `pnpm install --frozen-lockfile --prod=false && pnpm run build`, start `npm start` e health check `/health`.
3. No Render, configure `NODE_VERSION=24`, `NODE_ENV=production`, `DATABASE_URL` com a URL **interna** do banco, `JWT_SECRET` com um valor aleatório de pelo menos 32 bytes, `FRONTEND_ORIGIN` com a origem HTTPS da Vercel sem barra final e `ANEXOS_STORAGE=postgres`. O Render fornece `PORT`.
4. Na Vercel, configure `VITE_API_URL` com a origem HTTPS pública do Render sem barra final e gere um novo build. Use a URL de produção da Vercel para testar, pois o backend aceita a origem exata. Entregue a senha exclusiva das contas fictícias junto com as instruções de acesso. `VITE_DEMO_PASSWORD` fica pública se for incluída no build.

## Preparar o banco pelo terminal

O serviço gratuito não oferece comando de pré-deploy nem shell. Aplique as migrations da versão que será publicada pelo terminal local, antes do deploy, e repita esse passo quando houver novas migrations. Os comandos usam TypeScript e dependências de desenvolvimento.

1. Na pasta do backend, rode `pnpm install --frozen-lockfile --prod=false`.
2. Libere temporariamente o IP do seu terminal no acesso externo do Render Postgres. Em uma sessão dedicada, configure `DATABASE_URL` com a URL **externa** do banco de demonstração, com TLS (`sslmode=require`), e confirme o destino antes de rodar `pnpm db:migrate`.
3. Configure `DEMO_SEED_PASSWORD` nessa sessão e rode `pnpm db:seed`. O seed preserva as senhas já cadastradas.
4. Para os avisos de prazo, configure `DEMO_PRAZOS_DESTINO` com o `hostname/nome-do-banco` exato da URL externa, sem porta, credenciais ou parâmetros, e rode `pnpm db:seed:prazos`. O comando prepara apenas exemplos fictícios do Financeiro. Rode de segunda a sábado. No domingo, o comando encerra sem alteração, pois não há dia futuro na mesma semana.
5. Encerre a sessão e remova o acesso externo liberado após concluir a preparação. O serviço segue conectado pela URL interna.

## Conferir a publicação

- Confirme `GET /health` no Render. Entre pela Vercel, abra uma rota interna pelo endereço direto e recarregue a página.
- Entre como dois solicitantes de escopos distintos. Compare os catálogos e seus prazos, abra um chamado com checklist e anexo fictício e confira que apenas o autor tem acesso ao pedido e ao arquivo.
- Entre como Atendente jurídico. Confira os três indicadores de prazo, antecipe um chamado com justificativa e restaure a posição. Atualize o status e verifique a nova informação como solicitante.
- Mantenha as duas sessões abertas. Envie uma mensagem de cada lado e confirme que mensagem e notificações chegam sem recarregar a página.
- Confira a disponibilidade da API pouco antes da apresentação. O serviço gratuito adormece após 15 minutos sem tráfego e pode levar cerca de um minuto para responder novamente. O Postgres gratuito oferece 1 GB e expira 30 dias após a criação.

[Vite na Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Deploys no Render](https://render.com/docs/deploys) · [Conexões do Postgres](https://render.com/docs/postgresql-creating-connecting) · [Limites do Render gratuito](https://render.com/docs/free)
