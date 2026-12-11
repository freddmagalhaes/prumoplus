// Nome legível do aparelho para a tela "Meus aparelhos" (M1-08).
// Sem dependências de React Native, para ser testado com vitest.

/** "Chrome no Windows", "Safari no iPhone"… a partir do user agent do navegador. */
export function nomeDoNavegador(userAgent: string): string {
  const ua = userAgent || '';
  const navegador = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser\//.test(ua)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS\//.test(ua)
          ? 'Firefox'
          : /Chrome\/|CriOS\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Navegador';
  const sistema = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /CrOS/.test(ua)
          ? 'Chromebook'
          : /Windows/.test(ua)
            ? 'Windows'
            : /Mac OS X|Macintosh/.test(ua)
              ? 'Mac'
              : /Linux/.test(ua)
                ? 'Linux'
                : null;
  return sistema ? `${navegador} no ${sistema}` : navegador;
}

/** "iPhone 15 (iOS 18.2)" a partir dos dados do aparelho. */
export function nomeDoCelular(modelo: string | null, sistema: string | null, versao: string | null): string {
  const base = modelo?.trim() || 'Aparelho';
  const so = [sistema, versao].filter(Boolean).join(' ');
  return so ? `${base} (${so})` : base;
}

export interface TextosDeTempo {
  nunca: string;
  agora: string;
  minutos: string; // com {n}
  horas: string; // com {n}
  data: string; // com {data}
}

/** "agora há pouco", "há 5 min", "há 3 h", "em 10/12/2026" (textos vêm do i18n). */
export function quandoFoi(iso: string | null, agora: Date, t: TextosDeTempo): string {
  if (!iso) return t.nunca;
  const ms = agora.getTime() - new Date(iso).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 2) return t.agora;
  if (min < 60) return t.minutos.replace('{n}', String(min));
  const h = Math.floor(min / 60);
  if (h < 24) return t.horas.replace('{n}', String(h));
  const d = new Date(iso);
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return t.data.replace('{data}', `${dia}/${mes}/${d.getFullYear()}`);
}

/** Sessão do token atual (claim session_id), para marcar "este aparelho". */
export function sessaoDoToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const parte = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(globalThis.atob(parte.padEnd(parte.length + ((4 - (parte.length % 4)) % 4), '=')));
    return typeof json.session_id === 'string' ? json.session_id : null;
  } catch {
    return null;
  }
}
