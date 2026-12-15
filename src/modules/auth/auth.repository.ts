import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from '../../database/database.module';
import { AtribuicaoPapel, CredencialUsuario, Papel, Usuario } from './auth.entity';

@Injectable()
export class AuthRepository {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  buscarCredencial(email: string): Promise<CredencialUsuario | undefined> {
    return this.database<CredencialUsuario & { ativo: boolean }>('usuario')
      .where({ email, ativo: true })
      .first('id', 'nome', 'email', 'senha_hash');
  }

  buscarUsuarioAtivo(id: string): Promise<Usuario | undefined> {
    return this.database<Usuario & { ativo: boolean }>('usuario')
      .where({ id, ativo: true })
      .first('id', 'nome', 'email');
  }

  listarAtribuicoesAtivas(usuarioId: string): Promise<AtribuicaoPapel[]> {
    return this.database('atribuicao_papel as atribuicao')
      .join('escopo', 'escopo.id', 'atribuicao.escopo_id')
      .where('atribuicao.usuario_id', usuarioId)
      .whereNull('atribuicao.revogado_em')
      .where('atribuicao.vinculado_em', '<=', this.database.fn.now())
      .where('escopo.ativo', true)
      .where((consulta) => {
        consulta.where('atribuicao.papel', Papel.Solicitante).orWhere({
          'atribuicao.papel': Papel.AtendenteJuridico,
          'escopo.tipo': 'JURIDICO',
        });
      })
      .select<AtribuicaoPapel[]>({
        papel: 'atribuicao.papel',
        escopoId: 'escopo.id',
        escopoNome: 'escopo.nome',
        escopoTipo: 'escopo.tipo',
      })
      .orderBy(['atribuicao.papel', 'escopo.id']);
  }
}
