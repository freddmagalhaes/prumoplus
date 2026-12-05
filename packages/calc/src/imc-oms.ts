import { arredondar } from './arredondamento';
import { exigirPositivo, type Protocolo } from './protocolo';

export const IMC_OMS: Protocolo = {
  id: 'imc-oms',
  versao: '1.0.0',
  nome: 'Índice de massa corporal (OMS, adultos)',
  referencias: [
    'World Health Organization. Obesity: preventing and managing the global epidemic. Report of a WHO Consultation. WHO Technical Report Series 894. Geneva: WHO; 2000.',
  ],
};

export type ClasseImc =
  | 'baixo-peso'
  | 'normal'
  | 'sobrepeso'
  | 'obesidade-1'
  | 'obesidade-2'
  | 'obesidade-3';

export interface ResultadoImc {
  /** Valor sem arredondamento, em kg/m². Guardado para auditoria. */
  readonly bruto: number;
  /** Valor exibido, com 1 casa decimal. É ele que define a classe (Q2). */
  readonly exibido: number;
  readonly classe: ClasseImc;
  readonly protocolo: typeof IMC_OMS.id;
  readonly versao: string;
}

/** Classe pelos cortes da OMS, aplicados ao valor já arredondado. */
export function classificarImc(imcExibido: number): ClasseImc {
  if (imcExibido < 18.5) return 'baixo-peso';
  if (imcExibido < 25) return 'normal';
  if (imcExibido < 30) return 'sobrepeso';
  if (imcExibido < 35) return 'obesidade-1';
  if (imcExibido < 40) return 'obesidade-2';
  return 'obesidade-3';
}

/** IMC = massa (kg) ÷ estatura (m)². */
export function calcularImc(massaKg: number, estaturaM: number): ResultadoImc {
  exigirPositivo(IMC_OMS.id, 'massaKg', massaKg);
  exigirPositivo(IMC_OMS.id, 'estaturaM', estaturaM);
  const bruto = massaKg / (estaturaM * estaturaM);
  const exibido = arredondar(bruto, 1);
  return {
    bruto,
    exibido,
    classe: classificarImc(exibido),
    protocolo: IMC_OMS.id,
    versao: IMC_OMS.versao,
  };
}
