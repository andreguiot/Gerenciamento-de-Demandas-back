import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { TiposDemandaService } from './tipos-demanda.service';

@Controller('tipos-demanda')
@UseGuards(AutenticacaoGuard)
export class TiposDemandaController {
  constructor(private readonly tiposDemanda: TiposDemandaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.tiposDemanda.listar(usuario);
  }
}
