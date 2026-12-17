import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('solicitacao', (table) => {
    table.boolean('conversa_aberta').notNullable().defaultTo(false);
  });
  await knex('solicitacao').where('status', 'AGUARDANDO_SOLICITANTE').update({ conversa_aberta: true });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('solicitacao', (table) => table.dropColumn('conversa_aberta'));
}
