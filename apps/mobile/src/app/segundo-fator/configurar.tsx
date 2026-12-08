import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { mensagemDeErro } from '@/auth/erros';
import { codigoTotpCompleto, limparCodigoTotp } from '@/auth/etapa';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Campo, Carregando, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import { supabase } from '@/lib/supabase';

interface Cadastro {
  fatorId: string;
  qrSvg: string;
  chave: string;
  uri: string;
}

// O Supabase devolve o QR code como data URL de SVG.
function svgDoDataUrl(dataUrl: string): string {
  const virgula = dataUrl.indexOf(',');
  const conteudo = dataUrl.slice(virgula + 1);
  return dataUrl.slice(0, virgula).endsWith(';base64') ? atob(conteudo) : decodeURIComponent(conteudo);
}

// M1-06: administrador e profissional só seguem depois de ativar o TOTP.
export default function ConfigurarSegundoFator() {
  const { atualizar, sair } = useAcesso();
  const t = textos.segundoFator;
  const [cadastro, setCadastro] = useState<Cadastro | null>(null);
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const cliente = supabase();
      // Cadastros abandonados (não verificados) impedem um novo com o mesmo nome.
      const fatores = await cliente.auth.mfa.listFactors();
      for (const fator of fatores.data?.all ?? []) {
        if (fator.factor_type === 'totp' && fator.status === 'unverified') {
          await cliente.auth.mfa.unenroll({ factorId: fator.id });
        }
      }
      const { data, error } = await cliente.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'PrumoPlus',
        issuer: 'PrumoPlus',
      });
      if (cancelado) return;
      if (error || !data) return setErro(mensagemDeErro(error));
      setCadastro({ fatorId: data.id, qrSvg: svgDoDataUrl(data.totp.qr_code), chave: data.totp.secret, uri: data.totp.uri });
    })().catch((e) => !cancelado && setErro(mensagemDeErro(e)));
    return () => {
      cancelado = true;
    };
  }, []);

  async function confirmar() {
    if (!cadastro || !codigoTotpCompleto(codigo)) return;
    setErro(null);
    setOcupado(true);
    const { error } = await supabase().auth.mfa.challengeAndVerify({ factorId: cadastro.fatorId, code: codigo });
    if (error) {
      setOcupado(false);
      setCodigo('');
      return setErro(mensagemDeErro(error));
    }
    await atualizar();
  }

  async function copiarChave() {
    if (!cadastro) return;
    await Clipboard.setStringAsync(cadastro.chave);
    setCopiado(true);
  }

  if (!cadastro && !erro) return <Carregando texto={t.preparando} />;

  return (
    <Tela titulo={t.configurarTitulo}>
      <Paragrafo>{t.configurarExplicacao}</Paragrafo>
      {cadastro ? (
        <>
          <Paragrafo>{t.passoLerQr}</Paragrafo>
          <View style={estilos.qr} accessible accessibilityLabel="QR code do aplicativo autenticador">
            <SvgXml xml={cadastro.qrSvg} width={200} height={200} />
          </View>
          {Platform.OS !== 'web' ? (
            <Botao titulo={t.abrirAutenticador} variante="secundario" onPress={() => Linking.openURL(cadastro.uri)} />
          ) : null}
          <Paragrafo secundario>{t.passoOuChave}</Paragrafo>
          <Text selectable style={estilos.chave}>
            {cadastro.chave}
          </Text>
          <Botao titulo={copiado ? t.chaveCopiada : t.copiarChave} variante="secundario" onPress={copiarChave} />
          <Paragrafo>{t.passoCodigo}</Paragrafo>
          <Campo
            rotulo={t.codigo}
            value={codigo}
            onChangeText={(texto) => setCodigo(limparCodigoTotp(texto))}
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={7}
            onSubmitEditing={confirmar}
          />
        </>
      ) : null}
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Botao titulo={t.confirmar} onPress={confirmar} ocupado={ocupado} desativado={!codigoTotpCompleto(codigo)} />
      <Botao titulo={textos.inicio.sair} variante="secundario" onPress={sair} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  qr: { alignSelf: 'center', padding: 12, backgroundColor: '#FFFFFF', borderRadius: 8 },
  chave: { fontSize: 16, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), letterSpacing: 1, color: '#1E1B4B', backgroundColor: '#EEF2FF', padding: 12, borderRadius: 8 },
});
