// Mantém a sessão, os papéis e o nível de segurança (aal) do usuário,
// e calcula a etapa do acesso usada pelas rotas protegidas.
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { configuracaoPresente, supabase } from '@/lib/supabase';
import { desconectarEApagar } from '@/sync/banco';

import { academiasSemCref } from './cadastro';
import { etapaDoAcesso, type Etapa, type NivelDeAcesso } from './etapa';

interface Acesso {
  etapa: Etapa;
  sessao: Session | null;
  papeis: readonly string[];
  /** Papéis ativos com a academia (organização) de cada um. */
  vinculos: readonly VinculoDePapel[];
  nome: string | null;
  nivelAtual: NivelDeAcesso | null;
  configurado: boolean;
  /** Academias em que o usuário é profissional e ainda não informou o CREF. */
  academiasPendentesDeCref: readonly string[];
  /** Relê papéis e nível depois de ativar ou confirmar o segundo fator. */
  atualizar: () => Promise<void>;
  sair: () => Promise<void>;
}

const ContextoDeAcesso = createContext<Acesso | null>(null);

export interface VinculoDePapel {
  organizacaoId: string;
  papel: string;
}

interface Detalhes {
  /** Token a que estes detalhes se referem ('' = sem sessão). */
  token: string;
  papeis: readonly string[];
  vinculos: readonly VinculoDePapel[];
  nome: string | null;
  nivelAtual: NivelDeAcesso | null;
  nivelPossivel: NivelDeAcesso | null;
  /** Academias em que o usuário já tem cadastro de profissional (CREF). */
  academiasComCref: readonly string[];
}

const SEM_DETALHES: Detalhes = { token: '', papeis: [], vinculos: [], nome: null, nivelAtual: null, nivelPossivel: null, academiasComCref: [] };

async function buscarDetalhes(sessao: Session | null): Promise<Detalhes> {
  if (!sessao) return SEM_DETALHES;
  const cliente = supabase();
  const [nivel, papeisLidos, usuario, cadastros] = await Promise.all([
    cliente.auth.mfa.getAuthenticatorAssuranceLevel(),
    cliente.from('papel_usuario').select('papel, organizacao_id').eq('usuario_id', sessao.user.id).eq('ativo', true),
    cliente.from('usuario').select('nome').eq('id', sessao.user.id).maybeSingle(),
    // Sem segundo fator o banco não mostra estes cadastros; a etapa do CREF só vem depois do TOTP.
    cliente.from('profissional').select('organizacao_id').eq('usuario_id', sessao.user.id),
  ]);
  return {
    token: sessao.access_token,
    papeis: [...new Set((papeisLidos.data ?? []).map((linha) => linha.papel as string))],
    vinculos: (papeisLidos.data ?? []).map((linha) => ({
      organizacaoId: linha.organizacao_id as string,
      papel: linha.papel as string,
    })),
    nome: (usuario.data?.nome as string | undefined) ?? null,
    nivelAtual: (nivel.data?.currentLevel as NivelDeAcesso | null) ?? null,
    nivelPossivel: (nivel.data?.nextLevel as NivelDeAcesso | null) ?? null,
    academiasComCref: (cadastros.data ?? []).map((linha) => linha.organizacao_id as string),
  };
}

export function ProvedorDeAcesso({ children }: { children: ReactNode }) {
  const configurado = configuracaoPresente();
  const [sessao, setSessao] = useState<Session | null>(null);
  const [sessaoLida, setSessaoLida] = useState(!configurado);
  // Token cuja leitura de papéis e nível já terminou ('' = sem sessão).
  const [detalhesDe, setDetalhesDe] = useState<string | null>(null);
  const [papeis, setPapeis] = useState<readonly string[]>([]);
  const [vinculos, setVinculos] = useState<readonly VinculoDePapel[]>([]);
  const [nome, setNome] = useState<string | null>(null);
  const [nivelAtual, setNivelAtual] = useState<NivelDeAcesso | null>(null);
  const [nivelPossivel, setNivelPossivel] = useState<NivelDeAcesso | null>(null);
  const [academiasComCref, setAcademiasComCref] = useState<readonly string[]>([]);

  useEffect(() => {
    if (!configurado) return;
    const cliente = supabase();
    cliente.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setSessaoLida(true);
    });
    // Não chamar o Supabase dentro deste callback; os detalhes são lidos no efeito abaixo.
    const { data } = cliente.auth.onAuthStateChange((_evento, novaSessao) => {
      setSessao(novaSessao);
      setSessaoLida(true);
    });
    return () => data.subscription.unsubscribe();
  }, [configurado]);

  const aplicarDetalhes = useCallback((detalhes: Detalhes) => {
    setPapeis(detalhes.papeis);
    setVinculos(detalhes.vinculos);
    setNome(detalhes.nome);
    setNivelAtual(detalhes.nivelAtual);
    setNivelPossivel(detalhes.nivelPossivel);
    setAcademiasComCref(detalhes.academiasComCref);
    setDetalhesDe(detalhes.token);
  }, []);

  const token = sessao?.access_token;
  useEffect(() => {
    if (!sessaoLida) return;
    // Uma leitura antiga que termine depois da nova é descartada.
    let atual = true;
    // Falha de rede: segue sem papéis; as regras do banco continuam valendo.
    buscarDetalhes(sessao)
      .catch(() => ({ ...SEM_DETALHES, token: sessao?.access_token ?? '' }))
      .then((detalhes) => atual && aplicarDetalhes(detalhes));
    return () => {
      atual = false;
    };
    // O token muda quando o nível passa de aal1 para aal2.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessaoLida, token, aplicarDetalhes]);

  const atualizar = useCallback(async () => {
    const { data } = await supabase().auth.getSession();
    setSessao(data.session);
    aplicarDetalhes(await buscarDetalhes(data.session));
  }, [aplicarDetalhes]);

  const sair = useCallback(async () => {
    // Apaga os dados locais antes de encerrar a sessão; se falhar, sai mesmo assim.
    await desconectarEApagar().catch(() => undefined);
    await supabase().auth.signOut();
  }, []);

  const valor = useMemo<Acesso>(
    () => ({
      etapa: etapaDoAcesso({
        carregando: !sessaoLida || (configurado && detalhesDe !== (token ?? '')),
        temSessao: sessao !== null,
        papeis,
        nivelAtual,
        nivelPossivel,
        senhaPendente: sessao?.user.user_metadata?.senha_definida === false,
        crefPendente: academiasSemCref(vinculos, academiasComCref).length > 0,
      }),
      sessao,
      papeis,
      vinculos,
      academiasPendentesDeCref: academiasSemCref(vinculos, academiasComCref),
      nome,
      nivelAtual,
      configurado,
      atualizar,
      sair,
    }),
    [sessaoLida, detalhesDe, token, configurado, sessao, papeis, vinculos, academiasComCref, nome, nivelAtual, nivelPossivel, atualizar, sair],
  );

  return <ContextoDeAcesso.Provider value={valor}>{children}</ContextoDeAcesso.Provider>;
}

export function useAcesso(): Acesso {
  const acesso = useContext(ContextoDeAcesso);
  if (!acesso) throw new Error('useAcesso precisa estar dentro de ProvedorDeAcesso');
  return acesso;
}
