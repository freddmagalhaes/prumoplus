// No navegador não há dados locais (decisão de 09/12/2026): sem bloqueio por biometria.
import { createContext, useContext, type ReactNode } from 'react';

import { BLOQUEIO_PADRAO, type MinutosDeBloqueio } from './bloqueio';

interface Bloqueio {
  disponivel: boolean;
  semProtecaoNoAparelho: boolean;
  minutos: MinutosDeBloqueio;
  escolher: (minutos: MinutosDeBloqueio) => void;
}

const valor: Bloqueio = { disponivel: false, semProtecaoNoAparelho: false, minutos: BLOQUEIO_PADRAO, escolher: () => undefined };
const ContextoDeBloqueio = createContext<Bloqueio>(valor);

export function useBloqueio(): Bloqueio {
  return useContext(ContextoDeBloqueio);
}

export function ProvedorDeBloqueio({ children }: { children: ReactNode }) {
  return <ContextoDeBloqueio.Provider value={valor}>{children}</ContextoDeBloqueio.Provider>;
}
