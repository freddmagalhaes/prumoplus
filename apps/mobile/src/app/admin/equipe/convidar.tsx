import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { convidarMembro, ErroDeConvite, listarUnidades, type Unidade } from '@/admin/dados';
import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Campo, Escolha, Paragrafo, Tela, usePaleta } from '@/componentes/ui';
import { textos } from '@/i18n';

const t = textos.admin;
type Papel = 'profissional' | 'administrador';

function Marcador({ rotulo, marcado, onPress }: { rotulo: string; marcado: boolean; onPress: () => void }) {
  const paleta = usePaleta();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcado }}
      onPress={onPress}
      style={[estilos.marcador, { borderColor: marcado ? paleta.foco : paleta.borda }]}>
      <View style={[estilos.caixa, { borderColor: paleta.foco, backgroundColor: marcado ? paleta.foco : 'transparent' }]}>
        {marcado ? <Text style={{ color: paleta.textoSobreFoco, fontWeight: '700' }}>✓</Text> : null}
      </View>
      <Text style={[estilos.texto, { color: paleta.texto }]}>{rotulo}</Text>
    </Pressable>
  );
}

// Convite por e-mail (M1-03): a pessoa recebe um link, cria a senha, ativa o
// segundo fator e, se for profissional, informa o CREF.
export default function ConvidarMembro() {
  const router = useRouter();
  const academiaId = useAcademiaAdministrada();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [papel, setPapel] = useState<Papel>('profissional');
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!academiaId) return;
    listarUnidades(academiaId)
      .then(setUnidades)
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [academiaId]);

  function alternarUnidade(id: string) {
    setEscolhidas((atuais) => (atuais.includes(id) ? atuais.filter((u) => u !== id) : [...atuais, id]));
  }

  async function enviar() {
    if (!academiaId) return;
    setErro(null);
    setSucesso(null);
    setOcupado(true);
    try {
      const { convidado } = await convidarMembro({ organizacaoId: academiaId, email, nome, papel, unidades: escolhidas });
      const limpo = email.trim().toLowerCase();
      setSucesso((convidado ? t.conviteEnviado : t.conviteContaExistente).replace('{email}', limpo));
      setNome('');
      setEmail('');
      setEscolhidas([]);
    } catch (e) {
      const chave = e instanceof ErroDeConvite ? e.chave : 'conviteFalha';
      setErro((t as unknown as Record<string, string>)[chave] ?? t.conviteFalha);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela titulo={t.convidar}>
      <Campo rotulo={t.nomeDaPessoa} value={nome} onChangeText={setNome} autoCapitalize="words" maxLength={140} />
      <Campo
        rotulo={t.emailDaPessoa}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        inputMode="email"
        autoComplete="off"
      />
      <Escolha<Papel>
        rotulo={t.papelDoConvite}
        opcoes={[
          { valor: 'profissional', rotulo: t.papelProfissional },
          { valor: 'administrador', rotulo: t.papelAdministrador },
        ]}
        valor={papel}
        onChange={setPapel}
      />
      {papel === 'profissional' && unidades.length > 0 ? (
        <>
          <Paragrafo>{t.unidadesDoConvite}</Paragrafo>
          {unidades.map((u) => (
            <Marcador key={u.id} rotulo={u.nome} marcado={escolhidas.includes(u.id)} onPress={() => alternarUnidade(u.id)} />
          ))}
        </>
      ) : null}
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {sucesso ? <Aviso tipo="sucesso">{sucesso}</Aviso> : null}
      <Botao titulo={t.enviarConvite} onPress={enviar} ocupado={ocupado} />
      <Botao titulo={t.equipe} variante="secundario" onPress={() => router.replace('/admin/equipe')} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  marcador: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  caixa: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1, fontSize: 16 },
});
