import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`create or replace function notificar_conversa() returns trigger language plpgsql as $$
    begin
      if TG_TABLE_NAME = 'solicitacao' then
        perform pg_notify('alocc_conversa', new.id::text);
      else
        perform pg_notify('alocc_conversa', new.solicitacao_id::text);
      end if;
      return new;
    end;
    $$`);
}

export async function down(): Promise<void> {}
