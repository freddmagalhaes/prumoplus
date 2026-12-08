import * as Linking from 'expo-linking';
import { useState } from 'react';

import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Alternador, Aviso, Botao, Campo, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

type Perfil = 'equipe' | 'aluno';

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// M1-05: equipe entra com e-mail e senha; aluno, com link mágico.
// Google, Facebook e Apple entram quando as contas desses provedores existirem.
export default function Entrar() {
  const { configurado } = useAcesso();
  const t = textos.entrar;
  const [perfil, setPerfil] = useState<Perfil>('equipe');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [linkEnviado, setLinkEnviado] = useState(false);

  async function entrarComSenha() {
    setErro(null);
    if (!emailValido(email.trim())) return setErro(t.preenchaEmail);
    if (!senha) return setErro(t.preenchaSenha);
    setOcupado(true);
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password: senha });
    setOcupado(false);
    if (error) setErro(mensagemDeErro(error));
    // Com sucesso, o provedor de acesso troca a etapa e as rotas levam à tela seguinte.
  }

  async function receberLink() {
    setErro(null);
    setLinkEnviado(false);
    if (!emailValido(email.trim())) return setErro(t.preenchaEmail);
    setOcupado(true);
    const { error } = await supabase().auth.signInWithOtp({
      email: email.trim(),
      options: {
        // A conta é criada pela academia ao liberar o acesso (M1-09); o link não cria conta.
        shouldCreateUser: false,
        emailRedirectTo: Linking.createURL('auth/retorno'),
      },
    });
    setOcupado(false);
    if (error) setErro(mensagemDeErro(error));
    else setLinkEnviado(true);
  }

  return (
    <Tela titulo={t.titulo}>
      {!configurado ? <Aviso tipo="erro">{textos.erros.configuracaoAusente}</Aviso> : null}
      <Alternador
        opcoes={[
          { valor: 'equipe', rotulo: t.souEquipe },
          { valor: 'aluno', rotulo: t.souAluno },
        ]}
        valor={perfil}
        onChange={(valor) => {
          setPerfil(valor);
          setErro(null);
          setLinkEnviado(false);
        }}
      />
      <Paragrafo secundario>{perfil === 'equipe' ? t.explicacaoEquipe : t.explicacaoAluno}</Paragrafo>
      <Campo
        rotulo={t.email}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        inputMode="email"
      />
      {perfil === 'equipe' ? (
        <Campo
          rotulo={t.senha}
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={entrarComSenha}
        />
      ) : null}
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {linkEnviado ? <Aviso tipo="sucesso">{t.linkEnviado}</Aviso> : null}
      <Botao
        titulo={perfil === 'equipe' ? t.entrarComSenha : t.receberLink}
        onPress={perfil === 'equipe' ? entrarComSenha : receberLink}
        ocupado={ocupado}
        desativado={!configurado}
      />
    </Tela>
  );
}
