const TEMPO_LIMITE_MS = 15000;

export class SupabaseStorage {
  private constructor(
    private readonly base: URL,
    private readonly bucket: string,
    private readonly credenciais: Record<string, string>,
  ) {}

  static async abrirBucketPrivado(): Promise<SupabaseStorage> {
    const origem = process.env.SUPABASE_URL;
    const chave = process.env.SUPABASE_SECRET_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET;
    if (!origem || !chave || !bucket || ['.', '..'].includes(bucket)) {
      throw new Error('Configure SUPABASE_URL, SUPABASE_SECRET_KEY e SUPABASE_STORAGE_BUCKET.');
    }

    const base = new URL('/storage/v1/', origem);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
    if (base.protocol !== 'https:' && !(local && base.protocol === 'http:')) {
      throw new Error('A URL do Supabase deve usar HTTPS.');
    }

    const credenciais: Record<string, string> = { apikey: chave };
    if (chave.split('.').length === 3) {
      credenciais.Authorization = `Bearer ${chave}`;
    }

    const storage = new SupabaseStorage(base, encodeURIComponent(bucket), credenciais);
    const resposta = await storage.requisitar(`bucket/${storage.bucket}`);
    const dados = await resposta.json() as { public?: boolean } | null;
    if (dados?.public !== false) {
      throw new Error('Configure um bucket privado para os anexos.');
    }

    return storage;
  }

  async enviar(chave: string, conteudo: Buffer, tipoMidia: string, substituir = false): Promise<void> {
    const resposta = await this.requisitar(this.rotaObjeto(chave), {
      method: 'POST',
      headers: {
        'Content-Type': tipoMidia,
        'Cache-Control': 'max-age=0',
        'x-upsert': String(substituir),
      },
      body: new Uint8Array(conteudo),
    });
    await resposta.body?.cancel();
  }

  async baixar(chave: string): Promise<Buffer> {
    const resposta = await this.requisitar(this.rotaObjeto(chave));
    return Buffer.from(await resposta.arrayBuffer());
  }

  async remover(chaves: string[]): Promise<void> {
    if (chaves.length === 0) {
      return;
    }

    const resposta = await this.requisitar(`object/${this.bucket}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: chaves }),
    });
    await resposta.body?.cancel();
  }

  private rotaObjeto(chave: string): string {
    const partes = chave.split('/');
    if (partes.some((parte) => !parte || parte === '.' || parte === '..')) {
      throw new Error('Chave de armazenamento inválida.');
    }

    return `object/${this.bucket}/${partes.map(encodeURIComponent).join('/')}`;
  }

  private async requisitar(rota: string, opcoes?: RequestInit): Promise<Response> {
    const resposta = await fetch(new URL(rota, this.base), {
      ...opcoes,
      headers: { ...opcoes?.headers, ...this.credenciais },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
    if (!resposta.ok) {
      await resposta.body?.cancel();
      throw new Error(`Supabase Storage retornou HTTP ${resposta.status}.`);
    }

    return resposta;
  }
}
