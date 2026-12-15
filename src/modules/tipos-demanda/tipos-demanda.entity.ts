export interface PerguntaChecklist {
  codigo: string;
  texto: string;
  obrigatoria: boolean;
  exigeConfirmacao: boolean;
}

export interface TipoDemandaCatalogo {
  id: string;
  nome: string;
  checklist: PerguntaChecklist[];
}
