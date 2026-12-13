import { useRouter } from 'expo-router';

import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { useAcademiaDaEquipe } from '@/alunos/useAcademia';
import { useAcesso } from '@/auth/ProvedorDeAcesso';
import { Alternador, Aviso, Botao, Carregando, Paragrafo, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';
import type { EscolhaDeTema } from '@/tema/escolha';
import { useTema } from '@/tema/ProvedorDeTema';

// Início provisório: confirma quem entrou, com quais papéis e em que nível.
// As áreas de cada perfil entram nos próximos módulos.
export default function Inicio() {
  const { etapa, nome, papeis, nivelAtual, sair } = useAcesso();
  const t = textos.inicio;
  const { escolha, escolher } = useTema();
  const router = useRouter();
  const academiaAdministrada = useAcademiaAdministrada();
  const academiaDaEquipe = useAcademiaDaEquipe();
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
      {academiaDaEquipe ? <Botao titulo={textos.alunos.abrir} onPress={() => router.push('/alunos')} /> : null}
      {academiaAdministrada ? <Botao titulo={textos.admin.abrir} onPress={() => router.push('/admin')} /> : null}
      <Botao titulo={textos.aparelhos.abrir} variante="secundario" onPress={() => router.push('/conta/aparelhos')} />
      <Paragrafo>{textos.tema.titulo}</Paragrafo>
      <Alternador<EscolhaDeTema>
        opcoes={[
          { valor: 'sistema', rotulo: textos.tema.sistema },
          { valor: 'claro', rotulo: textos.tema.claro },
          { valor: 'escuro', rotulo: textos.tema.escuro },
        ]}
        valor={escolha}
        onChange={escolher}
      />
      <Paragrafo secundario>{textos.app.fase}</Paragrafo>
      <Botao titulo={t.sair} variante="secundario" onPress={sair} />
    </Tela>
  );
}
