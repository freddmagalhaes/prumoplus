// Guarda a sessão do Supabase no Keychain (iOS) e Keystore (Android) via SecureStore.
// O SecureStore limita cada valor a cerca de 2 KB, então a sessão é dividida em partes.
import * as SecureStore from 'expo-secure-store';

const TAMANHO_DA_PARTE = 1800;

const chaveDaParte = (chave: string, indice: number) => `${chave}.${indice}`;
const chaveDaContagem = (chave: string) => `${chave}.partes`;

async function apagar(chave: string): Promise<void> {
  const contagem = Number((await SecureStore.getItemAsync(chaveDaContagem(chave))) ?? '0');
  for (let i = 0; i < contagem; i++) {
    await SecureStore.deleteItemAsync(chaveDaParte(chave, i));
  }
  await SecureStore.deleteItemAsync(chaveDaContagem(chave));
}

export const armazenamentoDaSessao = {
  async getItem(chave: string): Promise<string | null> {
    const contagem = await SecureStore.getItemAsync(chaveDaContagem(chave));
    if (contagem === null) return null;
    const partes: string[] = [];
    for (let i = 0; i < Number(contagem); i++) {
      const parte = await SecureStore.getItemAsync(chaveDaParte(chave, i));
      if (parte === null) return null;
      partes.push(parte);
    }
    return partes.join('');
  },
  async setItem(chave: string, valor: string): Promise<void> {
    await apagar(chave);
    const total = Math.ceil(valor.length / TAMANHO_DA_PARTE);
    for (let i = 0; i < total; i++) {
      await SecureStore.setItemAsync(
        chaveDaParte(chave, i),
        valor.slice(i * TAMANHO_DA_PARTE, (i + 1) * TAMANHO_DA_PARTE),
      );
    }
    await SecureStore.setItemAsync(chaveDaContagem(chave), String(total));
  },
  removeItem: apagar,
};
