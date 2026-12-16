import type { PerguntaChecklist } from '../tipos-demanda/tipos-demanda.entity';

export enum StatusSolicitacao {
  Recebida = 'RECEBIDA',
  EmAnalise = 'EM_ANALISE',
  AguardandoSolicitante = 'AGUARDANDO_SOLICITANTE',
  AguardandoOutraArea = 'AGUARDANDO_OUTRA_AREA',
  Concluida = 'CONCLUIDA',
  CanceladaPeloSolicitante = 'CANCELADA_PELO_SOLICITANTE',
}

export interface RespostaChecklist extends PerguntaChecklist {
  resposta: boolean;
}

export interface AnexoSolicitacao {
  id: string;
  nomeArquivo: string;
  tipoMidia: string;
  tamanhoBytes: number;
}

export interface ConteudoAnexo extends AnexoSolicitacao {
  conteudo: Buffer;
}

export type NovoAnexo = Pick<ConteudoAnexo, 'nomeArquivo' | 'tipoMidia' | 'conteudo'>;

export interface AnexoArmazenado extends AnexoSolicitacao {
  caminhoArmazenamento: string;
}

export type NovoAnexoArmazenado = Omit<AnexoArmazenado, 'id'>;

export interface SolicitacaoResumo {
  id: string;
  tipoDemandaId: string;
  tipoDemandaNome: string;
  status: StatusSolicitacao;
  dataLimite: string | null;
  criadaEm: Date;
}

export interface SolicitacaoDetalhe extends SolicitacaoResumo {
  dadosFormulario: Record<string, string>;
  respostasChecklist: RespostaChecklist[];
  pendencia: string | null;
  atualizadaEm: Date;
  canceladaEm: Date | null;
  anexos: AnexoSolicitacao[];
}
