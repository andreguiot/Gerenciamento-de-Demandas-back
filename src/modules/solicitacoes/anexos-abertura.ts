import { BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import { extname } from 'node:path';
import type { NovoAnexo } from './solicitacoes.entity';

export const MAX_ANEXOS = 3;
export const MAX_BYTES_ANEXO = 5 * 1024 * 1024;

export interface ArquivoRecebido {
  originalname: string;
  buffer: Buffer;
}

const formatos = {
  '.pdf': { tipoMidia: 'application/pdf', assinatura: Buffer.from('%PDF-') },
  '.docx': {
    tipoMidia: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    assinatura: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
};

function decodificarNome(nome: string): string {
  // O multipart do Multer entrega os nomes sem charset explícito em Latin-1.
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(nome, 'latin1'));
  } catch {
    return nome;
  }
}

export function validarAnexos(arquivos: ArquivoRecebido[], obrigatorio: boolean): NovoAnexo[] {
  if (obrigatorio && arquivos.length === 0) {
    throw new BadRequestException('Anexe a minuta do contrato.');
  }

  return arquivos.map(({ originalname, buffer }) => {
    if (buffer.length > MAX_BYTES_ANEXO) {
      throw new PayloadTooLargeException('Cada anexo pode ter até 5 MiB.');
    }
    const nomeArquivo = (decodificarNome(originalname).split(/[\\/]/).pop() ?? '').trim();
    if (!nomeArquivo || nomeArquivo.length > 255
      || Array.from(nomeArquivo).some((caractere) => caractere.charCodeAt(0) < 32 || caractere === '\x7f')) {
      throw new BadRequestException('Nome de arquivo inválido.');
    }

    const extensao = extname(nomeArquivo).toLowerCase();
    const formato = extensao === '.pdf' || extensao === '.docx' ? formatos[extensao] : undefined;
    if (!formato || !buffer.subarray(0, formato.assinatura.length).equals(formato.assinatura)) {
      throw new UnsupportedMediaTypeException('Envie anexos PDF ou DOCX.');
    }

    return { nomeArquivo, tipoMidia: formato.tipoMidia, conteudo: buffer };
  });
}
