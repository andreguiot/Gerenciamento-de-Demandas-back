import { ForbiddenException } from '@nestjs/common';
import { Papel, type UsuarioAutenticado } from './auth.entity';

export function exigirAtendenteJuridico(usuario: UsuarioAutenticado) {
  if (!usuario.atribuicoes.some(({ papel, escopoTipo }) =>
    papel === Papel.AtendenteJuridico && escopoTipo === 'JURIDICO',
  )) {
    throw new ForbiddenException('A operação exige um vínculo ativo de Atendente jurídico.');
  }
}
