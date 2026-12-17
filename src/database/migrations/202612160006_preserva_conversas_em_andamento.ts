import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`update solicitacao as s set conversa_aberta = true
    where s.status in ('EM_ANALISE', 'AGUARDANDO_SOLICITANTE', 'AGUARDANDO_OUTRA_AREA')
      and exists (select 1 from evento_solicitacao as e where e.solicitacao_id = s.id and e.mensagem is not null)`);
}

export async function down(): Promise<void> {
  // O estado de uma conversa já pode ter sido alterado pelo Jurídico.
}
