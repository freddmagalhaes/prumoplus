import { describe, expect, it } from 'vitest';

import { escolhaValida, esquemaEfetivo } from './escolha';

describe('esquemaEfetivo', () => {
  it('claro e escuro ignoram o aparelho', () => {
    expect(esquemaEfetivo('claro', 'dark')).toBe('light');
    expect(esquemaEfetivo('escuro', 'light')).toBe('dark');
  });

  it('igual ao aparelho segue o aparelho', () => {
    expect(esquemaEfetivo('sistema', 'dark')).toBe('dark');
    expect(esquemaEfetivo('sistema', 'light')).toBe('light');
  });

  it('sem informação do aparelho, usa o claro', () => {
    expect(esquemaEfetivo('sistema', null)).toBe('light');
    expect(esquemaEfetivo('sistema', 'unspecified')).toBe('light');
  });
});

describe('escolhaValida', () => {
  it('aceita só as três escolhas e cai em "sistema" no resto', () => {
    expect(escolhaValida('escuro')).toBe('escuro');
    expect(escolhaValida('claro')).toBe('claro');
    expect(escolhaValida('azul')).toBe('sistema');
    expect(escolhaValida(null)).toBe('sistema');
  });
});
