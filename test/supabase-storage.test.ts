import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { SupabaseStorage } from '../src/common/storage/supabase-storage';

test('usa o bucket privado com a chave do servidor e mantém os objetos por chave', async (t) => {
  const chaveServidor = 'sb_secret_teste';
  const caminho = 'solicitacoes/anexo de teste.pdf';
  const objeto = '/storage/v1/object/anexos/solicitacoes/anexo%20de%20teste.pdf';
  const pedidos: { metodo?: string; url?: string; chave?: string; substituir?: string | string[] }[] = [];
  let publicado = false;
  let arquivo: Buffer | undefined;
  let removidos: unknown;
  const server = createServer(async (req, res) => {
    pedidos.push({
      metodo: req.method, url: req.url,
      chave: req.headers.apikey?.toString(), substituir: req.headers['x-upsert'],
    });
    if (req.url === '/storage/v1/bucket/anexos') {
      res.setHeader('Content-Type', 'application/json').end(JSON.stringify({ public: publicado }));
      return;
    }

    const partes: Buffer[] = [];
    for await (const parte of req) {
      partes.push(Buffer.from(parte));
    }
    const corpo = Buffer.concat(partes);
    if (req.method === 'POST' && req.url === objeto) {
      arquivo = corpo;
      res.end('{}');
    } else if (req.method === 'GET' && req.url === objeto && arquivo) {
      res.end(arquivo);
    } else if (req.method === 'DELETE' && req.url === '/storage/v1/object/anexos') {
      removidos = JSON.parse(corpo.toString()) as unknown;
      arquivo = undefined;
      res.end('[]');
    } else {
      res.writeHead(404).end();
    }
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((erro) => erro ? reject(erro) : resolve());
  }));
  const { port } = server.address() as AddressInfo;
  process.env.SUPABASE_URL = `http://127.0.0.1:${port}`;
  process.env.SUPABASE_STORAGE_BUCKET = 'anexos';
  process.env.SUPABASE_SECRET_KEY = chaveServidor;

  const storage = await SupabaseStorage.abrirBucketPrivado();
  const pdf = Buffer.from('%PDF-1.7');
  await storage.enviar(caminho, pdf, 'application/pdf');
  assert.deepEqual(await storage.baixar(caminho), pdf);
  await storage.remover([caminho]);
  await assert.rejects(storage.baixar(caminho), /HTTP 404/);
  assert.deepEqual(removidos, { prefixes: [caminho] });
  assert.equal(pedidos.find(({ metodo }) => metodo === 'POST')?.substituir, 'false');
  assert.ok(pedidos.every(({ chave }) => chave === chaveServidor));

  publicado = true;
  await assert.rejects(SupabaseStorage.abrirBucketPrivado(), /bucket privado/);
});
