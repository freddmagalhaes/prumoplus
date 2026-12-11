// Bloqueio do app por tempo sem uso (M1-07): só no celular e no tablet,
// onde ficam os dados locais. Sem dependências de React Native.

/** Opções de tempo, em minutos, que a pessoa escolhe em "Meus aparelhos". */
export const OPCOES_DE_BLOQUEIO = [1, 5, 15, 30] as const;
export type MinutosDeBloqueio = (typeof OPCOES_DE_BLOQUEIO)[number];
export const BLOQUEIO_PADRAO: MinutosDeBloqueio = 5;

export function lerMinutos(texto: string | null): MinutosDeBloqueio {
  const n = Number(texto);
  return (OPCOES_DE_BLOQUEIO as readonly number[]).includes(n) ? (n as MinutosDeBloqueio) : BLOQUEIO_PADRAO;
}

/**
 * O app fica sem uso enquanto está fechado ou em segundo plano. Sem registro
 * do último uso (app aberto do zero), bloqueia por segurança.
 */
export function precisaBloquear(ultimoUso: number | null, agora: number, minutos: number): boolean {
  if (ultimoUso === null || !Number.isFinite(ultimoUso)) return true;
  if (agora < ultimoUso) return true; // relógio voltou: não confiar
  return agora - ultimoUso >= minutos * 60_000;
}
