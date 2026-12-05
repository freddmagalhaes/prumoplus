import { describe, expect, it } from 'vitest';

import { arredondar } from './arredondamento';
import { calcularImc, classificarImc } from './imc-oms';
import { EntradaInvalida } from './protocolo';

// Casos de referência calculados à mão por Frederico Gustavo Magalhães (CREF), 05/12/2026.
describe('imc-oms: casos de referência', () => {
  it('caso 1: 76,38 kg e 1,75 m → 24,9, normal', () => {
    const r = calcularImc(76.38, 1.75);
    expect(r.bruto).toBeCloseTo(24.9404, 4);
    expect(r.exibido).toBe(24.9);
    expect(r.classe).toBe('normal');
  });

  it('caso 2: 72,25 kg e 1,70 m → 25,0 exato na fronteira, sobrepeso', () => {
    const r = calcularImc(72.25, 1.7);
    // O computador dá 25,000000000000004; o valor exibido é 25,0.
    expect(r.exibido).toBe(25);
    expect(r.classe).toBe('sobrepeso');
  });

  it('caso 3: 76,70 kg e 1,60 m → 29,96 exibido como 30,0, obesidade grau I (Q2)', () => {
    const r = calcularImc(76.7, 1.6);
    expect(r.bruto).toBeCloseTo(29.9609, 4);
    expect(r.bruto).toBeLessThan(30);
    expect(r.exibido).toBe(30);
    expect(r.classe).toBe('obesidade-1');
  });
});

describe('imc-oms: cortes da OMS', () => {
  it.each([
    [18.4, 'baixo-peso'],
    [18.5, 'normal'],
    [24.9, 'normal'],
    [25.0, 'sobrepeso'],
    [29.9, 'sobrepeso'],
    [30.0, 'obesidade-1'],
    [34.9, 'obesidade-1'],
    [35.0, 'obesidade-2'],
    [39.9, 'obesidade-2'],
    [40.0, 'obesidade-3'],
  ] as const)('%s → %s', (imc, classe) => {
    expect(classificarImc(imc)).toBe(classe);
  });

  it('registra protocolo e versão no resultado', () => {
    const r = calcularImc(70, 1.75);
    expect(r.protocolo).toBe('imc-oms');
    expect(r.versao).toBe('1.0.0');
  });

  it('recusa entradas que não são números positivos', () => {
    expect(() => calcularImc(0, 1.7)).toThrow(EntradaInvalida);
    expect(() => calcularImc(70, -1)).toThrow(EntradaInvalida);
    expect(() => calcularImc(Number.NaN, 1.7)).toThrow(EntradaInvalida);
  });
});

describe('arredondar', () => {
  it('arredonda metade para cima, como à mão', () => {
    expect(arredondar(24.95, 1)).toBe(25);
    expect(arredondar(1.005, 2)).toBe(1.01);
    expect(arredondar(119.5, 0)).toBe(120);
    expect(arredondar(-2.25, 1)).toBe(-2.3);
  });
});
