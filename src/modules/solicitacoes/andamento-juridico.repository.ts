import { Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import type { DependenciaOutraArea } from './solicitacoes.entity';

@Injectable()
export class AndamentoJuridicoRepository {
  async registrarConclusao(trx: Knex.Transaction, solicitacaoId: string, atendenteId: string, respostaFinal: string) {
    await trx('atendimento_juridico').insert({
      solicitacao_id: solicitacaoId, atendente_id: atendenteId, resposta_final: respostaFinal,
      concluido_em: trx.raw('statement_timestamp()'),
    });
  }

  listarDependencias(trx: Knex.Transaction, solicitacaoId: string): Promise<DependenciaOutraArea[]> {
    return trx('dependencia_outra_area').where({ solicitacao_id: solicitacaoId }).orderBy('id')
      .select<DependenciaOutraArea[]>('id', 'area', 'pendencia', 'resposta',
        'registrada_em as registradaEm', 'resolvida_em as resolvidaEm');
  }

  async registrarDependencia(trx: Knex.Transaction, solicitacaoId: string, area: string, pendencia: string) {
    await trx('dependencia_outra_area').insert({
      solicitacao_id: solicitacaoId, area, pendencia, registrada_em: trx.raw('statement_timestamp()'),
    });
  }

  async resolverDependencia(trx: Knex.Transaction, solicitacaoId: string, id: string, resposta: string) {
    const alteradas = await trx('dependencia_outra_area').where({ solicitacao_id: solicitacaoId, id })
      .whereNull('resolvida_em')
      .update({ resposta, resolvida_em: trx.raw('statement_timestamp()') });
    return alteradas > 0;
  }
}
