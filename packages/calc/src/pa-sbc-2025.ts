import { arredondar } from './arredondamento';
import { EntradaInvalida, exigirPositivo, type Protocolo } from './protocolo';

export const PA_SBC_2025: Protocolo = {
  id: 'pa-sbc-2025',
  versao: '1.0.0',
  nome: 'Pressão arterial de consultório (SBC 2025)',
  referencias: [
    'Brandão AA, Rodrigues CIS, Bortolotto LA, Nadruz W, et al. Diretriz Brasileira de Hipertensão Arterial – 2025. Arq Bras Cardiol. 2025;122(9):e20250624. doi:10.36660/abc.20250624. Quadros 3.1 e 3.2.',
    'Feitosa ADM, et al. Diretrizes Brasileiras de Medidas da Pressão Arterial Dentro e Fora do Consultório – 2023. Arq Bras Cardiol. 2024;121(4):e20240113. doi:10.36660/abc.20240113. Quadro 4.',
  ],
  regrasDoApp: [
    'A média é mostrada e classificada com 1 casa decimal (decisão de 05/12/2026).',
    'Diferença acima de 10 mmHg: a diretriz manda fazer medidas adicionais, mas não diz quais entram na média. O app considera qualquer par de medidas (PAS ou PAD) e o profissional escolhe as 2 medidas usadas; o laudo registra a escolha (decisão de 05/12/2026).',
  ],
};

export type ClassePa =
  | 'normal'
  | 'pre-hipertensao'
  | 'hipertensao-1'
  | 'hipertensao-2'
  | 'hipertensao-3';

const ORDEM: readonly ClassePa[] = [
  'normal',
  'pre-hipertensao',
  'hipertensao-1',
  'hipertensao-2',
  'hipertensao-3',
];

export interface MedidaPa {
  /** Pressão sistólica, mmHg. */
  readonly pas: number;
  /** Pressão diastólica, mmHg. */
  readonly pad: number;
}

function classePas(pas: number): ClassePa {
  if (pas >= 180) return 'hipertensao-3';
  if (pas >= 160) return 'hipertensao-2';
  if (pas >= 140) return 'hipertensao-1';
  if (pas >= 120) return 'pre-hipertensao';
  return 'normal';
}

function classePad(pad: number): ClassePa {
  if (pad >= 110) return 'hipertensao-3';
  if (pad >= 100) return 'hipertensao-2';
  if (pad >= 90) return 'hipertensao-1';
  if (pad >= 80) return 'pre-hipertensao';
  return 'normal';
}

/**
 * Classificação do Quadro 3.2 (a partir de 18 anos). Quando PAS e PAD caem em
 * classes diferentes, vale a mais alta. Recebe os valores já arredondados.
 */
export function classificarPa(pas: number, pad: number): ClassePa {
  const a = ORDEM.indexOf(classePas(pas));
  const b = ORDEM.indexOf(classePad(pad));
  return ORDEM[Math.max(a, b)] as ClassePa;
}

export type ResultadoPa =
  | {
      readonly situacao: 'concluida';
      /** Média da PAS, 1 casa decimal. */
      readonly pas: number;
      /** Média da PAD, 1 casa decimal. */
      readonly pad: number;
      readonly classe: ClassePa;
      /** Posições (a partir de 0) das 2 medidas usadas na média. */
      readonly usadas: readonly [number, number];
      /** true quando as usadas foram marcadas pelo profissional. */
      readonly escolhaDoProfissional: boolean;
      readonly protocolo: typeof PA_SBC_2025.id;
      readonly versao: string;
    }
  | {
      /** Alguma diferença passou de 10 mmHg: fazer medida adicional e escolher. */
      readonly situacao: 'precisa-medidas-adicionais';
      readonly maiorDiferencaMmHg: number;
    };

const LIMITE_DIFERENCA_MMHG = 10;

function maiorDiferenca(medidas: readonly MedidaPa[]): number {
  let maior = 0;
  for (let i = 0; i < medidas.length; i++) {
    for (let j = i + 1; j < medidas.length; j++) {
      const a = medidas[i] as MedidaPa;
      const b = medidas[j] as MedidaPa;
      maior = Math.max(maior, Math.abs(a.pas - b.pas), Math.abs(a.pad - b.pad));
    }
  }
  return maior;
}

/**
 * Três medidas com intervalo de 1 minuto; média das duas últimas.
 *
 * Se houver diferença acima de 10 mmHg, retorna `precisa-medidas-adicionais`
 * até o profissional informar em `escolhidas` as 2 medidas que entram na média.
 */
export function calcularPaConsultorio(
  medidas: readonly MedidaPa[],
  escolhidas?: readonly [number, number],
): ResultadoPa {
  const id = PA_SBC_2025.id;
  if (medidas.length < 3) {
    throw new EntradaInvalida(id, 'medidas', 'são necessárias 3 medidas');
  }
  medidas.forEach((m, i) => {
    exigirPositivo(id, `medidas[${i}].pas`, m.pas);
    exigirPositivo(id, `medidas[${i}].pad`, m.pad);
  });

  let usadas: readonly [number, number];
  if (escolhidas) {
    const [i, j] = escolhidas;
    if (i === j || medidas[i] === undefined || medidas[j] === undefined) {
      throw new EntradaInvalida(id, 'escolhidas', 'devem ser 2 medidas diferentes e existentes');
    }
    usadas = [i, j];
  } else {
    const diferenca = maiorDiferenca(medidas);
    if (medidas.length > 3 || diferenca > LIMITE_DIFERENCA_MMHG) {
      return { situacao: 'precisa-medidas-adicionais', maiorDiferencaMmHg: diferenca };
    }
    usadas = [1, 2];
  }

  const a = medidas[usadas[0]] as MedidaPa;
  const b = medidas[usadas[1]] as MedidaPa;
  const pas = arredondar((a.pas + b.pas) / 2, 1);
  const pad = arredondar((a.pad + b.pad) / 2, 1);
  return {
    situacao: 'concluida',
    pas,
    pad,
    classe: classificarPa(pas, pad),
    usadas,
    escolhaDoProfissional: escolhidas !== undefined,
    protocolo: id,
    versao: PA_SBC_2025.versao,
  };
}
