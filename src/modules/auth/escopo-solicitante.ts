import { ForbiddenException } from '@nestjs/common';
import { Papel, UsuarioAutenticado } from './auth.entity';

export function obterEscopoSolicitante(usuario: UsuarioAutenticado): string {
  const vinculos = usuario.atribuicoes.filter(({ papel }) => papel === Papel.Solicitante);
  if (vinculos.length !== 1) {
    throw new ForbiddenException('A operação exige um vínculo ativo de Solicitante em um único escopo.');
  }

  return vinculos[0].escopoId;
}
