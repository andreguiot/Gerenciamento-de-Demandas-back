import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from '../../database/database.module';
import { TipoDemandaCatalogo } from './tipos-demanda.entity';

@Injectable()
export class TiposDemandaRepository {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  listarAtivosPorEscopo(escopoId: string): Promise<TipoDemandaCatalogo[]> {
    return this.database('tipo_demanda as tipo')
      .join('tipo_demanda_escopo as permissao', 'permissao.tipo_demanda_id', 'tipo.id')
      .where('permissao.escopo_id', escopoId)
      .where('tipo.ativo', true)
      .select<TipoDemandaCatalogo[]>('tipo.id', 'tipo.nome', 'tipo.checklist')
      .orderBy(['tipo.nome', 'tipo.id']);
  }
}
