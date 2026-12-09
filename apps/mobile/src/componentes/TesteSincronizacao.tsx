// Tela de prova da sincronização offline (Fase 0, item 6): grava, lista e apaga
// linhas no banco local criptografado e mostra o estado do envio ao servidor.
import { usePowerSyncOrNull, useQuery, useStatus } from '@powersync/react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Campo, Carregando, Paragrafo, usePaleta } from '@/componentes/ui';
import { textos } from '@/i18n';
import { enderecoDoSync } from '@/sync/banco';

interface Linha {
  id: string;
  texto: string;
  criado_em: string;
}

function Situacao() {
  const t = textos.sincronizacao;
  const status = useStatus();
  const recusados = useQuery<{ total: number }>('SELECT count(*) AS total FROM envio_recusado');
  const ultima = status.lastSyncedAt ? status.lastSyncedAt.toLocaleString('pt-BR') : t.nunca;
  return (
    <Aviso tipo={status.connected ? 'sucesso' : 'aviso'}>
      {status.connected ? t.conectado : t.semConexao}
      {'\n'}
      {t.ultimaSincronizacao.replace('{quando}', ultima)}
      {'\n'}
      {status.dataFlowStatus.uploading ? t.enviando : t.nadaPendente}
      {(recusados.data[0]?.total ?? 0) > 0
        ? `\n${t.recusados.replace('{total}', String(recusados.data[0]?.total))}`
        : ''}
    </Aviso>
  );
}

function Lista() {
  const t = textos.sincronizacao;
  const banco = usePowerSyncOrNull();
  const { sessao } = useAcesso();
  const paleta = usePaleta();
  const [texto, setTexto] = useState('');
  const linhas = useQuery<Linha>(
    'SELECT id, texto, criado_em FROM sincronizacao_teste ORDER BY criado_em DESC',
  );

  async function adicionar() {
    const limpo = texto.trim();
    if (!banco || !sessao || !limpo) return;
    await banco.execute(
      `INSERT INTO sincronizacao_teste (id, usuario_id, texto, criado_em, atualizado_em)
       VALUES (uuid(), ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`,
      [sessao.user.id, limpo.slice(0, 500)],
    );
    setTexto('');
  }

  async function apagar(id: string) {
    await banco?.execute('DELETE FROM sincronizacao_teste WHERE id = ?', [id]);
  }

  return (
    <>
      <Campo rotulo={t.novoTexto} value={texto} onChangeText={setTexto} maxLength={500} onSubmitEditing={adicionar} />
      <Botao titulo={t.adicionar} onPress={adicionar} desativado={!texto.trim()} />
      {linhas.data.length === 0 ? <Paragrafo secundario>{t.vazio}</Paragrafo> : null}
      {linhas.data.map((linha) => (
        <View key={linha.id} style={[estilos.linha, { borderBottomColor: paleta.borda }]}>
          <Text style={[estilos.texto, { color: paleta.texto }]}>{linha.texto}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t.apagar}: ${linha.texto}`}
            onPress={() => apagar(linha.id)}
            style={estilos.apagar}>
            <Text style={[estilos.apagarTexto, { color: paleta.perigo }]}>{t.apagar}</Text>
          </Pressable>
        </View>
      ))}
    </>
  );
}

export function TesteSincronizacao() {
  const banco = usePowerSyncOrNull();
  if (!enderecoDoSync()) return <Aviso tipo="erro">{textos.sincronizacao.semEndereco}</Aviso>;
  if (!banco) return <Carregando texto={textos.app.carregando} />;
  return (
    <>
      <Situacao />
      <Paragrafo secundario>{textos.sincronizacao.explicacao}</Paragrafo>
      <Lista />
    </>
  );
}

const estilos = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  texto: { flex: 1, fontSize: 16 },
  apagar: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  apagarTexto: { fontSize: 16, fontWeight: '600' },
});
