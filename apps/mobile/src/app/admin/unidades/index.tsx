import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { listarUnidades, type Unidade } from '@/admin/dados';
import { FUSOS_DO_BRASIL } from '@/admin/regras';
import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Carregando, ItemDeLista, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

const rotuloDoFuso = (valor: string) => FUSOS_DO_BRASIL.find((f) => f.valor === valor)?.rotulo ?? valor;

export default function ListaDeUnidades() {
  const t = textos.admin;
  const router = useRouter();
  const academiaId = useAcademiaAdministrada();
  const [unidades, setUnidades] = useState<Unidade[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Relê ao voltar do formulário.
  useFocusEffect(
    useCallback(() => {
      if (!academiaId) return;
      let ativo = true;
      listarUnidades(academiaId)
        .then((lidas) => ativo && setUnidades(lidas))
        .catch((e) => ativo && setErro(mensagemDeErro(e)));
      return () => {
        ativo = false;
      };
    }, [academiaId]),
  );

  if (!erro && !unidades) return <Carregando texto={textos.app.carregando} />;

  return (
    <Tela titulo={t.unidades}>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      {unidades && unidades.length === 0 ? <Aviso tipo="aviso">{t.nenhumaUnidade}</Aviso> : null}
      {unidades?.map((unidade) => (
        <ItemDeLista
          key={unidade.id}
          titulo={unidade.nome}
          descricao={[unidade.endereco, rotuloDoFuso(unidade.fusoHorario)].filter(Boolean).join(' · ')}
          onPress={() => router.push({ pathname: '/admin/unidades/[id]', params: { id: unidade.id } })}
        />
      ))}
      <Botao titulo={t.novaUnidade} onPress={() => router.push('/admin/unidades/nova')} />
      <Botao titulo={t.voltarPainel} variante="secundario" onPress={() => router.replace('/admin')} />
    </Tela>
  );
}
