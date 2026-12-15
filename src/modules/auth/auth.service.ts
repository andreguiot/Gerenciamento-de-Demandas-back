import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Usuario, UsuarioAutenticado } from './auth.entity';
import { AuthRepository } from './auth.repository';
import { LoginDto } from './dto/login.dto';
import { verificarSenha } from './password';

export const JWT_EXPIRACAO_SEGUNDOS = 3600;

export interface Sessao {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  usuario: UsuarioAutenticado;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<Sessao> {
    const credencial = await this.repository.buscarCredencial(dto.email);
    const senhaValida = await verificarSenha(dto.senha, credencial?.senha_hash);
    if (!credencial || !senhaValida) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const usuario = await this.carregarAtribuicoes(credencial);
    const accessToken = await this.jwt.signAsync({ sub: usuario.id });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: JWT_EXPIRACAO_SEGUNDOS,
      usuario,
    };
  }

  async autenticarToken(token: string): Promise<UsuarioAutenticado> {
    let identificador: unknown;

    try {
      const payload = await this.jwt.verifyAsync<{ sub?: unknown }>(token);
      identificador = payload.sub;
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }

    if (typeof identificador !== 'string' || !/^[1-9]\d*$/.test(identificador)) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }

    const usuario = await this.repository.buscarUsuarioAtivo(identificador);
    if (!usuario) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }

    return this.carregarAtribuicoes(usuario);
  }

  private async carregarAtribuicoes({ id, nome, email }: Usuario): Promise<UsuarioAutenticado> {
    const atribuicoes = await this.repository.listarAtribuicoesAtivas(id);

    return { id, nome, email, atribuicoes };
  }
}
