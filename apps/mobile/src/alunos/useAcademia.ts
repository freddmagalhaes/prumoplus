import { useAcesso } from '@/auth/ProvedorDeAcesso';

import { academiasDaEquipe } from './regras';

/**
 * Academia em que a pessoa atende alunos (profissional) ou administra.
 * Com mais de uma, usa a primeira; a troca entre academias entra quando houver
 * redes com várias organizações.
 */
export function useAcademiaDaEquipe(): { organizacaoId: string; administra: boolean } | null {
  const { vinculos } = useAcesso();
  return academiasDaEquipe(vinculos)[0] ?? null;
}
