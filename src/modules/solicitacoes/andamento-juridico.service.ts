import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Knex } from 'knex';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { exigirAtendenteJuridico } from '../auth/exigir-atendente-juridico';
import { StatusSolicitacao } from './solicitacoes.entity';
import { SolicitacoesRepository } from './solicitacoes.repository';
import { validarId } from './validar-abertura';

@Injectable()
export class AndamentoJuridicoService {
  constructor(private readonly solicitacoes: SolicitacoesRepository) {}

  detalhar(usuario: UsuarioAutenticado, id: string) {
    exigirAtendenteJuridico(usuario);
    return this.carregarDetalhe(validarId(id));
  }

  iniciarAnalise(usuario: UsuarioAutenticado, id: string) {
    return this.alterarAndamento(usuario, id, async (trx, solicitacaoId, status) => {
      if (status === StatusSolicitacao.EmAnalise) {
        return;
      }
      if (status !== StatusSolicitacao.Recebida) {
        throw new ConflictException('Somente uma solicitação recebida pode iniciar a análise.');
      }
      await this.solicitacoes.atualizarAndamento(trx, solicitacaoId, StatusSolicitacao.EmAnalise, null);
    });
  }

  private alterarAndamento(
    usuario: UsuarioAutenticado,
    id: string,
    alterar: (trx: Knex.Transaction, id: string, status: StatusSolicitacao) => Promise<void>,
  ) {
    exigirAtendenteJuridico(usuario);
    const solicitacaoId = validarId(id);
    return this.solicitacoes.emTransacao(async (trx) => {
      const solicitacao = await this.solicitacoes.bloquearStatus(trx, solicitacaoId);
      if (!solicitacao) {
        throw new NotFoundException('Solicitação não encontrada.');
      }
      await alterar(trx, solicitacaoId, solicitacao.status);
      return this.carregarDetalhe(solicitacaoId, trx);
    });
  }

  private async carregarDetalhe(id: string, trx?: Knex.Transaction) {
    const solicitacao = await this.solicitacoes.detalharParaJuridico(id, trx);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada.');
    }
    return solicitacao;
  }
}
