import { Controller, Get, Header, Param, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiNotFoundResponse,
  ApiOkResponse, ApiOperation,
  ApiProduces, ApiServiceUnavailableResponse, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { AndamentoJuridicoService } from './andamento-juridico.service';
import { SolicitacaoDetalheJuridicoDto } from './dto/solicitacao-resposta.dto';
import { respostaAnexo } from './resposta-anexo';
import { SolicitacoesService } from './solicitacoes.service';

@Controller('juridico/solicitacoes')
@UseGuards(AutenticacaoGuard)
@ApiTags('Andamento jurídico')
@ApiBearerAuth()
@ApiBadRequestResponse({ description: 'Identificador ou dados da operação inválidos.' })
@ApiUnauthorizedResponse({ description: 'Token Bearer ausente, inválido ou expirado.' })
@ApiForbiddenResponse({ description: 'A conta precisa de um vínculo ativo de Atendente jurídico.' })
export class AndamentoJuridicoController {
  constructor(
    private readonly solicitacoes: SolicitacoesService,
    private readonly andamento: AndamentoJuridicoService,
  ) {}

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Consultar o detalhe de uma demanda pelo Jurídico' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  detalhar(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.andamento.detalhar(usuario, id);
  }

  @Patch(':id/analise')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Iniciar a análise de uma demanda recebida' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  @ApiConflictResponse({ description: 'O status da solicitação impede o início da análise.' })
  iniciarAnalise(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.andamento.iniciarAnalise(usuario, id);
  }

  @Get(':id/anexos/:anexoId')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Baixar um anexo da demanda pelo Jurídico' })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'Anexo não encontrado na solicitação.' })
  @ApiServiceUnavailableResponse({ description: 'Armazenamento de anexos indisponível.' })
  async baixarAnexo(
    @UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Param('anexoId') anexoId: string,
  ) {
    return respostaAnexo(await this.solicitacoes.baixarAnexoParaJuridico(usuario, id, anexoId));
  }
}
