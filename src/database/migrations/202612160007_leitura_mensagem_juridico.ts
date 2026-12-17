import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('leitura_mensagem_juridico', (table) => {
    table.bigInteger('resposta_id').notNullable().references('id').inTable('resposta_solicitante');
    table.bigInteger('usuario_id').notNullable().references('id').inTable('usuario');
    table.primary(['resposta_id', 'usuario_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('leitura_mensagem_juridico');
}
