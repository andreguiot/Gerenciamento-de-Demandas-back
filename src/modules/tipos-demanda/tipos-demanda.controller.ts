import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { TipoDemandaRespostaDto } from './dto/tipo-demanda-resposta.dto';
import { TiposDemandaService } from './tipos-demanda.service';

@Controller('tipos-demanda')
@UseGuards(AutenticacaoGuard)
@ApiTags('Catálogo')
@ApiBearerAuth()
export class TiposDemandaController {
  constructor(private readonly tiposDemanda: TiposDemandaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Listar os tipos disponíveis para o escopo do Solicitante' })
  @ApiOkResponse({ type: [TipoDemandaRespostaDto] })
  @ApiUnauthorizedResponse({ description: 'Token Bearer ausente, inválido ou expirado.' })
  @ApiForbiddenResponse({ description: 'A conta precisa de um único vínculo vigente de Solicitante.' })
  listar(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.tiposDemanda.listar(usuario);
  }
}
