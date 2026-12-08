// No navegador a sessão fica no localStorage. Durante a geração estática das páginas
// (sem window) não há sessão a guardar.
const semJanela = typeof window === 'undefined';

export const armazenamentoDaSessao = {
  async getItem(chave: string): Promise<string | null> {
    return semJanela ? null : window.localStorage.getItem(chave);
  },
  async setItem(chave: string, valor: string): Promise<void> {
    if (!semJanela) window.localStorage.setItem(chave, valor);
  },
  async removeItem(chave: string): Promise<void> {
    if (!semJanela) window.localStorage.removeItem(chave);
  },
};
