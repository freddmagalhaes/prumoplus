import { useState } from 'react';

import { mensagemDeErro } from '@/auth/erros';
import { codigoTotpCompleto, limparCodigoTotp } from '@/auth/etapa';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Campo, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

// Confirma o código TOTP a cada novo login (sessão aal1 → aal2).
export default function CodigoSegundoFator() {
  const { atualizar, sair } = useAcesso();
  const t = textos.segundoFator;
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    if (!codigoTotpCompleto(codigo)) return;
    setErro(null);
    setOcupado(true);
    const cliente = supabase();
    const fatores = await cliente.auth.mfa.listFactors();
    const fator = fatores.data?.totp.find((f) => f.status === 'verified');
    if (!fator) {
      setOcupado(false);
      return setErro(textos.erros.fatorNaoEncontrado);
    }
    const { error } = await cliente.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo });
    if (error) {
      setOcupado(false);
      setCodigo('');
      return setErro(mensagemDeErro(error));
    }
    await atualizar();
  }

  return (
    <Tela titulo={t.codigoTitulo}>
      <Paragrafo secundario>{t.codigoExplicacao}</Paragrafo>
      <Campo
        rotulo={t.codigo}
        value={codigo}
        onChangeText={(texto) => setCodigo(limparCodigoTotp(texto))}
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
        maxLength={7}
        onSubmitEditing={confirmar}
      />
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Botao titulo={t.confirmar} onPress={confirmar} ocupado={ocupado} desativado={!codigoTotpCompleto(codigo)} />
      <Botao titulo={textos.inicio.sair} variante="secundario" onPress={sair} />
    </Tela>
  );
}
