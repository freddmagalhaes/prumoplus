import { describe, expect, it } from 'vitest';

import {
  caminhoDoLogo,
  contraste,
  contrasteParaExibir,
  lerCor,
  LIMITE_DO_LOGO,
  luminancia,
  svgSeguro,
  tipoDoLogo,
  validarCor,
  validarLogo,
} from './marca';

const texto = (s: string) => new TextEncoder().encode(s);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

describe('cor do laudo', () => {
  it('lê hexadecimal com ou sem cerquilha', () => {
    expect(lerCor('1f4e79')).toBe('#1F4E79');
    expect(lerCor(' #1f4e79 ')).toBe('#1F4E79');
    expect(lerCor('#1F4E7')).toBeNull();
    expect(lerCor('azul')).toBeNull();
    expect(lerCor('#GGGGGG')).toBeNull();
  });

  // Valores de referência conferidos à mão pela fórmula da WCAG 2.2.
  it('luminância relativa', () => {
    expect(luminancia('#FFFFFF')).toBeCloseTo(1, 10);
    expect(luminancia('#000000')).toBe(0);
    // vermelho puro: 0,2126
    expect(luminancia('#FF0000')).toBeCloseTo(0.2126, 10);
    // cinza #777777: canal 119/255 = 0,46667 → ((0,46667+0,055)/1,055)^2,4 = 0,18447
    expect(luminancia('#777777')).toBeCloseTo(0.18447, 4);
  });

  it('razão de contraste', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 10);
    expect(contraste('#FFFFFF', '#000000')).toBeCloseTo(21, 10);
    expect(contraste('#FFFFFF', '#FFFFFF')).toBe(1);
    // #777777 sobre branco: 1,05 / 0,23447 = 4,478 → abaixo de 4,5
    expect(contraste('#777777', '#FFFFFF')).toBeCloseTo(4.478, 2);
    // #767676 sobre branco: 4,54 → o cinza mais claro que passa
    expect(contraste('#767676', '#FFFFFF')).toBeCloseTo(4.542, 2);
  });

  it('mostra o contraste sem arredondar para cima', () => {
    expect(contrasteParaExibir(4.478)).toBe('4,4');
    expect(contrasteParaExibir(21)).toBe('21,0');
  });

  it('aceita só cor com contraste de pelo menos 4,5:1 sobre branco', () => {
    expect(validarCor('#767676')).toMatchObject({ valida: true, cor: '#767676' });
    expect(validarCor('#777777')).toMatchObject({ valida: false, erro: 'contrasteBaixo' });
    expect(validarCor('#FFFF00')).toMatchObject({ valida: false, erro: 'contrasteBaixo' });
    expect(validarCor('xyz')).toEqual({ valida: false, erro: 'corInvalida' });
  });
});

describe('logo', () => {
  it('reconhece o tipo pelo MIME ou pela extensão', () => {
    expect(tipoDoLogo('a.png', 'image/png')).toBe('png');
    expect(tipoDoLogo('a.SVG', null)).toBe('svg');
    expect(tipoDoLogo('a.png', 'application/octet-stream')).toBe('png');
    expect(tipoDoLogo('a.jpg', 'image/jpeg')).toBeNull();
    expect(tipoDoLogo('a.png', 'image/jpeg')).toBeNull();
  });

  it('aceita PNG de verdade até 2 MB', () => {
    expect(validarLogo({ nome: 'logo.png', mime: 'image/png', bytes: PNG })).toEqual({ valido: true, tipo: 'png', mime: 'image/png' });
    const grande = new Uint8Array(LIMITE_DO_LOGO + 1);
    grande.set(PNG);
    expect(validarLogo({ nome: 'logo.png', mime: 'image/png', bytes: grande })).toEqual({ valido: false, erro: 'grande' });
    const noLimite = new Uint8Array(LIMITE_DO_LOGO);
    noLimite.set(PNG);
    expect(validarLogo({ nome: 'logo.png', bytes: noLimite })).toMatchObject({ valido: true });
  });

  it('recusa arquivo vazio, outro formato ou PNG falso', () => {
    expect(validarLogo({ nome: 'logo.png', bytes: new Uint8Array() })).toEqual({ valido: false, erro: 'vazio' });
    expect(validarLogo({ nome: 'logo.jpg', mime: 'image/jpeg', bytes: PNG })).toEqual({ valido: false, erro: 'formato' });
    expect(validarLogo({ nome: 'logo.png', bytes: texto('<svg></svg>') })).toEqual({ valido: false, erro: 'formato' });
  });

  it('aceita SVG simples', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#1F4E79"/><use href="#a"/></svg>';
    expect(svgSeguro(svg)).toBe(true);
    expect(validarLogo({ nome: 'logo.svg', mime: 'image/svg+xml', bytes: texto(svg) })).toEqual({
      valido: true,
      tipo: 'svg',
      mime: 'image/svg+xml',
    });
  });

  it('recusa SVG com código ou referências externas', () => {
    const ruins = [
      '<svg><script>alert(1)</script></svg>',
      '<svg onload="alert(1)"></svg>',
      '<svg><a href="javascript:alert(1)">x</a></svg>',
      '<svg><foreignObject><div/></foreignObject></svg>',
      '<svg><image href="https://exemplo.test/x.png"/></svg>',
      '<svg><image xlink:href="file:///etc/passwd"/></svg>',
      '<!DOCTYPE svg [<!ENTITY x "y">]><svg></svg>',
      'não é svg',
    ];
    for (const svg of ruins) expect(svgSeguro(svg), svg).toBe(false);
  });

  it('caminho novo a cada envio, na pasta da academia', () => {
    expect(caminhoDoLogo('09600000-0000-0000-0000-00000000000a', 'png', 1765000000000)).toBe(
      '09600000-0000-0000-0000-00000000000a/logo-1765000000000.png',
    );
  });
});
