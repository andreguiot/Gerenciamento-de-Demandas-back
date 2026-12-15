import { ForbiddenException, Injectable } from '@nestjs/common';
import { Papel, UsuarioAutenticado } from '../auth/auth.entity';
import { TiposDemandaRepository } from './tipos-demanda.repository';

@Injectable()
export class TiposDemandaService {
  constructor(private readonly repository: TiposDemandaRepository) {}

  listar(usuario: UsuarioAutenticado) {
    const vinculos = usuario.atribuicoes.filter(({ papel }) => papel === Papel.Solicitante);
    if (vinculos.length !== 1) {
      throw new ForbiddenException('A consulta exige um vínculo ativo de Solicitante em um único escopo.');
    }

    return this.repository.listarAtivosPorEscopo(vinculos[0].escopoId);
  }
}
