// No navegador a escolha de tema fica no localStorage (não é dado sensível).
const CHAVE = 'prumoplus.tema';

export async function lerEscolha(): Promise<string | null> {
  try {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(CHAVE);
  } catch {
    return null;
  }
}

export async function gravarEscolha(valor: string): Promise<void> {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(CHAVE, valor);
  } catch {
    // Navegador sem armazenamento: a escolha vale só nesta visita.
  }
}
