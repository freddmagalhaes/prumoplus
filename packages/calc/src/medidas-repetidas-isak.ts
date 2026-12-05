import { EntradaInvalida, exigirPositivo, type Protocolo } from './protocolo';

export const MEDIDAS_REPETIDAS_ISAK: Protocolo = {
  id: 'medidas-repetidas-isak',
  versao: '1.0.0',
  nome: 'Medidas repetidas (critério ISAK)',
  referencias: [
    'Stewart A, Marfell-Jones M, Olds T, de Ridder H. International Standards for Anthropometric Assessment. Lower Hutt: International Society for the Advancement of Kinanthropometry (ISAK); 2011.',
    'Owen JA. Relative reliability of anthropometric measurements. J Hum Kinet. 2018;62:177–184.',
  ],
};

/** dobra: dobras cutâneas (mm); perimetro: demais medidas (cm). */
export type TipoMedida = 'dobra' | 'perimetro';

/** Diferença máxima entre M1 e M2, em % de M1, antes de pedir a 3ª medida. */
const LIMITE_PERCENTUAL: Record<TipoMedida, number> = { dobra: 5, perimetro: 1 };

export type ResultadoMedidasRepetidas =
  | { readonly requerTerceiraMedida: true; readonly diferencaPercentual: number }
  | {
      readonly requerTerceiraMedida: false;
      readonly diferencaPercentual: number;
      /** Média de M1 e M2 ou, com 3 medidas, mediana das 3. */
      readonly resultado: number;
      readonly agregacao: 'media-de-2' | 'mediana-de-3';
      readonly protocolo: typeof MEDIDAS_REPETIDAS_ISAK.id;
      readonly versao: string;
    };

/**
 * Converte para décimos inteiros (12,5 mm → 125). As medidas têm resolução de
 * 0,1; trabalhar com inteiros torna a comparação com o limite exata, sem o
 * resíduo de ponto flutuante (80,8 − 80,0 = 0,7999… no computador).
 */
function emDecimos(id: string, campo: string, valor: number): number {
  exigirPositivo(id, campo, valor);
  const decimos = Math.round(valor * 10);
  if (Math.abs(valor * 10 - decimos) > 1e-6) {
    throw new EntradaInvalida(id, campo, 'use no máximo 1 casa decimal');
  }
  return decimos;
}

/**
 * Diferença = |M2 − M1| ÷ M1 × 100. Acima do limite (5% dobras, 1% demais),
 * pede a 3ª medida e o resultado é a mediana das 3; senão, a média das 2.
 */
export function avaliarMedidasRepetidas(
  tipo: TipoMedida,
  medidas: readonly number[],
): ResultadoMedidasRepetidas {
  const id = MEDIDAS_REPETIDAS_ISAK.id;
  if (medidas.length < 2 || medidas.length > 3) {
    throw new EntradaInvalida(id, 'medidas', 'informe 2 ou 3 medidas');
  }
  const d = medidas.map((v, i) => emDecimos(id, `medidas[${i}]`, v));
  const [m1, m2] = d as [number, number];
  const diferenca = Math.abs(m2 - m1);
  const diferencaPercentual = (diferenca / m1) * 100;
  // Comparação em inteiros: diferença × 100 > limite × M1.
  const passouDoLimite = diferenca * 100 > LIMITE_PERCENTUAL[tipo] * m1;

  if (!passouDoLimite) {
    return {
      requerTerceiraMedida: false,
      diferencaPercentual,
      resultado: (m1 + m2) / 20,
      agregacao: 'media-de-2',
      protocolo: id,
      versao: MEDIDAS_REPETIDAS_ISAK.versao,
    };
  }
  const m3 = d[2];
  if (m3 === undefined) {
    return { requerTerceiraMedida: true, diferencaPercentual };
  }
  const ordenadas = [m1, m2, m3].sort((a, b) => a - b);
  return {
    requerTerceiraMedida: false,
    diferencaPercentual,
    resultado: (ordenadas[1] as number) / 10,
    agregacao: 'mediana-de-3',
    protocolo: id,
    versao: MEDIDAS_REPETIDAS_ISAK.versao,
  };
}
