// Regras da marca da academia nos laudos (M1-02).
// Sem dependências de React Native, para ser testado com vitest.
//
// Contraste: razão de contraste e luminância relativa da WCAG 2.2
// (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio e
// https://www.w3.org/TR/WCAG22/#dfn-relative-luminance). O critério 1.4.3
// (nível AA) pede no mínimo 4,5:1 para texto comum; a cor do laudo é usada em
// títulos e textos sobre fundo branco.

export const CONTRASTE_MINIMO = 4.5;
export const LIMITE_DO_LOGO = 2 * 1024 * 1024; // 2 MB
export const BRANCO = '#FFFFFF';
/** Cor do laudo sem marca da academia: o índigo de foco do PrumoPlus (entregável 5). */
export const COR_PADRAO_DO_LAUDO = '#1E1B4B';

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Aceita "1f4e79", "#1f4e79" ou "#1F4E79" e devolve "#1F4E79"; senão, null. */
export function lerCor(texto: string): string | null {
  const t = texto.trim();
  const comCerquilha = t.startsWith('#') ? t : `#${t}`;
  return HEX.test(comCerquilha) ? comCerquilha.toUpperCase() : null;
}

function canal(valor8bits: number): number {
  const c = valor8bits / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminância relativa (WCAG 2.2) de uma cor #RRGGBB. */
export function luminancia(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Razão de contraste (WCAG 2.2) entre duas cores, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [clara, escura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (clara + 0.05) / (escura + 0.05);
}

/** Contraste arredondado para baixo com uma casa, como mostrado na tela (ex.: 4,4 e não 4,5). */
export function contrasteParaExibir(razao: number): string {
  return (Math.floor(razao * 10) / 10).toFixed(1).replace('.', ',');
}

export function validarCor(texto: string): { valida: true; cor: string; razao: number } | { valida: false; erro: 'corInvalida' | 'contrasteBaixo'; razao?: number } {
  const cor = lerCor(texto);
  if (!cor) return { valida: false, erro: 'corInvalida' };
  const razao = contraste(cor, BRANCO);
  if (razao < CONTRASTE_MINIMO) return { valida: false, erro: 'contrasteBaixo', razao };
  return { valida: true, cor, razao };
}

export type TipoDeLogo = 'png' | 'svg';
export type ErroDoLogo = 'formato' | 'grande' | 'vazio' | 'svgInseguro';

/** Tipo do arquivo pelo tipo MIME ou, na falta, pela extensão do nome. */
export function tipoDoLogo(nome: string, mime: string | null | undefined): TipoDeLogo | null {
  const m = (mime ?? '').toLowerCase();
  if (m === 'image/png') return 'png';
  if (m === 'image/svg+xml') return 'svg';
  if (m && m !== 'application/octet-stream') return null;
  const ext = nome.toLowerCase().split('.').pop();
  return ext === 'png' ? 'png' : ext === 'svg' ? 'svg' : null;
}

/** Assinatura dos arquivos PNG (8 bytes iniciais). */
const ASSINATURA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * SVG pode conter código. O logo só é mostrado como imagem, mas por precaução
 * recusamos scripts, eventos (onload=…), links javascript:, conteúdo HTML
 * embutido e referências a arquivos externos.
 */
export function svgSeguro(texto: string): boolean {
  if (!/<svg[\s>]/i.test(texto)) return false;
  const proibidos = [
    /<script/i,
    /<foreignObject/i,
    /\son[a-z]+\s*=/i,
    /javascript:/i,
    /<!ENTITY/i,
    /(?:xlink:)?href\s*=\s*["']\s*(?!#|data:image\/)/i,
  ];
  return !proibidos.some((r) => r.test(texto));
}

export function validarLogo(arquivo: {
  nome: string;
  mime?: string | null;
  bytes: Uint8Array;
}): { valido: true; tipo: TipoDeLogo; mime: string } | { valido: false; erro: ErroDoLogo } {
  const tipo = tipoDoLogo(arquivo.nome, arquivo.mime);
  if (!tipo) return { valido: false, erro: 'formato' };
  if (arquivo.bytes.length === 0) return { valido: false, erro: 'vazio' };
  if (arquivo.bytes.length > LIMITE_DO_LOGO) return { valido: false, erro: 'grande' };
  if (tipo === 'png') {
    const ok = ASSINATURA_PNG.every((b, i) => arquivo.bytes[i] === b);
    if (!ok) return { valido: false, erro: 'formato' };
    return { valido: true, tipo, mime: 'image/png' };
  }
  const texto = new TextDecoder('utf-8').decode(arquivo.bytes);
  if (!svgSeguro(texto)) return { valido: false, erro: 'svgInseguro' };
  return { valido: true, tipo, mime: 'image/svg+xml' };
}

/** Caminho do arquivo no Storage: sempre novo, nunca sobrescreve o anterior. */
export function caminhoDoLogo(organizacaoId: string, tipo: TipoDeLogo, agora: number): string {
  return `${organizacaoId}/logo-${agora}.${tipo}`;
}
