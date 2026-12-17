import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Knex } from 'knex';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { exigirAtendenteJuridico } from '../auth/exigir-atendente-juridico';
import { AndamentoJuridicoRepository } from './andamento-juridico.repository';
import type { RegistrarDependenciaDto, ResolverDependenciaDto } from './dto/dependencia-outra-area.dto';
import { type SolicitacaoDetalheJuridico, StatusSolicitacao } from './solicitacoes.entity';
import { SolicitacoesRepository } from './solicitacoes.repository';
import { validarId } from './validar-abertura';

@Injectable()
export class AndamentoJuridicoService {
  constructor(
    private readonly solicitacoes: SolicitacoesRepository,
    private readonly repositorio: AndamentoJuridicoRepository,
  ) {}

  detalhar(usuario: UsuarioAutenticado, id: string) {
    exigirAtendenteJuridico(usuario);
    const solicitacaoId = validarId(id);
    return this.solicitacoes.emTransacao((trx) => this.carregarDetalhe(solicitacaoId, trx), {
      isolationLevel: 'repeatable read', readOnly: true,
    });
  }

  listarMensagens(usuario: UsuarioAutenticado) {
    exigirAtendenteJuridico(usuario);
    return this.solicitacoes.listarMensagensJuridico(usuario.id);
  }

  listarConversas(usuario: UsuarioAutenticado) {
    exigirAtendenteJuridico(usuario);
    return this.solicitacoes.listarConversasJuridico();
  }

  validarAtendente(usuario: UsuarioAutenticado) {
    exigirAtendenteJuridico(usuario);
  }

  lerMensagem(usuario: UsuarioAutenticado, id: string) {
    exigirAtendenteJuridico(usuario);
    return this.solicitacoes.lerMensagemJuridico(usuario.id, validarId(id));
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

  pedirComplemento(usuario: UsuarioAutenticado, id: string, pendencia: string) {
    return this.alterarAndamento(usuario, id, async (trx, solicitacaoId, status) => {
      if (status !== StatusSolicitacao.EmAnalise) {
        throw new ConflictException('Somente uma solicitação em análise pode aguardar o solicitante.');
      }
      await this.solicitacoes.definirConversa(trx, solicitacaoId, true);
      await this.solicitacoes.atualizarAndamento(trx, solicitacaoId, StatusSolicitacao.AguardandoSolicitante, pendencia);
    });
  }

  encerrarConversa(usuario: UsuarioAutenticado, id: string) {
    return this.alterarAndamento(usuario, id, async (trx, solicitacaoId, status) => {
      await this.solicitacoes.definirConversa(trx, solicitacaoId, false);
      if (status === StatusSolicitacao.AguardandoSolicitante) {
        await this.solicitacoes.atualizarAndamento(trx, solicitacaoId, StatusSolicitacao.EmAnalise, null);
      }
    });
  }

  enviarMensagem(usuario: UsuarioAutenticado, id: string, mensagem: string) {
    exigirAtendenteJuridico(usuario);
    const solicitacaoId = validarId(id);
    return this.solicitacoes.emTransacao(async (trx) => {
      const solicitacao = await this.solicitacoes.bloquearStatus(trx, solicitacaoId);
      if (!solicitacao) throw new NotFoundException('Solicitação não encontrada.');
      if (!solicitacao.conversaAberta) throw new ConflictException('A conversa está encerrada.');
      await this.solicitacoes.registrarMensagemJuridica(trx, solicitacaoId, solicitacao.status, mensagem);
      return this.carregarDetalhe(solicitacaoId, trx);
    });
  }

  registrarDependencia(usuario: UsuarioAutenticado, id: string, dto: RegistrarDependenciaDto) {
    return this.alterarAndamento(usuario, id, async (trx, solicitacaoId, status) => {
      if (status !== StatusSolicitacao.EmAnalise) {
        throw new ConflictException('Somente uma solicitação em análise pode aguardar outra área.');
      }
      await this.repositorio.registrarDependencia(trx, solicitacaoId, dto.area, dto.pendencia);
      await this.solicitacoes.atualizarAndamento(
        trx, solicitacaoId, StatusSolicitacao.AguardandoOutraArea, dto.pendencia,
      );
    });
  }

  resolverDependencia(usuario: UsuarioAutenticado, id: string, dependenciaId: string, dto: ResolverDependenciaDto) {
    return this.alterarAndamento(usuario, id, async (trx, solicitacaoId, status) => {
      const idDependencia = validarId(dependenciaId);
      if (status !== StatusSolicitacao.AguardandoOutraArea) {
        throw new ConflictException('A solicitação precisa estar aguardando outra área.');
      }
      const resolvida = await this.repositorio.resolverDependencia(trx, solicitacaoId, idDependencia, dto.resposta);
      if (!resolvida) {
        throw new NotFoundException('Dependência aberta não encontrada nesta solicitação.');
      }
      await this.solicitacoes.atualizarAndamento(trx, solicitacaoId, StatusSolicitacao.EmAnalise, null);
    });
  }

  concluir(usuario: UsuarioAutenticado, id: string, respostaFinal: string) {
    return this.alterarAndamento(usuario, id, async (trx, solicitacaoId, status) => {
      if (status !== StatusSolicitacao.EmAnalise) {
        throw new ConflictException('Somente uma solicitação em análise pode ser concluída.');
      }
      await this.repositorio.registrarConclusao(trx, solicitacaoId, usuario.id, respostaFinal);
      await this.solicitacoes.atualizarAndamento(trx, solicitacaoId, StatusSolicitacao.Concluida, null);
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

  private async carregarDetalhe(id: string, trx: Knex.Transaction): Promise<SolicitacaoDetalheJuridico> {
    const solicitacao = await this.solicitacoes.detalharParaJuridico(id, trx);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada.');
    }
    const dependencias = await this.repositorio.listarDependencias(trx, id);
    return { ...solicitacao, dependencias };
  }
}
