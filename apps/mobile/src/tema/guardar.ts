// Guarda a escolha de tema no aparelho (não é dado sensível).
import * as SecureStore from 'expo-secure-store';

const CHAVE = 'prumoplus.tema';

export async function lerEscolha(): Promise<string | null> {
  return SecureStore.getItemAsync(CHAVE);
}

export async function gravarEscolha(valor: string): Promise<void> {
  await SecureStore.setItemAsync(CHAVE, valor);
}
