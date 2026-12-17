import type { Knex } from 'knex';
import type { ArmazenamentoAnexos } from './armazenamento-anexos';

const TABELA_ANEXO_CONTEUDO = 'anexo_conteudo';

function validarChave(chave: string): void {
  const partes = chave.split('/');
  if (!chave || partes.some((parte) => !parte || parte === '.' || parte === '..')) {
    throw new Error('Chave de armazenamento PostgreSQL inválida.');
  }
}

export class ArmazenamentoPostgres implements ArmazenamentoAnexos {
  constructor(private readonly database: Knex) {}

  async enviar(chave: string, conteudo: Buffer, tipoMidia: string, substituir = false): Promise<void> {
    validarChave(chave);
    const registro = { chave, tipo_midia: tipoMidia, conteudo };
    const query = this.database(TABELA_ANEXO_CONTEUDO).insert(registro);
    if (substituir) {
      await query.onConflict('chave').merge(['tipo_midia', 'conteudo']);
      return;
    }

    await query;
  }

  async baixar(chave: string): Promise<Buffer> {
    validarChave(chave);
    const registro = await this.database(TABELA_ANEXO_CONTEUDO)
      .where({ chave })
      .first<{ conteudo: Buffer | Uint8Array } | undefined>('conteudo');
    if (!registro) {
      throw new Error('Anexo não encontrado no armazenamento PostgreSQL.');
    }

    return Buffer.isBuffer(registro.conteudo) ? registro.conteudo : Buffer.from(registro.conteudo);
  }

  async remover(chaves: string[]): Promise<void> {
    if (chaves.length === 0) {
      return;
    }
    chaves.forEach(validarChave);
    await this.database(TABELA_ANEXO_CONTEUDO).whereIn('chave', chaves).del();
  }
}
