import type { Perfil } from '@prumoplus/types';
import { PERFIS } from '@prumoplus/types';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { textos } from '@/i18n';

const perfisDoMvp: readonly Perfil[] = PERFIS;

export default function Inicio() {
  const escuro = useColorScheme() === 'dark';
  const cor = escuro ? '#F2F2F2' : '#1A1A1A';
  const corSecundaria = escuro ? '#B8B8B8' : '#555555';

  return (
    <SafeAreaView style={[styles.tela, { backgroundColor: escuro ? '#121212' : '#FFFFFF' }]}>
      <View style={styles.conteudo}>
        <Text accessibilityRole="header" style={[styles.titulo, { color: cor }]}>
          {textos.app.nome}
        </Text>
        <Text style={[styles.subtitulo, { color: corSecundaria }]}>{textos.app.subtitulo}</Text>
        <Text style={[styles.rodape, { color: corSecundaria }]}>
          {textos.app.fase} · {perfisDoMvp.length} perfis
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1 },
  conteudo: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  titulo: { fontSize: 32, fontWeight: '700' },
  subtitulo: { fontSize: 18, textAlign: 'center', maxWidth: 520 },
  rodape: { fontSize: 14, marginTop: 16 },
});
