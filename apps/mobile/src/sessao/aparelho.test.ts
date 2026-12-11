import { describe, expect, it } from 'vitest';

import { nomeDoCelular, nomeDoNavegador, quandoFoi, sessaoDoToken } from './aparelho';
import { BLOQUEIO_PADRAO, lerMinutos, precisaBloquear } from './bloqueio';

describe('nomeDoNavegador', () => {
  const casos: [string, string][] = [
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Chrome no Windows',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      'Edge no Windows',
    ],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 'Safari no Mac'],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      'Safari no iPhone',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox no Linux'],
    [
      'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
      'Samsung Internet no Android',
    ],
    ['', 'Navegador'],
  ];
  it.each(casos)('%s', (ua, nome) => expect(nomeDoNavegador(ua)).toBe(nome));
});

describe('nomeDoCelular', () => {
  it('modelo e sistema', () => {
    expect(nomeDoCelular('iPhone 15', 'iOS', '18.2')).toBe('iPhone 15 (iOS 18.2)');
    expect(nomeDoCelular(null, 'Android', '14')).toBe('Aparelho (Android 14)');
    expect(nomeDoCelular('Pixel 8', null, null)).toBe('Pixel 8');
  });
});

describe('quandoFoi', () => {
  const T = { nunca: 'nunca', agora: 'agora há pouco', minutos: 'há {n} min', horas: 'há {n} h', data: 'em {data}' };
  const agora = new Date(2026, 11, 11, 15, 0);
  it('tempo relativo e data', () => {
    expect(quandoFoi(new Date(2026, 11, 11, 14, 59).toISOString(), agora, T)).toBe('agora há pouco');
    expect(quandoFoi(new Date(2026, 11, 11, 14, 40).toISOString(), agora, T)).toBe('há 20 min');
    expect(quandoFoi(new Date(2026, 11, 11, 10, 0).toISOString(), agora, T)).toBe('há 5 h');
    expect(quandoFoi(new Date(2026, 11, 9, 10, 0).toISOString(), agora, T)).toBe('em 09/12/2026');
    expect(quandoFoi(null, agora, T)).toBe('nunca');
  });
});

describe('bloqueio', () => {
  it('lê o tempo escolhido, com 5 minutos por padrão', () => {
    expect(lerMinutos('15')).toBe(15);
    expect(lerMinutos('7')).toBe(BLOQUEIO_PADRAO);
    expect(lerMinutos(null)).toBe(5);
  });
  it('bloqueia depois do tempo sem uso', () => {
    const t0 = 1_000_000;
    expect(precisaBloquear(t0, t0 + 4 * 60_000, 5)).toBe(false);
    expect(precisaBloquear(t0, t0 + 5 * 60_000, 5)).toBe(true);
    expect(precisaBloquear(t0, t0 + 59_000, 1)).toBe(false);
  });
  it('bloqueia sem registro de uso ou com relógio voltando', () => {
    expect(precisaBloquear(null, 1, 5)).toBe(true);
    expect(precisaBloquear(2_000_000, 1_000_000, 5)).toBe(true);
    expect(precisaBloquear(Number.NaN, 1, 5)).toBe(true);
  });
});

describe('sessaoDoToken', () => {
  // Token fictício (assinatura falsa): só o conteúdo é lido, para marcar "este aparelho".
  const conteudo = { sub: 'u1', session_id: 'a7000000-0000-0000-0000-000000000001' };
  const base64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  it('lê a sessão do token', () => {
    expect(sessaoDoToken(`x.${base64url(conteudo)}.y`)).toBe('a7000000-0000-0000-0000-000000000001');
  });
  it('sem token, token quebrado ou sem sessão', () => {
    expect(sessaoDoToken(undefined)).toBeNull();
    expect(sessaoDoToken('lixo')).toBeNull();
    expect(sessaoDoToken(`x.${base64url({ sub: 'u1' })}.y`)).toBeNull();
  });
});
