import type { Knex } from 'knex';
import { ArmazenamentoLocal } from './armazenamento-local';
import { ArmazenamentoPostgres } from './armazenamento-postgres';
import { SupabaseStorage } from './supabase-storage';

export interface ArmazenamentoAnexos {
  enviar(chave: string, conteudo: Buffer, tipoMidia: string, substituir?: boolean): Promise<void>;
  baixar(chave: string): Promise<Buffer>;
  remover(chaves: string[]): Promise<void>;
}

export async function abrirArmazenamentoAnexos(database?: Knex): Promise<ArmazenamentoAnexos> {
  switch (process.env.ANEXOS_STORAGE ?? 'supabase') {
    case 'local':
      return new ArmazenamentoLocal();
    case 'supabase':
      return SupabaseStorage.abrirBucketPrivado();
    case 'postgres':
      if (!database) {
        throw new Error('Conexão PostgreSQL necessária para ANEXOS_STORAGE=postgres.');
      }
      return new ArmazenamentoPostgres(database);
    default:
      throw new Error('Configure ANEXOS_STORAGE como local, supabase ou postgres.');
  }
}
