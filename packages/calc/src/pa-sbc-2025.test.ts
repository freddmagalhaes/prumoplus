import { describe, expect, it } from 'vitest';

import { calcularPaConsultorio, classificarPa, type MedidaPa } from './pa-sbc-2025';
import { EntradaInvalida } from './protocolo';

const m = (pas: number, pad: number): MedidaPa => ({ pas, pad });

// Casos de referência calculados à mão por Frederico Gustavo Magalhães (CREF), 05/12/2026.
// Regra: média da 2ª e da 3ª medida, com 1 casa decimal.
describe('pa-sbc-2025: casos de referência', () => {
  it('caso 1: 119,5/79,5 → normal (não arredonda para 120/80)', () => {
    const r = calcularPaConsultorio([m(118, 78), m(120, 80), m(119, 79)]);
    expect(r).toMatchObject({
      situacao: 'concluida',
      pas: 119.5,
      pad: 79.5,
      classe: 'normal',
      usadas: [1, 2],
      escolhaDoProfissional: false,
    });
  });

  it('caso 2: 140,5/89,0 → estágio 1 (PAS ≥ 140 prevalece sobre PAD em pré)', () => {
    const r = calcularPaConsultorio([m(139, 89), m(140, 88), m(141, 90)]);
    expect(r).toMatchObject({ situacao: 'concluida', pas: 140.5, pad: 89, classe: 'hipertensao-1' });
  });

  it('caso 3: 159,5/99,0 → estágio 1 (a média das 3, 161,3/100, daria estágio 2)', () => {
    const r = calcularPaConsultorio([m(165, 102), m(160, 98), m(159, 100)]);
    expect(r).toMatchObject({ situacao: 'concluida', pas: 159.5, pad: 99, classe: 'hipertensao-1' });
  });
});

describe('pa-sbc-2025: classificação do Quadro 3.2', () => {
  it.each([
    [119.5, 79.5, 'normal'],
    [120, 70, 'pre-hipertensao'],
    [110, 80, 'pre-hipertensao'],
    [139.5, 89.5, 'pre-hipertensao'],
    [140, 80, 'hipertensao-1'],
    [130, 90, 'hipertensao-1'],
    [160, 85, 'hipertensao-2'],
    [150, 100, 'hipertensao-2'],
    [180, 70, 'hipertensao-3'],
    [120, 110, 'hipertensao-3'],
  ] as const)('%s/%s → %s', (pas, pad, classe) => {
    expect(classificarPa(pas, pad)).toBe(classe);
  });
});

describe('pa-sbc-2025: diferença acima de 10 mmHg (regra do app)', () => {
  it('pede medidas adicionais e não classifica sem a escolha do profissional', () => {
    const r = calcularPaConsultorio([m(150, 90), m(138, 86), m(136, 85)]);
    expect(r).toEqual({ situacao: 'precisa-medidas-adicionais', maiorDiferencaMmHg: 14 });
  });

  it('exatamente 10 mmHg não pede medidas adicionais', () => {
    const r = calcularPaConsultorio([m(140, 90), m(130, 85), m(132, 84)]);
    expect(r.situacao).toBe('concluida');
  });

  it('com mais de 3 medidas, só calcula com a escolha do profissional', () => {
    const medidas = [m(150, 90), m(138, 86), m(136, 85), m(135, 84)];
    expect(calcularPaConsultorio(medidas).situacao).toBe('precisa-medidas-adicionais');
    const r = calcularPaConsultorio(medidas, [2, 3]);
    expect(r).toMatchObject({
      situacao: 'concluida',
      pas: 135.5,
      pad: 84.5,
      classe: 'pre-hipertensao',
      usadas: [2, 3],
      escolhaDoProfissional: true,
    });
  });

  it('recusa escolha inválida e menos de 3 medidas', () => {
    const medidas = [m(120, 80), m(121, 81), m(122, 82)];
    expect(() => calcularPaConsultorio(medidas, [1, 1])).toThrow(EntradaInvalida);
    expect(() => calcularPaConsultorio(medidas, [1, 5])).toThrow(EntradaInvalida);
    expect(() => calcularPaConsultorio(medidas.slice(0, 2))).toThrow(EntradaInvalida);
  });
});
