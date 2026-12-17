import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`create or replace function notificar_conversa() returns trigger language plpgsql as $$
    declare pedido_id bigint; dono bigint; escopo bigint;
    begin
      if TG_TABLE_NAME = 'solicitacao' then pedido_id := new.id;
      else pedido_id := new.solicitacao_id; end if;
      select solicitante_id, escopo_id into dono, escopo from solicitacao where id = pedido_id;
      perform pg_notify('alocc_conversa', json_build_object('id', pedido_id::text, 'usuarioId', dono::text, 'escopoId', escopo::text)::text);
      return new;
    end; $$`);
}
export async function down(knex: Knex): Promise<void> {
  await knex.raw(`create or replace function notificar_conversa() returns trigger language plpgsql as $$
    begin
      if TG_TABLE_NAME = 'solicitacao' then perform pg_notify('alocc_conversa', new.id::text);
      else perform pg_notify('alocc_conversa', new.solicitacao_id::text); end if;
      return new;
    end; $$`);
}
