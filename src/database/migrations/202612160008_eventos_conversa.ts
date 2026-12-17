import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    create function notificar_conversa() returns trigger language plpgsql as $$
    begin
      perform pg_notify('alocc_conversa', case when TG_TABLE_NAME = 'solicitacao' then new.id::text else new.solicitacao_id::text end);
      return new;
    end;
    $$;
    create trigger conversa_mensagem_juridica after insert on evento_solicitacao for each row execute function notificar_conversa();
    create trigger conversa_mensagem_solicitante after insert on resposta_solicitante for each row execute function notificar_conversa();
    create trigger conversa_estado after update of conversa_aberta on solicitacao for each row when (old.conversa_aberta is distinct from new.conversa_aberta) execute function notificar_conversa();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`drop trigger conversa_mensagem_juridica on evento_solicitacao;
    drop trigger conversa_mensagem_solicitante on resposta_solicitante;
    drop trigger conversa_estado on solicitacao;
    drop function notificar_conversa();`);
}
