import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('resposta_solicitante', (table) => {
    table.bigIncrements('id');
    table.bigInteger('solicitacao_id').notNullable().references('id').inTable('solicitacao');
    table.bigInteger('autor_id').notNullable().references('id').inTable('usuario');
    table.text('texto');
    table.timestamp('enviado_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['solicitacao_id', 'id']);
  });
  await knex.schema.alterTable('anexo', (table) => {
    table.bigInteger('solicitacao_id').nullable().alter();
    table.bigInteger('resposta_solicitante_id').references('id').inTable('resposta_solicitante');
    table.index(['resposta_solicitante_id']);
    table.check('(solicitacao_id IS NOT NULL) <> (resposta_solicitante_id IS NOT NULL)', [],
      'anexo_vinculo_exclusivo');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('anexo', (table) => {
    table.dropChecks('anexo_vinculo_exclusivo');
  });
  // A versão anterior só consegue expor anexos diretamente na solicitação.
  await knex.raw(`update anexo as a set solicitacao_id = r.solicitacao_id
    from resposta_solicitante as r where a.resposta_solicitante_id = r.id`);
  await knex.schema.alterTable('anexo', (table) => {
    table.bigInteger('solicitacao_id').notNullable().alter();
    table.dropColumn('resposta_solicitante_id');
  });
  await knex.schema.dropTable('resposta_solicitante');
}
