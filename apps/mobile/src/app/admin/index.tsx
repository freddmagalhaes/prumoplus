import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { lerAcademia, lerResumo, type Academia, type ResumoDaAcademia } from '@/admin/dados';
import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import {
  Aviso,
  Botao,
  Carregando,
  GradeDeIndicadores,
  Indicador,
  ItemDeLista,
  Paragrafo,
  Tela,
} from '@/componentes/ui';
import { textos } from '@/i18n';

// Painel da academia (wireframe Admin-Painel): contagens e menu de administração.
export default function PainelDaAcademia() {
  const t = textos.admin;
  const router = useRouter();
  const academiaId = useAcademiaAdministrada();
  const [academia, setAcademia] = useState<Academia | null>(null);
  const [resumo, setResumo] = useState<ResumoDaAcademia | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!academiaId) return;
    let ativo = true;
    Promise.all([lerAcademia(academiaId), lerResumo(academiaId)])
      .then(([lida, contagens]) => {
        if (!ativo) return;
        setAcademia(lida);
        setResumo(contagens);
      })
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => {
      ativo = false;
    };
  }, [academiaId]);

  if (!erro && (!academia || !resumo)) return <Carregando texto={textos.app.carregando} />;

  return (
    <Tela titulo={academia?.nome ?? t.painel}>
      <Paragrafo secundario>{t.painel}</Paragrafo>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {resumo ? (
        <>
          <GradeDeIndicadores>
            <Indicador valor={resumo.unidades} rotulo={t.unidades} />
            <Indicador valor={resumo.profissionais} rotulo={t.profissionais} />
            <Indicador valor={resumo.alunos} rotulo={t.alunos} />
            <Indicador valor={resumo.pedidosLgpdAbertos} rotulo={t.pedidosLgpd} />
          </GradeDeIndicadores>
          <Paragrafo secundario>{t.soContagens}</Paragrafo>
        </>
      ) : null}
      <Paragrafo>{t.gerenciar}</Paragrafo>
      <ItemDeLista titulo={t.unidades} descricao={t.unidadesDescricao} onPress={() => router.push('/admin/unidades')} />
      <ItemDeLista titulo={t.equipe} descricao={t.equipeDescricao} onPress={() => router.push('/admin/equipe')} />
      <ItemDeLista titulo={t.marca} descricao={t.marcaDescricao} onPress={() => router.push('/admin/marca')} />
      <Paragrafo secundario>{t.emBreve}</Paragrafo>
      <Botao titulo={t.voltarInicio} variante="secundario" onPress={() => router.replace('/')} />
    </Tela>
  );
}
