import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('solicitacao', (table) => {
    table.bigIncrements('id');
    table.bigInteger('tipo_demanda_id').notNullable().references('id').inTable('tipo_demanda');
    table.bigInteger('solicitante_id').notNullable().references('id').inTable('usuario');
    table.bigInteger('escopo_id').notNullable().references('id').inTable('escopo');
    table.jsonb('dados_formulario').notNullable();
    table.jsonb('respostas_checklist').notNullable().defaultTo(knex.raw("'[]'::jsonb"));
    table.enu('status', [
      'RECEBIDA',
      'EM_ANALISE',
      'AGUARDANDO_SOLICITANTE',
      'AGUARDANDO_OUTRA_AREA',
      'CONCLUIDA',
      'CANCELADA_PELO_SOLICITANTE',
    ], { useNative: true, enumName: 'status_solicitacao' }).notNullable().defaultTo('RECEBIDA');
    table.date('data_limite');
    table.text('pendencia');
    table.timestamp('criada_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('atualizada_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('cancelada_em', { useTz: true });
    table.index(['solicitante_id', 'escopo_id', 'criada_em', 'id']);
    table.index(['status', 'data_limite']);
    table.check(
      "(status = 'CANCELADA_PELO_SOLICITANTE') = (cancelada_em IS NOT NULL)",
      [],
      'solicitacao_cancelamento_coerente',
    );
  });

  await knex.schema.createTable('anexo', (table) => {
    table.bigIncrements('id');
    table.bigInteger('solicitacao_id').notNullable().references('id').inTable('solicitacao');
    table.bigInteger('enviado_por_usuario_id').notNullable().references('id').inTable('usuario');
    table.string('nome_arquivo', 255).notNullable();
    table.string('tipo_midia', 127).notNullable();
    table.binary('conteudo').notNullable();
    table.timestamp('enviado_em', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['solicitacao_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('anexo').dropTable('solicitacao');
  await knex.raw('drop type status_solicitacao');
}
