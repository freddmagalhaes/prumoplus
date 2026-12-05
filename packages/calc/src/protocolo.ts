/** Dados de identificação de um protocolo do catálogo (entregável 3). */
export interface Protocolo {
  /** Identificador estável, igual ao da ficha no catálogo. */
  readonly id: string;
  /** Versão do protocolo; muda quando a fórmula, a tabela ou a regra mudar. */
  readonly versao: string;
  /** Nome exibido ao profissional. */
  readonly nome: string;
  /** Referências bibliográficas completas, mostradas no laudo. */
  readonly referencias: readonly string[];
  /** Regras definidas pelo produto onde a fonte é omissa, registradas como tal. */
  readonly regrasDoApp?: readonly string[];
}

/** Erro de entrada: valor fora do formato aceito pelo protocolo. */
export class EntradaInvalida extends Error {
  constructor(
    readonly protocolo: string,
    readonly campo: string,
    mensagem: string,
  ) {
    super(`${protocolo}: ${campo}: ${mensagem}`);
    this.name = 'EntradaInvalida';
  }
}

export function exigirPositivo(protocolo: string, campo: string, valor: number): void {
  if (!Number.isFinite(valor) || valor <= 0) {
    throw new EntradaInvalida(protocolo, campo, 'deve ser um número positivo');
  }
}
