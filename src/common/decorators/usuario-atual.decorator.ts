import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { RequisicaoAutenticada } from '../guards/autenticacao.guard';

export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext) => {
    const { usuario } = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    if (!usuario) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }

    return usuario;
  },
);
