import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Knex } from 'knex';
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

    return this.comAnexos(async (trx, enviar) => {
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
      const anexos = await enviar(validarAnexos(arquivos, formulario.anexoObrigatorio));
      const id = await this.solicitacoes.registrar(trx, {
        ...dono, tipoDemandaId, dadosFormulario, respostasChecklist, dataLimite: dto.dataLimite, anexos,
      });
      return this.solicitacoes.detalhar(dono, id, trx);
    });
  }

  complementar(usuario: UsuarioAutenticado, id: string, texto: string | undefined, arquivos: ArquivoRecebido[]) {
    const dono = this.donoDaSolicitacao(usuario);
    const solicitacaoId = validarId(id);
    const mensagem = texto?.trim() || null;
    if (!mensagem && arquivos.length === 0) {
      throw new BadRequestException('Informe um texto ou envie pelo menos um anexo.');
    }

    return this.comAnexos(async (trx, enviar) => {
      const solicitacao = await this.solicitacoes.bloquearStatus(trx, solicitacaoId, dono);
      if (!solicitacao) {
        throw new NotFoundException('Solicitação não encontrada.');
      }
      if (!solicitacao.conversaAberta) {
        throw new ConflictException('A conversa está encerrada.');
      }
      const anexos = await enviar(validarAnexos(arquivos, false));
      await this.solicitacoes.registrarComplemento(trx, solicitacaoId, dono.usuarioId, mensagem, anexos);
      if (solicitacao.status === StatusSolicitacao.AguardandoSolicitante) {
        await this.solicitacoes.atualizarAndamento(trx, solicitacaoId, StatusSolicitacao.EmAnalise, null);
      }
      return this.solicitacoes.detalhar(dono, solicitacaoId, trx);
    });
  }

  private async comAnexos(
    executar: (
      trx: Knex.Transaction,
      enviar: (anexos: NovoAnexo[]) => Promise<NovoAnexoArmazenado[]>,
    ) => ReturnType<SolicitacoesRepository['detalhar']>,
  ) {
    const chavesTentadas: string[] = [];
    let storage: ArmazenamentoAnexos | undefined;
    try {
      return await this.solicitacoes.emTransacao(async (trx) => {
        const solicitacao = await executar(trx, async (anexos) => {
          if (anexos.length === 0) {
            return [];
          }
          storage ??= await this.acessarStorage(() => abrirArmazenamentoAnexos(this.solicitacoes.conexao));
          return this.enviarAnexos(storage, anexos, chavesTentadas);
        });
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

  listarConversas(usuario: UsuarioAutenticado) {
    return this.solicitacoes.listarConversas(this.donoDaSolicitacao(usuario));
  }

  validarSolicitante(usuario: UsuarioAutenticado) {
    this.donoDaSolicitacao(usuario);
  }

  listarNotificacoes(usuario: UsuarioAutenticado) {
    return this.solicitacoes.listarNotificacoes(this.donoDaSolicitacao(usuario));
  }

  lerNotificacao(usuario: UsuarioAutenticado, id: string) {
    return this.solicitacoes.lerNotificacao(this.donoDaSolicitacao(usuario), validarId(id));
  }

  async detalhar(usuario: UsuarioAutenticado, id: string) {
    const dono = this.donoDaSolicitacao(usuario);
    const solicitacaoId = validarId(id);
    const solicitacao = await this.solicitacoes.emTransacao(
      (trx) => this.solicitacoes.detalhar(dono, solicitacaoId, trx),
      { isolationLevel: 'repeatable read', readOnly: true },
    );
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
      const storage = await abrirArmazenamentoAnexos(this.solicitacoes.conexao);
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
