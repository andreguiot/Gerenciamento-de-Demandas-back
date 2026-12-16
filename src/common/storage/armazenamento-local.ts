import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { ArmazenamentoAnexos } from './armazenamento-anexos';

export class ArmazenamentoLocal implements ArmazenamentoAnexos {
  private readonly diretorio = resolve(__dirname, '..', '..', '..', process.env.ANEXOS_LOCAL_DIR || '.uploads');

  async enviar(chave: string, conteudo: Buffer, _tipoMidia: string, substituir = false): Promise<void> {
    const destino = this.caminho(chave);
    await mkdir(this.diretorio, { recursive: true, mode: 0o700 });

    if (!substituir) {
      await writeFile(destino, conteudo, { flag: 'wx', mode: 0o600 });
      return;
    }

    const temporario = join(this.diretorio, `${randomUUID()}.tmp`);
    try {
      await writeFile(temporario, conteudo, { flag: 'wx', mode: 0o600 });
      await rename(temporario, destino);
    } finally {
      await rm(temporario, { force: true });
    }
  }

  baixar(chave: string): Promise<Buffer> {
    return readFile(this.caminho(chave));
  }

  async remover(chaves: string[]): Promise<void> {
    await Promise.all(chaves.map((chave) => rm(this.caminho(chave), { force: true })));
  }

  private caminho(chave: string): string {
    if (!/^[a-zA-Z0-9-]+(?:\/[a-zA-Z0-9-]+)*$/.test(chave)) {
      throw new Error('Chave de armazenamento local inválida.');
    }

    return join(this.diretorio, encodeURIComponent(chave));
  }
}
