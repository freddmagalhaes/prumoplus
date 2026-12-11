import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { alterarAtividadeDoMembro, ErroDeConvite, listarPapeisDaEquipe, reenviarConvite } from '@/admin/dados';
import { agruparEquipe, type MembroDaEquipe } from '@/admin/equipe';
import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Carregando, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

const t = textos.admin;
const nomeDoPapel: Record<string, string> = textos.inicio.papeis;

function descricao(m: MembroDaEquipe): string {
  if (!m.ativo) return t.inativo;
  const partes = [m.papeis.map((p) => nomeDoPapel[p] ?? p).join(', ')];
  partes.push(m.unidades.length > 0 ? m.unidades.join(', ') : t.todasAsUnidades);
  partes.push(m.cref ? t.crefRotulo.replace('{cref}', m.cref) : m.aguardandoCref ? t.aguardandoCref : '');
  return partes.filter(Boolean).join(' · ');
}

// Equipe da academia (M1-03): quem tem acesso, convite e desativação.
export default function Equipe() {
  const router = useRouter();
  const academiaId = useAcademiaAdministrada();
  const { sessao } = useAcesso();
  const [membros, setMembros] = useState<MembroDaEquipe[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [retorno, setRetorno] = useState<{ usuarioId: string; tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  const carregar = useCallback(() => {
    if (!academiaId) return () => undefined;
    let ativo = true;
    listarPapeisDaEquipe(academiaId)
      .then(({ linhas, crefs }) => ativo && setMembros(agruparEquipe(linhas, crefs)))
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => {
      ativo = false;
    };
  }, [academiaId]);

  useFocusEffect(carregar);

  async function alternar(membro: MembroDaEquipe) {
    if (!academiaId) return;
    // Desativar pede um segundo toque; reativar não.
    if (membro.ativo && confirmando !== membro.usuarioId) return setConfirmando(membro.usuarioId);
    setConfirmando(null);
    setRetorno(null);
    setOcupado(membro.usuarioId);
    try {
      await alterarAtividadeDoMembro(academiaId, membro.usuarioId, !membro.ativo);
      carregar();
    } catch (e) {
      setRetorno({ usuarioId: membro.usuarioId, tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function reenviar(membro: MembroDaEquipe) {
    if (!academiaId || !membro.email) return;
    setRetorno(null);
    setOcupado(`reenvio-${membro.usuarioId}`);
    try {
      await reenviarConvite(academiaId, membro.email);
      setRetorno({ usuarioId: membro.usuarioId, tipo: 'sucesso', texto: t.reenviado.replace('{email}', membro.email) });
    } catch (e) {
      const chave = e instanceof ErroDeConvite ? e.chave : 'conviteFalha';
      const texto = (t as unknown as Record<string, string>)[chave] ?? t.conviteFalha;
      setRetorno({ usuarioId: membro.usuarioId, tipo: 'erro', texto });
    } finally {
      setOcupado(null);
    }
  }

  if (!erro && !membros) return <Carregando texto={textos.app.carregando} />;

  const eu = sessao?.user.id;
  const confirmandoNome = (membros ?? []).find((m) => m.usuarioId === confirmando)?.nome ?? '';
  return (
    <Tela titulo={t.equipe}>
      <Botao titulo={t.convidar} onPress={() => router.push('/admin/equipe/convidar')} />
      {/* Cada pessoa com as próprias ações e o retorno logo abaixo do cartão. */}
      {(membros ?? []).map((m) => (
        <View key={m.usuarioId} style={estilos.membro}>
          <Aviso tipo={m.ativo ? 'sucesso' : 'aviso'}>
            {`${m.nome}${m.usuarioId === eu ? ` (${t.voce})` : ''}\n${m.email ?? ''}\n${descricao(m)}`}
          </Aviso>
          {m.usuarioId !== eu ? (
            <>
              {m.ativo && m.aguardandoCref && m.email ? (
                <Botao
                  variante="secundario"
                  titulo={t.reenviar}
                  ocupado={ocupado === `reenvio-${m.usuarioId}`}
                  onPress={() => reenviar(m)}
                />
              ) : null}
              {confirmando === m.usuarioId ? (
                <Aviso tipo="aviso">{t.confirmarDesativar.replace('{nome}', confirmandoNome)}</Aviso>
              ) : null}
              <Botao
                variante="secundario"
                titulo={m.ativo ? t.desativar : t.reativar}
                ocupado={ocupado === m.usuarioId}
                onPress={() => alternar(m)}
              />
            </>
          ) : null}
          {retorno?.usuarioId === m.usuarioId ? (
            <Aviso tipo={retorno.tipo}>{retorno.texto}</Aviso>
          ) : null}
        </View>
      ))}
      {erro && !retorno ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {(membros ?? []).filter((m) => m.usuarioId !== eu).length === 0 ? (
        <Paragrafo secundario>{t.nenhumMembro}</Paragrafo>
      ) : null}
      <Botao titulo={t.voltarPainel} variante="secundario" onPress={() => router.replace('/admin')} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  membro: { gap: 8 },
});
