import { BadRequestException } from '@nestjs/common';
import type { CampoFormulario, FormularioTipoDemanda } from '../tipos-demanda/formularios';
import type { PerguntaChecklist } from '../tipos-demanda/tipos-demanda.entity';
import type { RespostaChecklist } from './solicitacoes.entity';

export function validarId(id: string): string {
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) {
    throw new BadRequestException('Identificador inválido.');
  }

  return id;
}

function normalizarData(valor: unknown): string | undefined {
  if (typeof valor !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return undefined;
  }
  const data = new Date(`${valor}T00:00:00Z`);
  return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === valor ? valor : undefined;
}

function normalizarCampo(campo: CampoFormulario, entrada: unknown): string | undefined {
  const valor = typeof entrada === 'string' ? entrada.trim() : entrada;

  switch (campo.tipo) {
    case 'texto':
      return typeof valor === 'string' && valor.length > 0 && !valor.includes('\0')
        && valor.length <= (campo.tamanhoMaximo ?? Infinity) ? valor : undefined;
    case 'cnpj': {
      const cnpj = typeof valor === 'string' ? valor.toUpperCase().replace(/[./-]/g, '') : '';
      return /^[A-Z0-9]{12}\d{2}$/.test(cnpj) ? cnpj : undefined;
    }
    case 'valor': {
      const decimal = typeof valor === 'number' ? String(valor) : valor;
      return typeof decimal === 'string' && /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(decimal)
        ? decimal : undefined;
    }
    case 'data':
      return normalizarData(valor);
  }
}

export function validarFormulario(
  formulario: FormularioTipoDemanda,
  entrada: Record<string, unknown>,
  dataLimite?: string,
) {
  const campos = new Set(formulario.campos.map(({ codigo }) => codigo));
  if (Object.keys(entrada).some((codigo) => !campos.has(codigo))) {
    throw new BadRequestException('O formulário contém campos que não pertencem a esse tipo de demanda.');
  }

  const dados: Record<string, string> = {};
  for (const campo of formulario.campos) {
    const valor = normalizarCampo(campo, entrada[campo.codigo]);
    if (valor === undefined) {
      throw new BadRequestException(`Preencha o campo "${campo.rotulo}" com um valor válido.`);
    }
    dados[campo.codigo] = valor;
  }

  if (dados.vigencia_inicio && dados.vigencia_fim && dados.vigencia_inicio > dados.vigencia_fim) {
    throw new BadRequestException('O fim da vigência deve ser igual ou posterior ao início.');
  }
  if ((formulario.dataLimiteObrigatoria || dataLimite !== undefined) && !normalizarData(dataLimite)) {
    throw new BadRequestException('Informe uma data-limite válida.');
  }

  return dados;
}

export function validarChecklist(
  checklist: PerguntaChecklist[],
  entrada: Record<string, unknown>,
): RespostaChecklist[] {
  const codigos = new Set(checklist.map(({ codigo }) => codigo));
  if (Object.keys(entrada).some((codigo) => !codigos.has(codigo))) {
    throw new BadRequestException('O checklist contém respostas de perguntas desconhecidas.');
  }

  const respostas: RespostaChecklist[] = [];
  for (const pergunta of checklist) {
    const respondeu = Object.hasOwn(entrada, pergunta.codigo);
    const resposta = entrada[pergunta.codigo];
    if (!respondeu && !pergunta.obrigatoria && !pergunta.exigeConfirmacao) {
      continue;
    }
    if (typeof resposta !== 'boolean') {
      throw new BadRequestException(`Responda à pergunta "${pergunta.texto}" com sim ou não.`);
    }
    if (pergunta.exigeConfirmacao && !resposta) {
      throw new BadRequestException(`A pergunta "${pergunta.texto}" exige confirmação.`);
    }
    respostas.push({ ...pergunta, resposta });
  }

  return respostas;
}
