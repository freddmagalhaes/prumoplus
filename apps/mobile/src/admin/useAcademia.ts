import { useAcesso } from '@/auth/ProvedorDeAcesso';

import { academiasAdministradas } from './regras';

/**
 * Academia que o usuário administra. Com mais de uma, usa a primeira; a troca
 * entre academias entra quando houver redes com várias organizações.
 */
export function useAcademiaAdministrada(): string | null {
  const { vinculos } = useAcesso();
  return academiasAdministradas(vinculos)[0] ?? null;
}
