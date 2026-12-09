// Componentes básicos das telas de acesso, com a paleta do entregável 5:
// laranja para ação, índigo para foco, amarelo-claro para avisos.
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTema } from '@/tema/ProvedorDeTema';

export const cores = {
  acao: '#C2410C',
  foco: '#1E1B4B',
  fundoFoco: '#EEF2FF',
  aviso: '#854D0E',
  fundoAviso: '#FEFCE8',
  bordaAviso: '#EAB308',
  erro: '#B91C1C',
  fundoErro: '#FEF2F2',
};

// Cores que mudam no modo escuro. No escuro, o índigo de foco vira um índigo
// claro (#A5B4FC), para manter o contraste do WCAG 2.2 AA sobre fundo escuro.
export function usePaleta() {
  const escuro = useTema().esquema === 'dark';
  return {
    escuro,
    foco: escuro ? '#A5B4FC' : cores.foco,
    textoSobreFoco: escuro ? cores.foco : '#FFFFFF',
    perigo: escuro ? '#FCA5A5' : cores.erro,
    fundo: escuro ? '#121212' : '#FFFFFF',
    texto: escuro ? '#F2F2F2' : '#1A1A1A',
    secundario: escuro ? '#B8B8B8' : '#555555',
    borda: escuro ? '#444444' : '#CBD5E1',
    campo: escuro ? '#1E1E1E' : '#FFFFFF',
  };
}

export function Tela({ titulo, children }: { titulo?: string; children: ReactNode }) {
  const paleta = usePaleta();
  return (
    <SafeAreaView style={[estilos.tela, { backgroundColor: paleta.fundo }]}>
      <KeyboardAvoidingView style={estilos.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.rolagem} keyboardShouldPersistTaps="handled">
          <View style={estilos.coluna}>
            {titulo ? (
              <Text accessibilityRole="header" style={[estilos.titulo, { color: paleta.texto }]}>
                {titulo}
              </Text>
            ) : null}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Paragrafo({ children, secundario }: { children: ReactNode; secundario?: boolean }) {
  const paleta = usePaleta();
  return (
    <Text style={[estilos.paragrafo, { color: secundario ? paleta.secundario : paleta.texto }]}>{children}</Text>
  );
}

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  const paleta = usePaleta();
  return (
    <View style={estilos.campoGrupo}>
      <Text style={[estilos.rotulo, { color: paleta.texto }]}>{rotulo}</Text>
      <TextInput
        accessibilityLabel={rotulo}
        placeholderTextColor={paleta.secundario}
        style={[estilos.campo, { color: paleta.texto, borderColor: paleta.borda, backgroundColor: paleta.campo }]}
        {...props}
      />
    </View>
  );
}

export function Botao({
  titulo,
  onPress,
  ocupado,
  desativado,
  variante = 'principal',
}: {
  titulo: string;
  onPress: () => void;
  ocupado?: boolean;
  desativado?: boolean;
  variante?: 'principal' | 'secundario';
}) {
  const paleta = usePaleta();
  const inativo = desativado || ocupado;
  const principal = variante === 'principal';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inativo, busy: ocupado }}
      disabled={inativo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.botao,
        principal ? { backgroundColor: cores.acao } : { borderColor: paleta.foco, borderWidth: 2 },
        (pressed || inativo) && { opacity: 0.6 },
      ]}>
      {ocupado ? (
        <ActivityIndicator color={principal ? '#FFFFFF' : paleta.foco} />
      ) : (
        <Text style={[estilos.botaoTexto, { color: principal ? '#FFFFFF' : paleta.foco }]}>{titulo}</Text>
      )}
    </Pressable>
  );
}

export function Alternador<T extends string>({
  opcoes,
  valor,
  onChange,
}: {
  opcoes: readonly { valor: T; rotulo: string }[];
  valor: T;
  onChange: (valor: T) => void;
}) {
  const paleta = usePaleta();
  return (
    <View accessibilityRole="tablist" style={[estilos.alternador, { borderColor: paleta.foco }]}>
      {opcoes.map((opcao) => {
        const ativo = opcao.valor === valor;
        return (
          <Pressable
            key={opcao.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativo }}
            onPress={() => onChange(opcao.valor)}
            style={[estilos.alternadorOpcao, ativo && { backgroundColor: paleta.foco }]}>
            <Text style={[estilos.alternadorTexto, { color: ativo ? paleta.textoSobreFoco : paleta.foco }]}>
              {opcao.rotulo}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Aviso({ tipo, children }: { tipo: 'erro' | 'aviso' | 'sucesso'; children: ReactNode }) {
  const { escuro } = usePaleta();
  const estilo = escuro
    ? tipo === 'erro'
      ? { backgroundColor: '#450A0A', borderColor: '#F87171', color: '#FECACA' }
      : tipo === 'aviso'
        ? { backgroundColor: '#422006', borderColor: cores.bordaAviso, color: '#FDE68A' }
        : { backgroundColor: '#1E1B4B', borderColor: '#A5B4FC', color: '#E0E7FF' }
    : tipo === 'erro'
      ? { backgroundColor: cores.fundoErro, borderColor: cores.erro, color: cores.erro }
      : tipo === 'aviso'
        ? { backgroundColor: cores.fundoAviso, borderColor: cores.bordaAviso, color: cores.aviso }
        : { backgroundColor: cores.fundoFoco, borderColor: cores.foco, color: cores.foco };
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[estilos.aviso, { backgroundColor: estilo.backgroundColor, borderColor: estilo.borderColor }]}>
      <Text style={[estilos.avisoTexto, { color: estilo.color }]}>{children}</Text>
    </View>
  );
}

export function Carregando({ texto }: { texto: string }) {
  const paleta = usePaleta();
  return (
    <View style={[estilos.centro, { backgroundColor: paleta.fundo }]}>
      <ActivityIndicator size="large" color={cores.acao} />
      <Text style={[estilos.paragrafo, { color: paleta.secundario }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1 },
  rolagem: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  coluna: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 16 },
  titulo: { fontSize: 28, fontWeight: '700' },
  paragrafo: { fontSize: 16, lineHeight: 24 },
  campoGrupo: { gap: 6 },
  rotulo: { fontSize: 16, fontWeight: '600' },
  campo: { minHeight: 52, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, fontSize: 18 },
  botao: { minHeight: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  botaoTexto: { fontSize: 17, fontWeight: '700' },
  alternador: { flexDirection: 'row', borderWidth: 2, borderRadius: 10, overflow: 'hidden' },
  alternadorOpcao: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  alternadorTexto: { fontSize: 16, fontWeight: '600' },
  aviso: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 8, padding: 12 },
  avisoTexto: { fontSize: 15, lineHeight: 22 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
