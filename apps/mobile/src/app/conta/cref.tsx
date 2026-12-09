import { useState } from 'react';

import { conferirCref } from '@/auth/cadastro';
import { mensagemDeErro } from '@/auth/erros';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Campo, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

// Primeiro acesso do profissional (M1-03): informa o CREF, que vai no laudo.
export default function CompletarCref() {
  const t = textos.conta;
  const { atualizar, sair, sessao, academiasPendentesDeCref } = useAcesso();
  const [numero, setNumero] = useState('');
  const [regiao, setRegiao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salvar() {
    const conferido = conferirCref(numero, regiao);
    if ('erro' in conferido) return setErro(conferido.erro === 'numero' ? t.crefNumeroInvalido : t.crefRegiaoInvalida);
    if (!sessao) return;
    setErro(null);
    setOcupado(true);
    // O mesmo CREF vale para todas as academias em que a pessoa é profissional.
    const { error } = await supabase()
      .from('profissional')
      .insert(
        academiasPendentesDeCref.map((organizacaoId) => ({
          organizacao_id: organizacaoId,
          usuario_id: sessao.user.id,
          cref_numero: conferido.cref.numero,
          cref_regiao: conferido.cref.regiao,
        })),
      );
    if (error) {
      setOcupado(false);
      return setErro(mensagemDeErro(error));
    }
    await atualizar();
  }

  return (
    <Tela titulo={t.crefTitulo}>
      <Paragrafo secundario>{t.crefExplicacao}</Paragrafo>
      <Campo rotulo={t.crefNumero} value={numero} onChangeText={setNumero} keyboardType="number-pad" inputMode="numeric" maxLength={14} />
      <Campo
        rotulo={t.crefRegiao}
        value={regiao}
        onChangeText={setRegiao}
        autoCapitalize="characters"
        placeholder={t.crefRegiaoExemplo}
        maxLength={24}
        onSubmitEditing={salvar}
      />
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Botao titulo={t.salvarCref} onPress={salvar} ocupado={ocupado} />
      <Botao titulo={textos.inicio.sair} variante="secundario" onPress={sair} />
    </Tela>
  );
}
