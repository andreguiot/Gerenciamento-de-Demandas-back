import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import type { UsuarioAutenticado } from '../../modules/auth/auth.entity';
import { AuthService } from '../../modules/auth/auth.service';

export interface RequisicaoAutenticada extends IncomingMessage {
  usuario?: UsuarioAutenticado;
}

@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const requisicao = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    const token = /^Bearer (\S+)$/i.exec(requisicao.headers.authorization ?? '')?.[1];

    if (!token) {
      throw new UnauthorizedException('Informe um token Bearer.');
    }

    requisicao.usuario = await this.auth.autenticarToken(token);
    return true;
  }
}
