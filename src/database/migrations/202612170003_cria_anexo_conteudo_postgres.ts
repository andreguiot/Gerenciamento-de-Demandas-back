import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('anexo_conteudo', (table) => {
    table.text('chave').primary();
    table.string('tipo_midia', 127).notNullable();
    table.binary('conteudo').notNullable();
    table.timestamp('criado_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('anexo_conteudo');
}
