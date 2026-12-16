import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('atendimento_juridico', (table) => {
    table.bigInteger('solicitacao_id').primary().references('id').inTable('solicitacao');
    table.bigInteger('atendente_id').notNullable().references('id').inTable('usuario');
    table.text('resposta_final').notNullable();
    table.timestamp('concluido_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.check("btrim(resposta_final) <> ''", [], 'atendimento_resposta_final_obrigatoria');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('atendimento_juridico');
}
