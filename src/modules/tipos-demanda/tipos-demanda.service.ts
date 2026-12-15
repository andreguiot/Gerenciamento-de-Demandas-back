import { Injectable } from '@nestjs/common';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { obterEscopoSolicitante } from '../auth/escopo-solicitante';
import { formulariosPorTipo } from './formularios';
import { TiposDemandaRepository } from './tipos-demanda.repository';

@Injectable()
export class TiposDemandaService {
  constructor(private readonly repository: TiposDemandaRepository) {}

  async listar(usuario: UsuarioAutenticado) {
    const tipos = await this.repository.listarAtivosPorEscopo(obterEscopoSolicitante(usuario));
    return tipos.map((tipo) => ({
      ...tipo,
      formulario: formulariosPorTipo.get(tipo.nome) ?? null,
    }));
  }
}
