import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Alternador, Aviso, Botao, Carregando, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { quandoFoi, sessaoDoToken } from '@/sessao/aparelho';
import { OPCOES_DE_BLOQUEIO, type MinutosDeBloqueio } from '@/sessao/bloqueio';
import { encerrarAparelho, encerrarOutrosAparelhos, listarAparelhos, type Aparelho } from '@/sessao/dados';
import { useBloqueio } from '@/sessao/ProvedorDeBloqueio';
import { sincronizacaoDisponivel } from '@/sync/banco';

const t = textos.aparelhos;

// Meus aparelhos (M1-08) e bloqueio do app (M1-07).
export default function MeusAparelhos() {
  const router = useRouter();
  const { sessao } = useAcesso();
  const bloqueio = useBloqueio();
  const minhaSessao = sessaoDoToken(sessao?.access_token);
  const [aparelhos, setAparelhos] = useState<Aparelho[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [retorno, setRetorno] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(() => {
    let ativo = true;
    listarAparelhos()
      .then((lista) => ativo && setAparelhos(lista))
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => {
      ativo = false;
    };
  }, []);

  useFocusEffect(carregar);

  async function encerrar(a: Aparelho) {
    if (confirmando !== a.id) return setConfirmando(a.id);
    setConfirmando(null);
    setRetorno(null);
    setOcupado(a.id);
    try {
      await encerrarAparelho(a.id);
      setRetorno(t.encerrado);
      carregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(null);
    }
  }

  async function encerrarOutros() {
    if (confirmando !== 'outros') return setConfirmando('outros');
    setConfirmando(null);
    setRetorno(null);
    setOcupado('outros');
    try {
      const n = await encerrarOutrosAparelhos();
      setRetorno(t.outrosEncerrados.replace('{n}', String(n)));
      carregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(null);
    }
  }

  if (!aparelhos && !erro) return <Carregando texto={textos.app.carregando} />;

  const agora = new Date();
  const outros = (aparelhos ?? []).filter((a) => a.sessaoId !== minhaSessao);
  return (
    <Tela titulo={t.titulo}>
      <Paragrafo secundario>{t.explicacao}</Paragrafo>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {(aparelhos ?? []).map((a) => {
        const este = a.sessaoId !== null && a.sessaoId === minhaSessao;
        return (
          <View key={a.id} style={estilos.aparelho}>
            <Aviso tipo={este ? 'sucesso' : 'aviso'}>
              {`${a.nome}${este ? ` · ${t.esteAparelho}` : ''}\n${t.ultimoAcesso.replace('{quando}', quandoFoi(a.ultimoAcesso, agora, t.tempo))}`}
            </Aviso>
            {!este ? (
              <>
                {confirmando === a.id ? <Aviso tipo="aviso">{t.confirmarEncerrar.replace('{nome}', a.nome)}</Aviso> : null}
                <Botao variante="secundario" titulo={t.encerrar} ocupado={ocupado === a.id} onPress={() => encerrar(a)} />
              </>
            ) : null}
          </View>
        );
      })}
      {outros.length > 1 ? (
        <>
          {confirmando === 'outros' ? <Aviso tipo="aviso">{t.confirmarEncerrarOutros}</Aviso> : null}
          <Botao variante="secundario" titulo={t.encerrarOutros} ocupado={ocupado === 'outros'} onPress={encerrarOutros} />
        </>
      ) : null}
      {aparelhos && outros.length === 0 ? <Paragrafo secundario>{t.nenhumOutro}</Paragrafo> : null}
      {retorno ? <Aviso tipo="sucesso">{retorno}</Aviso> : null}

      <Paragrafo>{t.bloqueioTitulo}</Paragrafo>
      {!sincronizacaoDisponivel ? (
        <Paragrafo secundario>{t.bloqueioSoNoCelular}</Paragrafo>
      ) : bloqueio.semProtecaoNoAparelho ? (
        <Aviso tipo="aviso">{t.semProtecao}</Aviso>
      ) : (
        <>
          <Paragrafo secundario>{t.bloqueioExplicacao}</Paragrafo>
          <Paragrafo>{t.bloquearApos}</Paragrafo>
          <Alternador<string>
            opcoes={OPCOES_DE_BLOQUEIO.map((m) => ({ valor: String(m), rotulo: t.minutos.replace('{n}', String(m)) }))}
            valor={String(bloqueio.minutos)}
            onChange={(v) => bloqueio.escolher(Number(v) as MinutosDeBloqueio)}
          />
        </>
      )}

      <Botao titulo={t.voltar} variante="secundario" onPress={() => router.replace('/')} />
    </Tela>
  );
}

const estilos = StyleSheet.create({ aparelho: { gap: 8 } });
