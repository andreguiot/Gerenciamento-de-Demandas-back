import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { FiltroFilaDto } from './dto/filtro-fila.dto';
import { ItemFilaDto } from './dto/item-fila.dto';
import { FilaJuridicoService } from './fila-juridico.service';

@Controller('juridico/fila')
@UseGuards(AutenticacaoGuard)
@ApiTags('Fila jurídica')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token Bearer ausente, inválido ou expirado.' })
@ApiForbiddenResponse({ description: 'A conta precisa de um vínculo ativo de Atendente jurídico.' })
export class FilaJuridicoController {
  constructor(private readonly fila: FilaJuridicoService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Consultar a fila de demandas jurídicas em aberto' })
  @ApiOkResponse({ type: [ItemFilaDto] })
  @ApiBadRequestResponse({ description: 'Identificador de escopo inválido.' })
  listar(@UsuarioAtual() usuario: UsuarioAutenticado, @Query() filtro: FiltroFilaDto) {
    return this.fila.listar(usuario, filtro.escopoId);
  }
}
