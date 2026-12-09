import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { lerRetorno } from '@/auth/retorno';
import { Aviso, Botao, Carregando, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

function fragmentoDaUrl(url: string | null): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.hash;
  const indice = url?.indexOf('#') ?? -1;
  return url && indice >= 0 ? url.slice(indice) : '';
}

// Destino dos links de e-mail: link mágico (PKCE), convite (token_hash) ou
// o modelo padrão do Supabase com tokens no fragmento da URL.
export default function RetornoDoLink() {
  const parametros = useLocalSearchParams<{ code?: string; error_code?: string; token_hash?: string; type?: string }>();
  const url = Linking.useURL();
  const router = useRouter();
  const { atualizar } = useAcesso();
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const retorno = lerRetorno(parametros, fragmentoDaUrl(url));
      // No celular o endereço completo chega um instante depois; espera por ele.
      if (retorno.tipo === 'nenhum' && Platform.OS !== 'web' && url === null) return;
      const auth = supabase().auth;
      let falha: unknown = null;
      switch (retorno.tipo) {
        case 'erro':
          return setErro(mensagemDeErro({ code: retorno.codigo }));
        case 'nenhum':
          return setErro(textos.erros.linkExpirado);
        case 'codigo':
          falha = (await auth.exchangeCodeForSession(retorno.codigo)).error;
          break;
        case 'token':
          falha = (await auth.verifyOtp({ token_hash: retorno.tokenHash, type: retorno.otp })).error;
          break;
        case 'sessao':
          falha = (
            await auth.setSession({ access_token: retorno.accessToken, refresh_token: retorno.refreshToken })
          ).error;
          // Tira os tokens da barra de endereço.
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.history.replaceState(null, '', window.location.pathname);
          }
          break;
      }
      if (cancelado) return;
      if (falha) return setErro(mensagemDeErro(falha));
      await atualizar();
      router.replace('/');
    })();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametros.code, parametros.error_code, parametros.token_hash, parametros.type, url]);

  if (!erro) return <Carregando texto={textos.retorno.conferindo} />;
  return (
    <Tela titulo={textos.entrar.titulo}>
      <Aviso tipo="erro">{erro}</Aviso>
      <Botao titulo={textos.retorno.voltar} variante="secundario" onPress={() => router.replace('/entrar')} />
    </Tela>
  );
}
