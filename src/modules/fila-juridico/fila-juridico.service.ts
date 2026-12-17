import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { exigirAtendenteJuridico } from '../auth/exigir-atendente-juridico';
import { STATUS_SOLICITACAO_EM_ABERTO } from '../solicitacoes/solicitacoes.entity';
import { validarId } from '../solicitacoes/validar-abertura';
import type { PriorizarDto } from './dto/priorizar.dto';
import type { AjustarFilaDto } from './dto/ajustar-fila.dto';
import type { PosicaoFila, Priorizacao } from './fila-juridico.entity';
import { FilaJuridicoRepository } from './fila-juridico.repository';

@Injectable()
export class FilaJuridicoService {
  constructor(private readonly fila: FilaJuridicoRepository) {}

  listar(usuario: UsuarioAutenticado, escopoId?: string) {
    exigirAtendenteJuridico(usuario);
    return this.fila.listar(escopoId === undefined ? undefined : validarId(escopoId));
  }

  listarConcluidas(usuario: UsuarioAutenticado) {
    exigirAtendenteJuridico(usuario);
    return this.fila.listar(undefined, true);
  }

  ajustar(usuario: UsuarioAutenticado, id: string, dto: AjustarFilaDto) {
    exigirAtendenteJuridico(usuario);
    const solicitacaoId = validarId(id);
    return this.fila.reordenar(async (trx) => {
      const solicitacao = await this.fila.buscarParaPriorizar(trx, solicitacaoId);
      if (!solicitacao) throw new NotFoundException('Solicitação não encontrada.');
      if (!STATUS_SOLICITACAO_EM_ABERTO.includes(solicitacao.status)) {
        throw new ConflictException('Somente solicitações em aberto podem ser ajustadas.');
      }
      await this.fila.ajustar(trx, solicitacaoId, usuario.id, dto.antecipado, dto.motivo);
    });
  }

  priorizar(usuario: UsuarioAutenticado, id: string, dto: PriorizarDto) {
    exigirAtendenteJuridico(usuario);
    const solicitacaoId = validarId(id);
    if (Number(dto.esforcoEstimadoHoras.toFixed(2)) !== dto.esforcoEstimadoHoras) {
      throw new BadRequestException('Informe a estimativa em horas com até duas casas decimais.');
    }

    return this.fila.reordenar(async (trx) => {
      const solicitacao = await this.fila.buscarParaPriorizar(trx, solicitacaoId);
      if (!solicitacao) {
        throw new NotFoundException('Solicitação não encontrada.');
      }
      if (!STATUS_SOLICITACAO_EM_ABERTO.includes(solicitacao.status)) {
        throw new ConflictException('Somente solicitações em aberto podem ser priorizadas.');
      }

      const nivelOrigem = solicitacao.prioridade === dto.prioridade ? null : solicitacao.prioridade;
      const niveis = nivelOrigem === null ? [dto.prioridade] : [nivelOrigem, dto.prioridade];
      const posicoes = (await this.fila.listarPosicoes(trx, niveis))
        .filter((posicao) => posicao.solicitacaoId !== solicitacaoId);
      const destino = posicoes.filter((posicao) => posicao.prioridade === dto.prioridade);
      if (dto.ordemNoNivel > destino.length + 1) {
        throw new ConflictException(`A posição deve estar entre 1 e ${destino.length + 1} neste nível.`);
      }

      const decisao: Priorizacao = { ...dto, justificativa: dto.justificativa ?? '', solicitacaoId };
      destino.splice(dto.ordemNoNivel - 1, 0, decisao);
      const justificativa = `Posição ajustada pela priorização da solicitação #${solicitacaoId}.` +
        (dto.justificativa ? ` Motivo: ${dto.justificativa}` : '');
      const deslocamentos = this.posicoesAlteradas(destino, justificativa);
      if (nivelOrigem !== null) {
        const origem = posicoes.filter((posicao) => posicao.prioridade === nivelOrigem);
        deslocamentos.push(...this.posicoesAlteradas(origem, justificativa));
      }
      return this.fila.registrar(trx, usuario.id, decisao, deslocamentos);
    });
  }

  private posicoesAlteradas(posicoes: PosicaoFila[], justificativa: string): Priorizacao[] {
    return posicoes
      .map((posicao, indice) => ({ ...posicao, novaOrdem: indice + 1 }))
      .filter(({ novaOrdem, ordemNoNivel }) => novaOrdem !== ordemNoNivel)
      .map(({ novaOrdem, ...posicao }) => ({ ...posicao, ordemNoNivel: novaOrdem, justificativa }));
  }
}
