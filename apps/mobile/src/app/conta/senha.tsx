import { useState } from 'react';

import { conferirSenha, SENHA_MINIMA } from '@/auth/cadastro';
import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Campo, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

// Primeiro acesso por convite (M1-03): a pessoa define a própria senha.
export default function DefinirSenha() {
  const t = textos.conta;
  const { atualizar, sair, nome } = useAcesso();
  const [senha, setSenha] = useState('');
  const [repeticao, setRepeticao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salvar() {
    const problema = conferirSenha(senha, repeticao);
    if (problema === 'curta') return setErro(t.senhaCurta.replace('{n}', String(SENHA_MINIMA)));
    if (problema === 'longa') return setErro(t.senhaLonga);
    if (problema === 'diferentes') return setErro(t.senhasDiferentes);
    setErro(null);
    setOcupado(true);
    const { error } = await supabase().auth.updateUser({ password: senha, data: { senha_definida: true } });
    if (error) {
      setOcupado(false);
      return setErro(mensagemDeErro(error));
    }
    await atualizar();
  }

  return (
    <Tela titulo={t.senhaTitulo}>
      <Paragrafo>{t.boasVindas.replace('{nome}', nome ?? '')}</Paragrafo>
      <Paragrafo secundario>{t.senhaExplicacao.replace('{n}', String(SENHA_MINIMA))}</Paragrafo>
      <Campo rotulo={t.novaSenha} value={senha} onChangeText={setSenha} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      <Campo
        rotulo={t.repitaSenha}
        value={repeticao}
        onChangeText={setRepeticao}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={salvar}
      />
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Botao titulo={t.salvarSenha} onPress={salvar} ocupado={ocupado} />
      <Botao titulo={textos.inicio.sair} variante="secundario" onPress={sair} />
    </Tela>
  );
}
