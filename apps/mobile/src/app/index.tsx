import { useRouter } from 'expo-router';

import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Aviso, Botao, Carregando, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

// Início provisório: confirma quem entrou, com quais papéis e em que nível.
// As áreas de cada perfil entram nos próximos módulos.
export default function Inicio() {
  const { etapa, nome, papeis, nivelAtual, sair } = useAcesso();
  const t = textos.inicio;
  const router = useRouter();
  if (etapa === 'carregando') return <Carregando texto={textos.app.carregando} />;

  return (
    <Tela titulo={t.ola.replace('{nome}', nome ?? '')}>
      <Paragrafo secundario>{textos.app.subtitulo}</Paragrafo>
      {papeis.length === 0 ? (
        <Aviso tipo="aviso">{t.semPapel}</Aviso>
      ) : (
        <>
          <Paragrafo>{t.seusPapeis}</Paragrafo>
          {papeis.map((papel) => (
            <Paragrafo key={papel}>• {t.papeis[papel] ?? papel}</Paragrafo>
          ))}
        </>
      )}
      {nivelAtual === 'aal2' ? <Aviso tipo="sucesso">{t.segundoFatorAtivo}</Aviso> : null}
      <Paragrafo secundario>{textos.app.fase}</Paragrafo>
      {papeis.length > 0 ? (
        <Botao titulo={textos.sincronizacao.abrir} onPress={() => router.push('/sincronizacao')} />
      ) : null}
      <Botao titulo={t.sair} variante="secundario" onPress={sair} />
    </Tela>
  );
}
