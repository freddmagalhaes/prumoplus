import { useRouter } from 'expo-router';

import { criarUnidade } from '@/admin/dados';
import { FormularioDeUnidade } from '@/admin/FormularioDeUnidade';
import { useAcademiaAdministrada } from '@/admin/useAcademia';
import { textos } from '@/i18n';

export default function NovaUnidade() {
  const router = useRouter();
  const academiaId = useAcademiaAdministrada();
  return (
    <FormularioDeUnidade
      titulo={textos.admin.novaUnidade}
      gravar={(dados) => criarUnidade(academiaId ?? '', dados)}
      aoTerminar={() => router.replace('/admin/unidades')}
    />
  );
}
