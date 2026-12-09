import { useRouter } from 'expo-router';

import { TesteSincronizacao } from '@/componentes/TesteSincronizacao';
import { Botao, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

export default function Sincronizacao() {
  const router = useRouter();
  return (
    <Tela titulo={textos.sincronizacao.titulo}>
      <TesteSincronizacao />
      <Botao titulo={textos.sincronizacao.voltar} variante="secundario" onPress={() => router.back()} />
    </Tela>
  );
}
