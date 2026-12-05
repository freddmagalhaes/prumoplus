import { describe, expect, it } from 'vitest';

import { PROTOCOLOS, VERSAO_CATALOGO } from './index';

describe('pacote de cálculos', () => {
  it('lista os protocolos implementados, cada um com referência', () => {
    expect(VERSAO_CATALOGO).toBe('0.1.0');
    expect(PROTOCOLOS.map((p) => p.id)).toEqual([
      'imc-oms',
      'pa-sbc-2025',
      'medidas-repetidas-isak',
    ]);
    for (const p of PROTOCOLOS) {
      expect(p.referencias.length).toBeGreaterThan(0);
    }
  });
});
