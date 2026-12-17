import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from '../../database/database.module';
import { STATUS_SOLICITACAO_EM_ABERTO, StatusSolicitacao } from '../solicitacoes/solicitacoes.entity';
import {
  type ItemFilaJuridico, type NivelPrioridade, type PosicaoFila, type Priorizacao, SituacaoPrazo,
} from './fila-juridico.entity';

const HOJE = "(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date";

@Injectable()
export class FilaJuridicoRepository {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  reordenar<T>(operacao: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return this.database.transaction(async (trx) => {
      // Serializa as decisões, inclusive quando o nível ainda está vazio.
      await trx.raw('lock table priorizacao in share row exclusive mode');
      return operacao(trx);
    }, { isolationLevel: 'read committed' });
  }

  listar(escopoId?: string, concluidas = false): Promise<ItemFilaJuridico[]> {
    const consulta = this.comPriorizacaoAtual(this.database)
      .join('usuario as u', 'u.id', 's.solicitante_id')
      .join('escopo as e', 'e.id', 's.escopo_id')
      .join('tipo_demanda as t', 't.id', 's.tipo_demanda_id')
      .whereIn('s.status', concluidas ? [StatusSolicitacao.Concluida] : STATUS_SOLICITACAO_EM_ABERTO)
      .select<ItemFilaJuridico[]>({
        id: 's.id', status: 's.status', criadaEm: 's.criada_em', tipoDemandaId: 't.id', tipoDemandaNome: 't.nome',
        escopoId: 'e.id', escopoNome: 'e.nome', solicitanteNome: 'u.nome',
        prioridade: 'p.prioridade', ordemNoNivel: 'p.ordem_no_nivel', justificativa: 'p.justificativa',
        atendenteId: 'p.atendente_id', priorizadaEm: 'p.registrada_em',
      })
      .select(
        this.database.raw(`to_char(s.data_limite, 'YYYY-MM-DD') as "dataLimite"`),
        this.database.raw('p.esforco_estimado_horas::float8 as "esforcoEstimadoHoras"'),
        this.database.raw(`case
          when s.data_limite is null then ?
          when s.data_limite < ${HOJE} then ?
          when s.data_limite = ${HOJE} then ?
          when s.data_limite < date_trunc('week', ${HOJE}::timestamp) + interval '7 days' then ?
          else ?
        end as "situacaoPrazo"`, [
          SituacaoPrazo.SemPrazo, SituacaoPrazo.Vencida, SituacaoPrazo.VenceHoje,
          SituacaoPrazo.VenceNestaSemana, SituacaoPrazo.NoPrazo,
        ]),
      )
      .orderByRaw('p.prioridade asc nulls last, p.ordem_no_nivel asc, s.criada_em asc, s.id asc');

    if (escopoId !== undefined) {
      consulta.where('s.escopo_id', escopoId);
    }
    return consulta;
  }

  buscarParaPriorizar(trx: Knex.Transaction, solicitacaoId: string) {
    return this.comPriorizacaoAtual(trx)
      .where('s.id', solicitacaoId)
      .forNoKeyUpdate('s')
      .first<{ status: StatusSolicitacao; prioridade: NivelPrioridade | null } | undefined>(
        's.status', 'p.prioridade',
      );
  }

  listarPosicoes(trx: Knex.Transaction, niveis: NivelPrioridade[]): Promise<PosicaoFila[]> {
    return this.comPriorizacaoAtual(trx)
      .whereIn('s.status', STATUS_SOLICITACAO_EM_ABERTO)
      .whereIn('p.prioridade', niveis)
      .orderBy(['p.ordem_no_nivel', 's.id'])
      .forNoKeyUpdate('s')
      .select<PosicaoFila[]>({
        solicitacaoId: 's.id', prioridade: 'p.prioridade', ordemNoNivel: 'p.ordem_no_nivel',
      })
      .select(trx.raw('p.esforco_estimado_horas::float8 as "esforcoEstimadoHoras"'));
  }

  async registrar(
    trx: Knex.Transaction, atendenteId: string, decisao: Priorizacao, deslocamentos: Priorizacao[],
  ) {
    const [{ registrada_em }] = await trx('priorizacao')
      .insert([decisao, ...deslocamentos].map((item) => ({
        solicitacao_id: item.solicitacaoId,
        prioridade: item.prioridade,
        ordem_no_nivel: item.ordemNoNivel,
        esforco_estimado_horas: item.esforcoEstimadoHoras,
        justificativa: item.justificativa,
        atendente_id: atendenteId,
        // now() marcaria o início da transação, possivelmente antes de esperar pelo lock.
        registrada_em: trx.raw('statement_timestamp()'),
      })))
      .returning<{ registrada_em: Date }[]>('registrada_em');
    return { ...decisao, atendenteId, registradaEm: registrada_em };
  }

  private comPriorizacaoAtual(banco: Knex) {
    return banco('solicitacao as s').joinRaw(`left join lateral (
      select prioridade, ordem_no_nivel, esforco_estimado_horas, justificativa, atendente_id, registrada_em
      from priorizacao
      where solicitacao_id = s.id
      order by registrada_em desc, id desc
      limit 1
    ) as p on true`);
  }
}
