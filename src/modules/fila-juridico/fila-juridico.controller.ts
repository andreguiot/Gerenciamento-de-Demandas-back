import { Body, Controller, Get, Header, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse,
  ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { FiltroFilaDto } from './dto/filtro-fila.dto';
import { AjustarFilaDto } from './dto/ajustar-fila.dto';
import { ItemFilaDto } from './dto/item-fila.dto';
import { PriorizarDto, PriorizacaoRegistradaDto } from './dto/priorizar.dto';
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

  @Get('concluidas')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Consultar demandas jurídicas concluídas' })
  @ApiOkResponse({ type: [ItemFilaDto] })
  listarConcluidas(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.fila.listarConcluidas(usuario);
  }

  @Post(':id/priorizacoes')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Definir ou ajustar prioridade, posição e esforço de uma demanda' })
  @ApiCreatedResponse({ type: PriorizacaoRegistradaDto })
  @ApiBadRequestResponse({ description: 'Identificador ou decisão de priorização inválidos.' })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  @ApiConflictResponse({ description: 'Solicitação encerrada ou posição fora da faixa atual do nível.' })
  priorizar(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: PriorizarDto) {
    return this.fila.priorizar(usuario, id, dto);
  }

  @Post(':id/ajustes')
  @ApiOperation({ summary: 'Antecipar chamado ou restaurar sua ordem automática' })
  ajustar(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: AjustarFilaDto) {
    return this.fila.ajustar(usuario, id, dto);
  }
}
