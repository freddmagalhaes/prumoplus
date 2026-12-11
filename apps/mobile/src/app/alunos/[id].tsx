import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { ErroDeLiberacao, lerAluno, liberarAcesso, revogarAcesso, type Aluno } from '@/alunos/dados';
import { hojeLocal, idade, mostrarData, nomeDeExibicao, situacaoDoAcesso } from '@/alunos/regras';
import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Carregando, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

const t = textos.alunos;

function linhasDoCadastro(a: Aluno, hoje: string): string[] {
  const nao = t.naoInformado;
  const linhas = [
    t.nascidoEm.replace('{data}', mostrarData(a.nascimento)).replace('{idade}', String(idade(a.nascimento, hoje))),
    t.sexoRotulo.replace('{sexo}', a.sexo === 'F' ? t.feminino : a.sexo === 'M' ? t.masculino : nao),
  ];
  if (a.nomeSocial) linhas.push(t.nomeCivil.replace('{nome}', a.nome));
  if (a.identidadeGenero) linhas.push(t.identidadeRotulo.replace('{identidade}', a.identidadeGenero));
  linhas.push(t.telefoneRotulo.replace('{telefone}', a.telefone ?? nao));
  linhas.push(t.emailRotulo.replace('{email}', a.email ?? nao));
  linhas.push(t.unidadeRotulo.replace('{unidade}', a.unidade ?? nao));
  linhas.push(t.profissionalRotulo.replace('{profissional}', a.temResponsavel ? (a.profissional ?? nao) : t.semProfissionalResponsavel));
  if (a.responsavel) {
    linhas.push(t.responsavelRotulo.replace('{nome}', a.responsavel.nome).replace('{parentesco}', a.responsavel.parentesco));
  }
  return linhas;
}

// Dados do aluno e liberação do acesso ao app (M1-09).
export default function DetalheDoAluno() {
  const router = useRouter();
  const { id, novo } = useLocalSearchParams<{ id: string; novo?: string }>();
  const [aluno, setAluno] = useState<Aluno | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);
  const [retorno, setRetorno] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(
    novo === '1' ? { tipo: 'sucesso', texto: t.cadastrado } : null,
  );
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState<'liberar' | 'reenviar' | 'revogar' | null>(null);

  const carregar = useCallback(() => {
    let ativo = true;
    lerAluno(id)
      .then((a) => ativo && setAluno(a))
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => {
      ativo = false;
    };
  }, [id]);

  useFocusEffect(carregar);

  async function liberar(reenviar: boolean) {
    if (!aluno) return;
    setRetorno(null);
    setConfirmando(false);
    setOcupado(reenviar ? 'reenviar' : 'liberar');
    try {
      const { convidado } = await liberarAcesso(aluno.id, reenviar);
      const email = aluno.email ?? '';
      const texto = reenviar ? t.reenviado : convidado ? t.liberadoComConvite : t.liberadoContaExistente;
      setRetorno({ tipo: 'sucesso', texto: texto.replace('{email}', email) });
      carregar();
    } catch (e) {
      const chave = e instanceof ErroDeLiberacao ? e.chave : 'liberarFalha';
      setRetorno({ tipo: 'erro', texto: (t as unknown as Record<string, string>)[chave] ?? t.liberarFalha });
    } finally {
      setOcupado(null);
    }
  }

  async function revogar() {
    if (!aluno) return;
    if (!confirmando) return setConfirmando(true);
    setConfirmando(false);
    setRetorno(null);
    setOcupado('revogar');
    try {
      await revogarAcesso(aluno.id);
      setRetorno({ tipo: 'sucesso', texto: t.revogado });
      carregar();
    } catch (e) {
      setRetorno({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  if (aluno === undefined && !erro) return <Carregando texto={textos.app.carregando} />;

  const hoje = hojeLocal();
  const situacao = aluno ? situacaoDoAcesso(aluno, hoje) : null;
  return (
    <Tela titulo={aluno ? nomeDeExibicao(aluno) : t.titulo}>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {aluno === null ? <Aviso tipo="erro">{textos.erros.semPermissao}</Aviso> : null}
      {aluno ? (
        <>
          <Paragrafo>{t.dados}</Paragrafo>
          <Paragrafo secundario>{linhasDoCadastro(aluno, hoje).join('\n')}</Paragrafo>

          <Paragrafo>{t.acesso}</Paragrafo>
          {situacao ? (
            <Aviso tipo={situacao === 'liberado' ? 'sucesso' : 'aviso'}>{t.situacao[situacao]}</Aviso>
          ) : null}
          {situacao === 'naoLiberado' || situacao === 'revogado' ? (
            <Botao
              titulo={situacao === 'revogado' ? t.liberarDeNovo : t.liberar}
              ocupado={ocupado === 'liberar'}
              onPress={() => liberar(false)}
            />
          ) : null}
          {situacao === 'liberado' ? (
            <>
              <Botao variante="secundario" titulo={t.reenviar} ocupado={ocupado === 'reenviar'} onPress={() => liberar(true)} />
              {confirmando ? <Aviso tipo="aviso">{t.confirmarRevogar}</Aviso> : null}
              <Botao variante="secundario" titulo={t.revogar} ocupado={ocupado === 'revogar'} onPress={revogar} />
            </>
          ) : null}
          {retorno ? <Aviso tipo={retorno.tipo}>{retorno.texto}</Aviso> : null}
        </>
      ) : null}
      <Botao titulo={t.voltarLista} variante="secundario" onPress={() => router.replace('/alunos')} />
    </Tela>
  );
}
