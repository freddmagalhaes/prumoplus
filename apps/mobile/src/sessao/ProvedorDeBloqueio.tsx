// Bloqueio do app no celular e no tablet (M1-07): depois do tempo escolhido
// sem uso (app fechado ou em segundo plano), pede biometria ou o código do
// aparelho. Os dados locais ficam cifrados e a chave só abre com o aparelho
// desbloqueado; este bloqueio protege quem pega o aparelho já desbloqueado.
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Paragrafo, Tela, usePaleta } from '@/componentes/ui';
import { textos } from '@/i18n';
import { configuracaoPresente, supabase } from '@/lib/supabase';

import { BLOQUEIO_PADRAO, lerMinutos, precisaBloquear, type MinutosDeBloqueio } from './bloqueio';
import { guardarMinutos, guardarUltimoUso, lerMinutosGuardados, lerUltimoUso } from './guardar';

interface Bloqueio {
  /** Falso no navegador ou em aparelho sem biometria nem código. */
  disponivel: boolean;
  /** Aparelho sem nenhum bloqueio de tela configurado. */
  semProtecaoNoAparelho: boolean;
  minutos: MinutosDeBloqueio;
  escolher: (minutos: MinutosDeBloqueio) => void;
}

const ContextoDeBloqueio = createContext<Bloqueio>({
  disponivel: false,
  semProtecaoNoAparelho: false,
  minutos: BLOQUEIO_PADRAO,
  escolher: () => undefined,
});

export function useBloqueio(): Bloqueio {
  return useContext(ContextoDeBloqueio);
}

const t = textos.aparelhos;

async function autenticar(): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: t.desbloquearPrompt,
    cancelLabel: t.cancelar,
    disableDeviceFallback: false, // aceita o código do aparelho
  });
  return r.success;
}

function TelaDeBloqueio({ onDesbloquear, onSair }: { onDesbloquear: () => void; onSair: () => void }) {
  const [erro, setErro] = useState(false);
  const pedir = useCallback(async () => {
    if (await autenticar().catch(() => false)) onDesbloquear();
    else setErro(true);
  }, [onDesbloquear]);

  // Pede a biometria assim que a tela aparece.
  useEffect(() => {
    let ativa = true;
    autenticar()
      .catch(() => false)
      .then((ok) => {
        if (!ativa) return;
        if (ok) onDesbloquear();
        else setErro(true);
      });
    return () => {
      ativa = false;
    };
  }, [onDesbloquear]);

  return (
    <Tela titulo={t.bloqueadoTitulo}>
      <Paragrafo secundario>{t.bloqueadoExplicacao}</Paragrafo>
      {erro ? <Aviso tipo="aviso">{t.naoDesbloqueou}</Aviso> : null}
      <Botao titulo={t.desbloquear} onPress={pedir} />
      <Botao titulo={textos.inicio.sair} variante="secundario" onPress={onSair} />
    </Tela>
  );
}

function Cobertura({ children }: { children: ReactNode }) {
  const paleta = usePaleta();
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: paleta.fundo, zIndex: 10 }]}>{children}</View>;
}

const estilos = StyleSheet.create({ app: { flex: 1 } });

export function ProvedorDeBloqueio({ children }: { children: ReactNode }) {
  const { sessao, sair } = useAcesso();
  const temSessao = sessao !== null;
  const [minutos, setMinutos] = useState<MinutosDeBloqueio>(BLOQUEIO_PADRAO);
  const [disponivel, setDisponivel] = useState(false);
  const [semProtecao, setSemProtecao] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);
  const [conferido, setConferido] = useState(false);

  // Configuração guardada e o que o aparelho oferece.
  useEffect(() => {
    let ativo = true;
    Promise.all([lerMinutosGuardados(), LocalAuthentication.getEnrolledLevelAsync(), lerUltimoUso()])
      .then(([guardado, nivel, ultimoUso]) => {
        if (!ativo) return;
        const escolhidos = lerMinutos(guardado);
        const temProtecao = nivel !== LocalAuthentication.SecurityLevel.NONE;
        setMinutos(escolhidos);
        setDisponivel(temProtecao);
        setSemProtecao(!temProtecao);
        // Abertura do zero: bloqueia se passou do tempo desde o último uso.
        setBloqueado(temProtecao && precisaBloquear(ultimoUso, Date.now(), escolhidos));
        setConferido(true);
      })
      .catch(() => ativo && setConferido(true));
    return () => {
      ativo = false;
    };
  }, []);

  // Ao sair do app, guarda o momento; ao voltar, confere o tempo sem uso.
  useEffect(() => {
    const assinatura = AppState.addEventListener('change', (estado) => {
      if (estado === 'background' || estado === 'inactive') {
        guardarUltimoUso(Date.now()).catch(() => undefined);
      } else if (estado === 'active' && disponivel) {
        lerUltimoUso()
          .then((ultimo) => {
            if (precisaBloquear(ultimo, Date.now(), minutos)) setBloqueado(true);
          })
          .catch(() => setBloqueado(true));
      }
    });
    return () => assinatura.remove();
  }, [disponivel, minutos]);

  // Quem acabou de entrar (senha, link ou código) não é bloqueado na hora;
  // ao sair, não há o que bloquear. Sessão restaurada na abertura segue a regra do tempo.
  useEffect(() => {
    if (!configuracaoPresente()) return;
    const { data } = supabase().auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_IN') {
        guardarUltimoUso(Date.now()).catch(() => undefined);
        setBloqueado(false);
      } else if (evento === 'SIGNED_OUT') {
        setBloqueado(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const escolher = useCallback((m: MinutosDeBloqueio) => {
    setMinutos(m);
    guardarMinutos(m).catch(() => undefined);
  }, []);

  const desbloquear = useCallback(() => {
    guardarUltimoUso(Date.now()).catch(() => undefined);
    setBloqueado(false);
  }, []);

  const valor: Bloqueio = { disponivel, semProtecaoNoAparelho: semProtecao, minutos, escolher };

  // Sem sessão não há o que proteger: a tela de entrada aparece normalmente.
  // A tela de bloqueio cobre o app sem desmontá-lo, para não perder o que
  // estava aberto (ex.: uma avaliação em andamento).
  const mostrarBloqueio = temSessao && (bloqueado || !conferido);
  return (
    <ContextoDeBloqueio.Provider value={valor}>
      <View
        style={estilos.app}
        accessibilityElementsHidden={mostrarBloqueio}
        importantForAccessibility={mostrarBloqueio ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {mostrarBloqueio ? (
        <Cobertura>{conferido ? <TelaDeBloqueio onDesbloquear={desbloquear} onSair={sair} /> : null}</Cobertura>
      ) : null}
    </ContextoDeBloqueio.Provider>
  );
}
