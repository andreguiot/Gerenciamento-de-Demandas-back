export enum Papel {
  Solicitante = 'SOLICITANTE',
  AtendenteJuridico = 'ATENDENTE_JURIDICO',
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
}

export interface CredencialUsuario extends Usuario {
  senha_hash: string;
}

export interface AtribuicaoPapel {
  papel: Papel;
  escopoId: string;
  escopoNome: string;
  escopoTipo: string;
}

export interface UsuarioAutenticado extends Usuario {
  atribuicoes: AtribuicaoPapel[];
}
