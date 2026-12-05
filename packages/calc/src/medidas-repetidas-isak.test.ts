import { describe, expect, it } from 'vitest';

import { avaliarMedidasRepetidas } from './medidas-repetidas-isak';
import { EntradaInvalida } from './protocolo';

// Casos de referência calculados à mão por Frederico Gustavo Magalhães (CREF), 05/12/2026.
// Regra aprovada: diferença = |M2 − M1| ÷ M1 × 100.
describe('medidas-repetidas-isak: casos de referência', () => {
  it('dobra 1: 12,0 e 12,5 mm → 4,17%, sem 3ª medida, média 12,25', () => {
    const r = avaliarMedidasRepetidas('dobra', [12.0, 12.5]);
    expect(r).toMatchObject({
      requerTerceiraMedida: false,
      resultado: 12.25,
      agregacao: 'media-de-2',
    });
    expect(r.diferencaPercentual).toBeCloseTo(4.1667, 4);
  });

  it('dobra 2: 18,0 e 19,2 mm → 6,67%, pede 3ª medida', () => {
    const r = avaliarMedidasRepetidas('dobra', [18.0, 19.2]);
    expect(r.requerTerceiraMedida).toBe(true);
    expect(r.diferencaPercentual).toBeCloseTo(6.6667, 4);
  });

  it('dobra 2 com 18,4 mm → mediana 18,4 (a média das 3 daria 18,53)', () => {
    const r = avaliarMedidasRepetidas('dobra', [18.0, 19.2, 18.4]);
    expect(r).toMatchObject({
      requerTerceiraMedida: false,
      resultado: 18.4,
      agregacao: 'mediana-de-3',
    });
  });

  it('perímetro: 80,0 e 80,8 cm → exatamente 1,000%, não passa do limite, média 80,4', () => {
    const r = avaliarMedidasRepetidas('perimetro', [80.0, 80.8]);
    expect(r).toMatchObject({
      requerTerceiraMedida: false,
      resultado: 80.4,
      agregacao: 'media-de-2',
    });
    expect(r.diferencaPercentual).toBe(1);
  });
});

describe('medidas-repetidas-isak: limites', () => {
  it('dobra com exatamente 5% não pede 3ª medida; acima de 5% pede', () => {
    expect(avaliarMedidasRepetidas('dobra', [10.0, 10.5]).requerTerceiraMedida).toBe(false);
    expect(avaliarMedidasRepetidas('dobra', [10.0, 10.6]).requerTerceiraMedida).toBe(true);
  });

  it('perímetro com 0,1 cm acima de 1% pede 3ª medida', () => {
    expect(avaliarMedidasRepetidas('perimetro', [80.0, 80.9]).requerTerceiraMedida).toBe(true);
  });

  it('a diferença é sempre relativa à 1ª medida', () => {
    // 19,0 → 20,0: 1,0 ÷ 19,0 = 5,26% (pede); 20,0 → 19,0: 1,0 ÷ 20,0 = 5,00% (não pede).
    expect(avaliarMedidasRepetidas('dobra', [19.0, 20.0]).requerTerceiraMedida).toBe(true);
    expect(avaliarMedidasRepetidas('dobra', [20.0, 19.0]).requerTerceiraMedida).toBe(false);
  });

  it('recusa quantidade errada, valores não positivos e mais de 1 casa decimal', () => {
    expect(() => avaliarMedidasRepetidas('dobra', [12.0])).toThrow(EntradaInvalida);
    expect(() => avaliarMedidasRepetidas('dobra', [1, 2, 3, 4])).toThrow(EntradaInvalida);
    expect(() => avaliarMedidasRepetidas('dobra', [0, 12])).toThrow(EntradaInvalida);
    expect(() => avaliarMedidasRepetidas('dobra', [12.25, 12.5])).toThrow(EntradaInvalida);
  });
});
