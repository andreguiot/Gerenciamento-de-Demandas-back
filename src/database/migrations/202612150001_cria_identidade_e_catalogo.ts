import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('usuario', (table) => {
    table.bigIncrements('id');
    table.string('nome', 200).notNullable();
    table.string('email', 254).notNullable().unique();
    table.string('senha_hash', 255).notNullable();
    table.boolean('ativo').notNullable().defaultTo(true);
    table.check('email = lower(btrim(email))', [], 'usuario_email_normalizado');
  });

  await knex.schema.createTable('escopo', (table) => {
    table.bigIncrements('id');
    table.string('nome', 200).notNullable();
    table.enu('tipo', [
      'EMPRESA',
      'OPERACOES',
      'COMERCIAL',
      'RH',
      'FINANCEIRO',
      'COMPLIANCE',
      'JURIDICO',
    ], { useNative: true, enumName: 'tipo_escopo' }).notNullable();
    table.boolean('ativo').notNullable().defaultTo(true);
    table.unique(['tipo', 'nome']);
  });

  await knex.schema.createTable('atribuicao_papel', (table) => {
    table.bigInteger('usuario_id').notNullable().references('id').inTable('usuario');
    table.bigInteger('escopo_id').notNullable().references('id').inTable('escopo');
    table.enu('papel', ['SOLICITANTE', 'ATENDENTE_JURIDICO'], {
      useNative: true,
      enumName: 'papel',
    }).notNullable();
    table.timestamp('vinculado_em', { useTz: false }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('revogado_em', { useTz: false });
    table.primary(['usuario_id', 'escopo_id', 'papel']);
  });

  await knex.schema.createTable('tipo_demanda', (table) => {
    table.bigIncrements('id');
    table.string('nome', 200).notNullable().unique();
    table.boolean('ativo').notNullable().defaultTo(true);
    table.jsonb('checklist').notNullable().defaultTo(knex.raw("'[]'::jsonb"));
    table.check("jsonb_typeof(checklist) = 'array'", [], 'tipo_demanda_checklist_array');
  });

  await knex.schema.createTable('tipo_demanda_escopo', (table) => {
    table.bigInteger('tipo_demanda_id').notNullable().references('id').inTable('tipo_demanda');
    table.bigInteger('escopo_id').notNullable().references('id').inTable('escopo');
    table.primary(['tipo_demanda_id', 'escopo_id']);
    table.index(['escopo_id', 'tipo_demanda_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema
    .dropTable('tipo_demanda_escopo')
    .dropTable('tipo_demanda')
    .dropTable('atribuicao_papel')
    .dropTable('escopo')
    .dropTable('usuario');
  await knex.raw('drop type papel, tipo_escopo');
}
