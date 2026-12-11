// Mantém o aparelho registrado (M1-08) e cuida da saída forçada:
// - com sessão: registra o aparelho ao entrar, a cada novo token e ao voltar
//   para o app (no máximo a cada 5 minutos); se o aparelho foi encerrado em
//   "Meus aparelhos", apaga os dados locais e sai;
// - sem sessão (saiu, sessão expirada ou encerrada): apaga os dados locais.
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { supabase } from '@/lib/supabase';
import { apagarDadosLocais, desconectarEApagar } from '@/sync/banco';

import { registrarAparelho } from './dados';

const INTERVALO = 5 * 60_000;

export function ControleDeAparelho() {
  const { sessao, configurado, etapa } = useAcesso();
  const token = sessao?.access_token;
  const temSessao = sessao !== null;
  const ultimoRegistro = useRef(0);

  useEffect(() => {
    if (!configurado || etapa === 'carregando' || temSessao) return;
    apagarDadosLocais().catch(() => undefined);
  }, [configurado, etapa, temSessao]);

  const registrar = useCallback(
    async (forcar: boolean) => {
      if (!token) return;
      if (!forcar && Date.now() - ultimoRegistro.current < INTERVALO) return;
      ultimoRegistro.current = Date.now();
      const resultado = await registrarAparelho().catch(() => null);
      if (resultado?.encerrado) {
        await desconectarEApagar().catch(() => undefined);
        // A sessão já não vale no servidor: sai só neste aparelho.
        await supabase().auth.signOut({ scope: 'local' });
      }
    },
    [token],
  );

  useEffect(() => {
    registrar(true);
  }, [registrar]);

  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') registrar(false);
    });
    return () => assinatura.remove();
  }, [registrar]);

  return null;
}
