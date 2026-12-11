import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { listarAlunos, type Aluno } from '@/alunos/dados';
import { hojeLocal, nomeDeExibicao, situacaoDoAcesso } from '@/alunos/regras';
import { useAcademiaDaEquipe } from '@/alunos/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Carregando, ItemDeLista, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

const t = textos.alunos;

// Lista de alunos: o profissional vê os que atende; quem administra vê todos.
export default function ListaDeAlunos() {
  const router = useRouter();
  const academia = useAcademiaDaEquipe();
  const organizacaoId = academia?.organizacaoId;
  const [alunos, setAlunos] = useState<Aluno[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(() => {
    if (!organizacaoId) return () => undefined;
    let ativo = true;
    listarAlunos(organizacaoId)
      .then((lista) => ativo && setAlunos(lista))
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => {
      ativo = false;
    };
  }, [organizacaoId]);

  useFocusEffect(carregar);

  if (!erro && !alunos) return <Carregando texto={textos.app.carregando} />;

  const hoje = hojeLocal();
  return (
    <Tela titulo={t.titulo}>
      <Botao titulo={t.cadastrar} onPress={() => router.push('/alunos/novo')} />
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {(alunos ?? []).map((a) => (
        <ItemDeLista
          key={a.id}
          titulo={nomeDeExibicao(a)}
          descricao={[a.unidade, a.profissional, t.rotuloLista[situacaoDoAcesso(a, hoje)]].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/alunos/[id]', params: { id: a.id } })}
        />
      ))}
      {alunos && alunos.length === 0 ? <Paragrafo secundario>{t.nenhum}</Paragrafo> : null}
      <Botao titulo={t.voltarInicio} variante="secundario" onPress={() => router.replace('/')} />
    </Tela>
  );
}
