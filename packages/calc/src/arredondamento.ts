/**
 * Arredonda para `casas` decimais, metade para cima (afastando do zero).
 *
 * Antes de arredondar, o valor é reduzido a 12 algarismos significativos para
 * descartar o resíduo da aritmética de ponto flutuante: 72,25 ÷ 1,70² dá
 * 25,000000000000004 no computador, e 1,005 é guardado como 1,00499999…
 * A regra aprovada (Q2 do catálogo) é classificar pelo valor exibido, então o
 * arredondamento precisa ser o mesmo que a pessoa faria à mão.
 */
export function arredondar(valor: number, casas: number): number {
  if (!Number.isFinite(valor)) return valor;
  const limpo = Number(valor.toPrecision(12));
  const sinal = limpo < 0 ? -1 : 1;
  const absoluto = Math.abs(limpo);
  const deslocado = Math.round(Number(`${absoluto}e${casas}`));
  return sinal * Number(`${deslocado}e-${casas}`);
}
