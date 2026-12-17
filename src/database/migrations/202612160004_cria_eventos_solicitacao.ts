import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('evento_solicitacao', (table) => {
    table.bigIncrements('id');
    table.bigInteger('solicitacao_id').notNullable().references('id').inTable('solicitacao').onDelete('CASCADE');
    table.text('status').notNullable();
    table.text('mensagem');
    table.timestamp('ocorrido_em', { useTz: true }).notNullable();
    table.timestamp('lido_em', { useTz: true });
    table.index(['solicitacao_id', 'id']);
  });

  await knex.raw(`
    insert into evento_solicitacao (solicitacao_id, status, mensagem, ocorrido_em)
    select id, status::text, pendencia, atualizada_em
    from solicitacao where status = 'AGUARDANDO_SOLICITANTE' and pendencia is not null;

    create function registrar_evento_solicitacao() returns trigger language plpgsql as $$
    begin
      insert into evento_solicitacao (solicitacao_id, status, mensagem, ocorrido_em)
      values (new.id, new.status::text,
        case when new.status = 'AGUARDANDO_SOLICITANTE' then new.pendencia end,
        statement_timestamp());
      return new;
    end;
    $$;

    create trigger mudanca_status_solicitacao after update of status on solicitacao
      for each row when (old.status is distinct from new.status)
      execute function registrar_evento_solicitacao();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('drop trigger mudanca_status_solicitacao on solicitacao');
  await knex.raw('drop function registrar_evento_solicitacao()');
  await knex.schema.dropTable('evento_solicitacao');
}
