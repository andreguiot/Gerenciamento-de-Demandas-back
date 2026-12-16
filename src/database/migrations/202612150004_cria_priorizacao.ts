import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('priorizacao', (table) => {
    table.bigIncrements('id');
    table.bigInteger('solicitacao_id').notNullable().references('id').inTable('solicitacao');
    table.enu('prioridade', ['P1', 'P2', 'P3', 'P4'], {
      useNative: true, enumName: 'nivel_prioridade',
    }).notNullable();
    table.integer('ordem_no_nivel').notNullable();
    table.decimal('esforco_estimado_horas', 10, 2).notNullable();
    table.text('justificativa').notNullable();
    table.bigInteger('atendente_id').notNullable().references('id').inTable('usuario');
    table.timestamp('registrada_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['solicitacao_id', 'registrada_em', 'id']);
    table.check('ordem_no_nivel > 0', [], 'priorizacao_ordem_positiva');
    table.check('esforco_estimado_horas > 0', [], 'priorizacao_esforco_positivo');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('priorizacao');
  await knex.raw('drop type nivel_prioridade');
}
