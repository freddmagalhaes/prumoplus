import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Carregando, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

// Destino do link mágico (fluxo PKCE): troca o código da URL por uma sessão.
export default function RetornoDoLink() {
  const parametros = useLocalSearchParams<{ code?: string; error_code?: string }>();
  const router = useRouter();
  const { atualizar } = useAcesso();
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      if (parametros.error_code) return setErro(mensagemDeErro({ code: parametros.error_code }));
      if (!parametros.code) return setErro(textos.erros.linkExpirado);
      const { error } = await supabase().auth.exchangeCodeForSession(parametros.code);
      if (cancelado) return;
      if (error) return setErro(mensagemDeErro(error));
      await atualizar();
      router.replace('/');
    })();
    return () => {
      cancelado = true;
    };
  }, [parametros.code, parametros.error_code, atualizar, router]);

  if (!erro) return <Carregando texto={textos.retorno.conferindo} />;
  return (
    <Tela titulo={textos.entrar.titulo}>
      <Aviso tipo="erro">{erro}</Aviso>
      <Botao titulo={textos.retorno.voltar} variante="secundario" onPress={() => router.replace('/entrar')} />
    </Tela>
  );
}
