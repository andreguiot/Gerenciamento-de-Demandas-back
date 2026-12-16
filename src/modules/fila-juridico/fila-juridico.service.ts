import { ForbiddenException, Injectable } from '@nestjs/common';
import { Papel, type UsuarioAutenticado } from '../auth/auth.entity';
import { validarId } from '../solicitacoes/validar-abertura';
import { FilaJuridicoRepository } from './fila-juridico.repository';

@Injectable()
export class FilaJuridicoService {
  constructor(private readonly fila: FilaJuridicoRepository) {}

  listar(usuario: UsuarioAutenticado, escopoId?: string) {
    this.verificarAtendente(usuario);
    return this.fila.listar(escopoId === undefined ? undefined : validarId(escopoId));
  }

  private verificarAtendente(usuario: UsuarioAutenticado) {
    if (!usuario.atribuicoes.some(({ papel, escopoTipo }) =>
      papel === Papel.AtendenteJuridico && escopoTipo === 'JURIDICO',
    )) {
      throw new ForbiddenException('A operação exige um vínculo ativo de Atendente jurídico.');
    }
  }
}
