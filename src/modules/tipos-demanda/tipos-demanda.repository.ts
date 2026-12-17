import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from '../../database/database.module';
import { TipoDemandaCatalogo } from './tipos-demanda.entity';

@Injectable()
export class TiposDemandaRepository {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  listarAtivosPorEscopo(escopoId: string): Promise<TipoDemandaCatalogo[]> {
    return this.consultaPorEscopo(this.database, escopoId)
      .select<TipoDemandaCatalogo[]>('tipo.id', 'tipo.nome', 'tipo.checklist', 'tipo.prazo_dias_uteis as prazoDiasUteis')
      .orderBy(['tipo.nome', 'tipo.id']);
  }

  buscarAtivoPorEscopo(trx: Knex.Transaction, tipoId: string, escopoId: string) {
    return this.consultaPorEscopo(trx, escopoId)
      .where('tipo.id', tipoId)
      .forShare()
      .first<TipoDemandaCatalogo>('tipo.id', 'tipo.nome', 'tipo.checklist');
  }

  private consultaPorEscopo(banco: Knex, escopoId: string) {
    return banco('tipo_demanda as tipo')
      .join('tipo_demanda_escopo as permissao', 'permissao.tipo_demanda_id', 'tipo.id')
      .where('permissao.escopo_id', escopoId)
      .where('tipo.ativo', true);
  }
}
