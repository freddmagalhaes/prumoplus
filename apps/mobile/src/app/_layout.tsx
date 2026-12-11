import { DarkTheme, DefaultTheme, ThemeProvider, Stack, type Href } from 'expo-router';

import { rotaDaEtapa } from '@/auth/etapa';
import { ProvedorDeAcesso, useAcesso } from '@/auth/ProvedorDeAcesso';
import { ControleDeAparelho } from '@/sessao/ControleDeAparelho';
import { ProvedorDeBloqueio } from '@/sessao/ProvedorDeBloqueio';
import { ProvedorDeSincronizacao } from '@/sync/ProvedorDeSincronizacao';
import { ProvedorDeTema, useTema } from '@/tema/ProvedorDeTema';

// Cada grupo de telas só abre na etapa certa do acesso; fora dela, o usuário
// é levado para a tela da etapa em que está (entrar, segundo fator ou início).
function Rotas() {
  const { etapa } = useAcesso();
  // Enquanto a sessão carrega, só o início fica aberto (e mostra "Carregando").
  const destino = rotaDaEtapa(etapa) as Href;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={etapa === 'liberado' || etapa === 'carregando'} redirectTo={destino}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sincronizacao" />
        <Stack.Screen name="admin" />
        <Stack.Screen name="alunos" />
        <Stack.Screen name="conta/aparelhos" />
      </Stack.Protected>
      <Stack.Protected guard={etapa === 'entrar'} redirectTo={destino}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
      <Stack.Protected guard={etapa === 'configurar-segundo-fator'} redirectTo={destino}>
        <Stack.Screen name="segundo-fator/configurar" />
      </Stack.Protected>
      <Stack.Protected guard={etapa === 'confirmar-segundo-fator'} redirectTo={destino}>
        <Stack.Screen name="segundo-fator/codigo" />
      </Stack.Protected>
      <Stack.Protected guard={etapa === 'definir-senha'} redirectTo={destino}>
        <Stack.Screen name="conta/senha" />
      </Stack.Protected>
      <Stack.Protected guard={etapa === 'completar-cadastro'} redirectTo={destino}>
        <Stack.Screen name="conta/cref" />
      </Stack.Protected>
      {/* Retorno do link mágico: aberto em qualquer etapa. */}
      <Stack.Screen name="auth/retorno" />
    </Stack>
  );
}

function ComTema({ children }: { children: React.ReactNode }) {
  const { esquema } = useTema();
  return <ThemeProvider value={esquema === 'dark' ? DarkTheme : DefaultTheme}>{children}</ThemeProvider>;
}

export default function RootLayout() {
  return (
    <ProvedorDeTema>
      <ComTema>
        <ProvedorDeAcesso>
          <ControleDeAparelho />
          <ProvedorDeBloqueio>
            <ProvedorDeSincronizacao>
              <Rotas />
            </ProvedorDeSincronizacao>
          </ProvedorDeBloqueio>
        </ProvedorDeAcesso>
      </ComTema>
    </ProvedorDeTema>
  );
}
