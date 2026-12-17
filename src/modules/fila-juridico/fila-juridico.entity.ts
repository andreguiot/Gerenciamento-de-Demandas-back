import type { SolicitacaoResumo } from '../solicitacoes/solicitacoes.entity';

export enum NivelPrioridade {
  P1 = 'P1',
  P2 = 'P2',
  P3 = 'P3',
  P4 = 'P4',
}

export enum SituacaoPrazo {
  SemPrazo = 'SEM_PRAZO',
  Vencida = 'VENCIDA',
  VenceHoje = 'VENCE_HOJE',
  VenceNestaSemana = 'VENCE_NESTA_SEMANA',
  NoPrazo = 'NO_PRAZO',
}

export interface ItemFilaJuridico extends SolicitacaoResumo {
  posicaoFila: number;
  ajusteFila: { antecipado: boolean; motivo: string; autor: string; registradoEm: string } | null;
  solicitanteNome: string;
  escopoId: string;
  escopoNome: string;
  situacaoPrazo: SituacaoPrazo;
  prioridade: NivelPrioridade | null;
  ordemNoNivel: number | null;
  esforcoEstimadoHoras: number | null;
  justificativa: string | null;
  atendenteId: string | null;
  priorizadaEm: Date | null;
}

export interface PosicaoFila {
  solicitacaoId: string;
  prioridade: NivelPrioridade;
  ordemNoNivel: number;
  esforcoEstimadoHoras: number;
}

export interface Priorizacao extends PosicaoFila {
  justificativa: string;
}
