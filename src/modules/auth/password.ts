import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const formato = 'scrypt-v1';
const tamanhoSalt = 16;
const tamanhoChave = 64;
const hashDeComparacao = `${formato}$${'00'.repeat(tamanhoSalt)}$${'00'.repeat(tamanhoChave)}`;

function derivarChave(senha: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(senha, salt, tamanhoChave, {
      N: 2 ** 15,
      r: 8,
      p: 3,
      maxmem: 64 * 1024 * 1024,
    }, (erro, chave) => {
      if (erro) {
        reject(erro);
        return;
      }

      resolve(chave);
    });
  });
}

export async function gerarHashSenha(senha: string): Promise<string> {
  const salt = randomBytes(tamanhoSalt);
  const chave = await derivarChave(senha, salt);

  return `${formato}$${salt.toString('hex')}$${chave.toString('hex')}`;
}

export async function verificarSenha(senha: string, hash?: string): Promise<boolean> {
  const valido = hash !== undefined && /^scrypt-v1\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(hash);
  const [, saltHex, chaveHex] = (valido ? hash : hashDeComparacao).split('$');
  const chave = await derivarChave(senha, Buffer.from(saltHex, 'hex'));
  const coincide = timingSafeEqual(chave, Buffer.from(chaveHex, 'hex'));

  return valido && coincide;
}
