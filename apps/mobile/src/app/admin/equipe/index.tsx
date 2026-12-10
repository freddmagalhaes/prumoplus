import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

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
  const [aviso, setAviso] = useState<string | null>(null);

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
    setErro(null);
    setOcupado(membro.usuarioId);
    try {
      await alterarAtividadeDoMembro(academiaId, membro.usuarioId, !membro.ativo);
      carregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(null);
    }
  }

  async function reenviar(membro: MembroDaEquipe) {
    if (!academiaId || !membro.email) return;
    setErro(null);
    setAviso(null);
    setOcupado(`reenvio-${membro.usuarioId}`);
    try {
      await reenviarConvite(academiaId, membro.email);
      setAviso(t.reenviado.replace('{email}', membro.email));
    } catch (e) {
      const chave = e instanceof ErroDeConvite ? e.chave : 'conviteFalha';
      setErro((t as Record<string, string>)[chave] ?? t.conviteFalha);
    } finally {
      setOcupado(null);
    }
  }

  if (!erro && !membros) return <Carregando texto={textos.app.carregando} />;

  const outros = (membros ?? []).filter((m) => m.usuarioId !== sessao?.user.id);
  return (
    <Tela titulo={t.equipe}>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {aviso ? <Aviso tipo="sucesso">{aviso}</Aviso> : null}
      <Botao titulo={t.convidar} onPress={() => router.push('/admin/equipe/convidar')} />
      {(membros ?? []).map((m) => (
        <Aviso key={m.usuarioId} tipo={m.ativo ? 'sucesso' : 'aviso'}>
          {`${m.nome}${m.usuarioId === sessao?.user.id ? ` (${t.voce})` : ''}\n${m.email ?? ''}\n${descricao(m)}`}
        </Aviso>
      ))}
      {outros.length === 0 ? <Paragrafo secundario>{t.nenhumMembro}</Paragrafo> : null}
      {confirmando ? (
        <Aviso tipo="aviso">
          {t.confirmarDesativar.replace('{nome}', outros.find((m) => m.usuarioId === confirmando)?.nome ?? '')}
        </Aviso>
      ) : null}
      {/* Reenvio para quem ainda não completou o primeiro acesso. */}
      {outros
        .filter((m) => m.ativo && m.aguardandoCref && m.email)
        .map((m) => (
          <Botao
            key={`reenvio-${m.usuarioId}`}
            variante="secundario"
            titulo={t.reenviar.replace('{nome}', m.nome)}
            ocupado={ocupado === `reenvio-${m.usuarioId}`}
            onPress={() => reenviar(m)}
          />
        ))}
      {outros.map((m) => (
        <Botao
          key={`acao-${m.usuarioId}`}
          variante="secundario"
          titulo={(m.ativo ? t.desativar : t.reativar).replace('{nome}', m.nome)}
          ocupado={ocupado === m.usuarioId}
          onPress={() => alternar(m)}
        />
      ))}
      <Botao titulo={t.voltarPainel} variante="secundario" onPress={() => router.replace('/admin')} />
    </Tela>
  );
}
