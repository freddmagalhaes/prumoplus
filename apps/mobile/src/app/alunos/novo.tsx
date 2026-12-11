import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { listarUnidades, type Unidade } from '@/admin/dados';
import { cadastrarAluno, listarProfissionais, type Profissional } from '@/alunos/dados';
import {
  eMenor,
  formatarDataDigitada,
  FORMULARIO_VAZIO,
  hojeLocal,
  validarCadastro,
  type FormularioDoAluno,
  type SexoDasEquacoes,
} from '@/alunos/regras';
import { useAcademiaDaEquipe } from '@/alunos/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Campo, Carregando, Escolha, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

const t = textos.alunos;

// Cadastro básico do aluno (M3-01). Objetivos e anamnese entram no Marco 2.
export default function NovoAluno() {
  const router = useRouter();
  const academia = useAcademiaDaEquipe();
  const { sessao } = useAcesso();
  const organizacaoId = academia?.organizacaoId;
  const administra = academia?.administra ?? false;
  const eu = sessao?.user.id;

  const [form, setForm] = useState<FormularioDoAluno>(FORMULARIO_VAZIO);
  const [unidades, setUnidades] = useState<Unidade[] | null>(null);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [erros, setErros] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!organizacaoId) return;
    let ativo = true;
    Promise.all([listarUnidades(organizacaoId), administra ? listarProfissionais(organizacaoId) : Promise.resolve([])])
      .then(([listaDeUnidades, listaDeProfissionais]) => {
        if (!ativo) return;
        setUnidades(listaDeUnidades);
        setProfissionais(listaDeProfissionais);
        // Com uma só opção (ou sendo a própria pessoa o profissional), já vem marcada.
        const proprio = listaDeProfissionais.find((p) => p.usuarioId === eu);
        setForm((f) => ({
          ...f,
          unidadeId: listaDeUnidades.length === 1 ? listaDeUnidades[0].id : f.unidadeId,
          profissionalId: proprio?.id ?? (listaDeProfissionais.length === 1 ? listaDeProfissionais[0].id : f.profissionalId),
        }));
      })
      .catch((e) => ativo && setErros([mensagemDeErro(e)]));
    return () => {
      ativo = false;
    };
  }, [organizacaoId, administra, eu]);

  const mudar = (campo: keyof FormularioDoAluno) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }));
  const hoje = hojeLocal();
  const menor = eMenor(form.nascimento, hoje);

  async function salvar() {
    if (!organizacaoId) return;
    const resultado = validarCadastro(form, hoje, { escolheProfissional: administra });
    if (!resultado.valido) {
      setErros(resultado.erros.map((e) => t.erros[e]));
      return;
    }
    setErros([]);
    setOcupado(true);
    try {
      const id = await cadastrarAluno(organizacaoId, resultado.dados);
      router.replace({ pathname: '/alunos/[id]', params: { id, novo: '1' } });
    } catch (e) {
      setErros([mensagemDeErro(e)]);
    } finally {
      setOcupado(false);
    }
  }

  if (!unidades && erros.length === 0) return <Carregando texto={textos.app.carregando} />;

  return (
    <Tela titulo={t.cadastrar}>
      <Campo rotulo={t.nome} value={form.nome} onChangeText={mudar('nome')} autoCapitalize="words" maxLength={140} />
      <Campo rotulo={t.nomeSocial} value={form.nomeSocial} onChangeText={mudar('nomeSocial')} autoCapitalize="words" maxLength={140} />
      <Paragrafo secundario>{t.nomeSocialAjuda}</Paragrafo>
      <Campo
        rotulo={t.nascimento}
        value={form.nascimento}
        onChangeText={(texto) => mudar('nascimento')(formatarDataDigitada(texto))}
        keyboardType="number-pad"
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        maxLength={10}
      />
      <Escolha<SexoDasEquacoes | ''>
        rotulo={t.sexo}
        opcoes={[
          { valor: 'F', rotulo: t.feminino },
          { valor: 'M', rotulo: t.masculino },
        ]}
        valor={form.sexo}
        onChange={mudar('sexo')}
      />
      <Paragrafo secundario>{t.sexoAjuda}</Paragrafo>
      <Campo rotulo={t.identidadeGenero} value={form.identidadeGenero} onChangeText={mudar('identidadeGenero')} maxLength={60} />

      <Paragrafo>{t.contato}</Paragrafo>
      <Campo
        rotulo={t.telefone}
        value={form.telefone}
        onChangeText={mudar('telefone')}
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="off"
        maxLength={20}
      />
      <Campo
        rotulo={t.email}
        value={form.email}
        onChangeText={mudar('email')}
        autoCapitalize="none"
        keyboardType="email-address"
        inputMode="email"
        autoComplete="off"
        maxLength={254}
      />

      {unidades && unidades.length === 0 ? (
        <Aviso tipo="aviso">{t.semUnidades}</Aviso>
      ) : (
        <Escolha<string>
          rotulo={t.unidade}
          opcoes={(unidades ?? []).map((u) => ({ valor: u.id, rotulo: u.nome }))}
          valor={form.unidadeId}
          onChange={mudar('unidadeId')}
        />
      )}
      {administra ? (
        profissionais.length === 0 ? (
          <Aviso tipo="aviso">{t.semProfissionais}</Aviso>
        ) : (
          <Escolha<string>
            rotulo={t.profissional}
            opcoes={profissionais.map((p) => ({ valor: p.id, rotulo: p.nome }))}
            valor={form.profissionalId}
            onChange={mudar('profissionalId')}
          />
        )
      ) : null}

      {menor ? (
        <>
          <Aviso tipo="aviso">{t.menorAviso}</Aviso>
          <Campo rotulo={t.responsavelNome} value={form.responsavelNome} onChangeText={mudar('responsavelNome')} autoCapitalize="words" maxLength={140} />
          <Campo rotulo={t.responsavelParentesco} value={form.responsavelParentesco} onChangeText={mudar('responsavelParentesco')} maxLength={40} />
        </>
      ) : null}

      {erros.length > 0 ? <Aviso tipo="erro">{erros.join('\n')}</Aviso> : null}
      <Botao titulo={t.salvar} onPress={salvar} ocupado={ocupado} />
      <Botao titulo={t.voltarLista} variante="secundario" onPress={() => router.replace('/alunos')} />
    </Tela>
  );
}
