import { describe, expect, it } from 'vitest';

import { PROTOCOLOS, VERSAO_CATALOGO } from './index';

describe('pacote de cálculos', () => {
  it('ainda não tem protocolos antes da aprovação do catálogo', () => {
    expect(PROTOCOLOS).toHaveLength(0);
    expect(VERSAO_CATALOGO).toBe('0.0.0');
  });
});
