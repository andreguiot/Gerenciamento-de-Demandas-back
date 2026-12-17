import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    alter table tipo_demanda add column prazo_dias_uteis integer not null default 10
      check (prazo_dias_uteis between 1 and 365);
    update tipo_demanda set prazo_dias_uteis = 7 where nome = 'Contrato com cliente';

    create function data_apos_dias_uteis(inicio date, dias integer) returns date
    language sql immutable strict as $$
      select inicio + n
      from generate_series(1, dias + 2 * ((dias + 4) / 5)) as g(n)
      where extract(isodow from inicio + n) <= 5
      order by n offset (dias - 1) limit 1
    $$;

    alter table solicitacao add column prazo_atendimento date;
    update solicitacao s set prazo_atendimento = data_apos_dias_uteis(
      (s.criada_em at time zone 'America/Sao_Paulo')::date, t.prazo_dias_uteis)
      from tipo_demanda t where t.id = s.tipo_demanda_id;
    alter table solicitacao alter column prazo_atendimento set not null;

    create function definir_prazo_atendimento() returns trigger language plpgsql as $$
    begin
      select data_apos_dias_uteis(
        (new.criada_em at time zone 'America/Sao_Paulo')::date, t.prazo_dias_uteis)
        into new.prazo_atendimento from tipo_demanda t where t.id = new.tipo_demanda_id;
      return new;
    end;
    $$;
    create trigger solicitacao_prazo_atendimento before insert on solicitacao
      for each row execute function definir_prazo_atendimento();

    create table ajuste_fila (
      id bigserial primary key,
      solicitacao_id bigint not null references solicitacao(id),
      atendente_id bigint not null references usuario(id),
      antecipado boolean not null,
      motivo text not null check (length(btrim(motivo)) between 1 and 2000),
      registrado_em timestamptz not null default statement_timestamp()
    );
    create index ajuste_fila_solicitacao_id on ajuste_fila(solicitacao_id, id desc);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    drop table ajuste_fila;
    drop trigger solicitacao_prazo_atendimento on solicitacao;
    drop function definir_prazo_atendimento();
    alter table solicitacao drop column prazo_atendimento;
    drop function data_apos_dias_uteis(date, integer);
    alter table tipo_demanda drop column prazo_dias_uteis;
  `);
}
