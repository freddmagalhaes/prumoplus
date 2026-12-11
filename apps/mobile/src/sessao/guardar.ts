// Preferência e marca de tempo do bloqueio, guardadas no aparelho.
import * as SecureStore from 'expo-secure-store';

const MINUTOS = 'prumoplus.bloqueio-minutos';
const ULTIMO_USO = 'prumoplus.ultimo-uso';

export async function lerMinutosGuardados(): Promise<string | null> {
  return SecureStore.getItemAsync(MINUTOS);
}

export async function guardarMinutos(valor: number): Promise<void> {
  await SecureStore.setItemAsync(MINUTOS, String(valor));
}

export async function lerUltimoUso(): Promise<number | null> {
  const texto = await SecureStore.getItemAsync(ULTIMO_USO);
  return texto === null ? null : Number(texto);
}

export async function guardarUltimoUso(momento: number): Promise<void> {
  await SecureStore.setItemAsync(ULTIMO_USO, String(momento));
}
