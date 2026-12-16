import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { abrirArmazenamentoAnexos, type ArmazenamentoAnexos } from '../../common/storage/armazenamento-anexos';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { exigirAtendenteJuridico } from '../auth/exigir-atendente-juridico';
import { obterEscopoSolicitante } from '../auth/escopo-solicitante';
import { formulariosPorTipo } from '../tipos-demanda/formularios';
import { TiposDemandaRepository } from '../tipos-demanda/tipos-demanda.repository';
import { ArquivoRecebido, validarAnexos } from './anexos-abertura';
import type { AbrirSolicitacaoDto } from './dto/abrir-solicitacao.dto';
import {
  type AnexoArmazenado, type NovoAnexo, type NovoAnexoArmazenado, STATUS_SOLICITACAO_EM_ABERTO, StatusSolicitacao,
} from './solicitacoes.entity';
import { SolicitacoesRepository } from './solicitacoes.repository';
import { validarChecklist, validarFormulario, validarId } from './validar-abertura';

@Injectable()
export class SolicitacoesService {
  private readonly logger = new Logger(SolicitacoesService.name);

  constructor(
    private readonly solicitacoes: SolicitacoesRepository,
    private readonly tiposDemanda: TiposDemandaRepository,
  ) {}

  async abrir(usuario: UsuarioAutenticado, dto: AbrirSolicitacaoDto, arquivos: ArquivoRecebido[]) {
    const dono = this.donoDaSolicitacao(usuario);
    const tipoDemandaId = validarId(dto.tipoDemandaId);

    const chavesTentadas: string[] = [];
    let storage: ArmazenamentoAnexos | undefined;
    try {
      return await this.solicitacoes.emTransacao(async (trx) => {
        const tipo = await this.tiposDemanda.buscarAtivoPorEscopo(trx, tipoDemandaId, dono.escopoId);
        if (!tipo) {
          throw new ForbiddenException('Tipo de demanda indisponível para o seu escopo.');
        }

        const formulario = formulariosPorTipo.get(tipo.nome);
        if (!formulario) {
          throw new BadRequestException('O tipo de demanda não oferece um formulário de abertura.');
        }

        const dadosFormulario = validarFormulario(formulario, dto.dadosFormulario, dto.dataLimite);
        const respostasChecklist = validarChecklist(tipo.checklist, dto.respostasChecklist);
        const anexos = validarAnexos(arquivos, formulario.anexoObrigatorio);
        if (anexos.length > 0) {
          storage = await this.acessarStorage(abrirArmazenamentoAnexos);
        }

        const armazenados = storage ? await this.enviarAnexos(storage, anexos, chavesTentadas) : [];
        const id = await this.solicitacoes.registrar(trx, {
          ...dono, tipoDemandaId, dadosFormulario, respostasChecklist,
          dataLimite: dto.dataLimite, anexos: armazenados,
        });
        const solicitacao = await this.solicitacoes.detalhar(dono, id, trx);
        if (!solicitacao) {
          throw new Error('A solicitação registrada não foi encontrada.');
        }

        return solicitacao;
      });
    } catch (erro) {
      if (storage && chavesTentadas.length > 0) {
        await this.limparAnexosSemRegistro(storage, chavesTentadas);
      }
      throw erro;
    }
  }

  listar(usuario: UsuarioAutenticado) {
    return this.solicitacoes.listar(this.donoDaSolicitacao(usuario));
  }

  async detalhar(usuario: UsuarioAutenticado, id: string) {
    const solicitacao = await this.solicitacoes.detalhar(this.donoDaSolicitacao(usuario), validarId(id));
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada.');
    }

    return solicitacao;
  }

  async detalharParaJuridico(usuario: UsuarioAutenticado, id: string) {
    exigirAtendenteJuridico(usuario);
    const solicitacao = await this.solicitacoes.detalharParaJuridico(validarId(id));
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada.');
    }
    return solicitacao;
  }

  cancelar(usuario: UsuarioAutenticado, id: string) {
    const dono = this.donoDaSolicitacao(usuario);
    const solicitacaoId = validarId(id);

    return this.solicitacoes.emTransacao(async (trx) => {
      await this.solicitacoes.cancelar(trx, dono, solicitacaoId, STATUS_SOLICITACAO_EM_ABERTO);
      const solicitacao = await this.solicitacoes.detalhar(dono, solicitacaoId, trx);
      if (!solicitacao) {
        throw new NotFoundException('Solicitação não encontrada.');
      }
      if (solicitacao.status !== StatusSolicitacao.CanceladaPeloSolicitante) {
        throw new ConflictException('Somente solicitações em aberto podem ser canceladas.');
      }
      return solicitacao;
    });
  }

  async baixarAnexo(usuario: UsuarioAutenticado, solicitacaoId: string, anexoId: string) {
    const anexo = await this.solicitacoes.buscarAnexo(
      this.donoDaSolicitacao(usuario), validarId(solicitacaoId), validarId(anexoId),
    );
    return this.baixarConteudo(anexo);
  }

  async baixarAnexoParaJuridico(usuario: UsuarioAutenticado, id: string, anexoId: string) {
    exigirAtendenteJuridico(usuario);
    const anexo = await this.solicitacoes.buscarAnexoParaJuridico(validarId(id), validarId(anexoId));
    return this.baixarConteudo(anexo);
  }

  private async baixarConteudo(anexo: AnexoArmazenado | undefined) {
    if (!anexo) {
      throw new NotFoundException('Anexo não encontrado.');
    }

    const { caminhoArmazenamento, ...metadados } = anexo;
    const conteudo = await this.acessarStorage(async () => {
      const storage = await abrirArmazenamentoAnexos();
      const arquivo = await storage.baixar(caminhoArmazenamento);
      if (arquivo.length !== anexo.tamanhoBytes) {
        throw new Error('O tamanho do anexo diverge do registro no banco.');
      }
      return arquivo;
    });

    return { ...metadados, conteudo };
  }

  private async enviarAnexos(storage: ArmazenamentoAnexos, anexos: NovoAnexo[], chaves: string[]) {
    const armazenados: NovoAnexoArmazenado[] = [];
    for (const { nomeArquivo, tipoMidia, conteudo } of anexos) {
      const caminhoArmazenamento = `solicitacoes/${randomUUID()}`;
      chaves.push(caminhoArmazenamento);
      await this.acessarStorage(() => storage.enviar(caminhoArmazenamento, conteudo, tipoMidia));
      armazenados.push({ nomeArquivo, tipoMidia, caminhoArmazenamento, tamanhoBytes: conteudo.length });
    }
    return armazenados;
  }

  private async limparAnexosSemRegistro(storage: ArmazenamentoAnexos, chaves: string[]) {
    try {
      // Confirma a ausência do registro antes da remoção, inclusive se o commit perdeu a conexão.
      const registradas = new Set(await this.solicitacoes.listarChavesRegistradas(chaves));
      await storage.remover(chaves.filter((chave) => !registradas.has(chave)));
    } catch {
      this.logger.warn(`Confirme no banco antes de remover possíveis anexos órfãos: ${chaves.join(', ')}`);
    }
  }

  private async acessarStorage<T>(operacao: () => Promise<T>): Promise<T> {
    try {
      return await operacao();
    } catch (erro) {
      this.logger.warn(erro instanceof Error ? erro.message : 'Falha no armazenamento de anexos.');
      throw new ServiceUnavailableException('Armazenamento de anexos indisponível.');
    }
  }

  private donoDaSolicitacao(usuario: UsuarioAutenticado) {
    return { usuarioId: usuario.id, escopoId: obterEscopoSolicitante(usuario) };
  }
}
