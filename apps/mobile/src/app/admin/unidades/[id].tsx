import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { editarUnidade, lerUnidade, type Unidade } from '@/admin/dados';
import { FormularioDeUnidade } from '@/admin/FormularioDeUnidade';
import { mensagemDeErro } from '@/auth/erros';
import { Aviso, Botao, Carregando, Tela } from '@/componentes/ui';
import { textos } from '@/i18n';

export default function EditarUnidade() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [unidade, setUnidade] = useState<Unidade | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);
  const voltar = () => router.replace('/admin/unidades');

  useEffect(() => {
    let ativo = true;
    lerUnidade(id)
      .then((lida) => ativo && setUnidade(lida))
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => {
      ativo = false;
    };
  }, [id]);

  if (erro || unidade === null) {
    return (
      <Tela titulo={textos.admin.editarUnidade}>
        <Aviso tipo="erro">{erro ?? textos.admin.unidadeNaoEncontrada}</Aviso>
        <Botao titulo={textos.admin.unidades} variante="secundario" onPress={voltar} />
      </Tela>
    );
  }
  if (unidade === undefined) return <Carregando texto={textos.app.carregando} />;

  return (
    <FormularioDeUnidade
      titulo={textos.admin.editarUnidade}
      inicial={unidade}
      gravar={(dados) => editarUnidade(unidade.id, dados)}
      aoTerminar={voltar}
    />
  );
}
