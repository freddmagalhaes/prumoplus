// No navegador não há banco local (decisão de 09/12/2026): só o aviso.
import { Aviso } from '@/componentes/ui';
import { textos } from '@/i18n';

export function TesteSincronizacao() {
  return <Aviso tipo="aviso">{textos.sincronizacao.soNoAparelho}</Aviso>;
}
