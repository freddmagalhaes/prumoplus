// Tema do app: o usuário escolhe claro, escuro ou igual ao aparelho.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { ESCOLHA_PADRAO, escolhaValida, esquemaEfetivo, type EscolhaDeTema, type Esquema } from './escolha';
import { gravarEscolha, lerEscolha } from './guardar';

interface Tema {
  escolha: EscolhaDeTema;
  esquema: Esquema;
  escolher: (escolha: EscolhaDeTema) => void;
}

const ContextoDeTema = createContext<Tema>({
  escolha: ESCOLHA_PADRAO,
  esquema: 'light',
  escolher: () => undefined,
});

export function ProvedorDeTema({ children }: { children: ReactNode }) {
  const doAparelho = useColorScheme();
  const [escolha, setEscolha] = useState<EscolhaDeTema>(ESCOLHA_PADRAO);

  useEffect(() => {
    lerEscolha()
      .then((salva) => setEscolha(escolhaValida(salva)))
      .catch(() => undefined);
  }, []);

  const escolher = useCallback((nova: EscolhaDeTema) => {
    setEscolha(nova);
    gravarEscolha(nova).catch(() => undefined);
  }, []);

  const valor = useMemo<Tema>(
    () => ({ escolha, esquema: esquemaEfetivo(escolha, doAparelho), escolher }),
    [escolha, doAparelho, escolher],
  );

  return <ContextoDeTema.Provider value={valor}>{children}</ContextoDeTema.Provider>;
}

export function useTema(): Tema {
  return useContext(ContextoDeTema);
}
