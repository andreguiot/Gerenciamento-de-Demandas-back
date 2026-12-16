import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('dependencia_outra_area', (table) => {
    table.bigIncrements('id');
    table.bigInteger('solicitacao_id').notNullable().references('id').inTable('solicitacao');
    table.string('area', 200).notNullable();
    table.text('pendencia').notNullable();
    table.text('resposta');
    table.timestamp('registrada_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('resolvida_em', { useTz: true });
    table.index(['solicitacao_id', 'id']);
    table.check('(resposta IS NULL) = (resolvida_em IS NULL)', [], 'dependencia_resolucao_coerente');
  });
  await knex.raw(`create unique index dependencia_outra_area_aberta_unica
    on dependencia_outra_area (solicitacao_id) where resolvida_em is null`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('dependencia_outra_area');
}
