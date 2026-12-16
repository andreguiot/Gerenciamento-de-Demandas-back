import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { Papel, type UsuarioAutenticado } from '../auth/auth.entity';
import { STATUS_SOLICITACAO_EM_ABERTO } from '../solicitacoes/solicitacoes.entity';
import { validarId } from '../solicitacoes/validar-abertura';
import type { PriorizarDto } from './dto/priorizar.dto';
import type { PosicaoFila, Priorizacao } from './fila-juridico.entity';
import { FilaJuridicoRepository } from './fila-juridico.repository';

@Injectable()
export class FilaJuridicoService {
  constructor(private readonly fila: FilaJuridicoRepository) {}

  listar(usuario: UsuarioAutenticado, escopoId?: string) {
    this.verificarAtendente(usuario);
    return this.fila.listar(escopoId === undefined ? undefined : validarId(escopoId));
  }

  priorizar(usuario: UsuarioAutenticado, id: string, dto: PriorizarDto) {
    this.verificarAtendente(usuario);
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

      const decisao: Priorizacao = { ...dto, solicitacaoId };
      destino.splice(dto.ordemNoNivel - 1, 0, decisao);
      const justificativa = `Posição ajustada pela priorização da solicitação #${solicitacaoId}. Motivo: ${dto.justificativa}`;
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

  private verificarAtendente(usuario: UsuarioAutenticado) {
    if (!usuario.atribuicoes.some(({ papel, escopoTipo }) =>
      papel === Papel.AtendenteJuridico && escopoTipo === 'JURIDICO',
    )) {
      throw new ForbiddenException('A operação exige um vínculo ativo de Atendente jurídico.');
    }
  }
}
