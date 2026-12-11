// No navegador não há banco local: os dados vêm direto do Supabase e nada de
// saúde fica salvo no computador (decisão de 09/12/2026).
import type { PowerSyncDatabase } from '@powersync/react-native';

export const sincronizacaoDisponivel = false;

export function enderecoDoSync(): string | undefined {
  return undefined;
}

export async function abrirBanco(): Promise<PowerSyncDatabase> {
  throw new Error('Banco local indisponível no navegador');
}

export async function conectar(): Promise<void> {}

export async function desconectarEApagar(): Promise<void> {}

export async function apagarDadosLocais(): Promise<void> {}

export function bancoAberto(): PowerSyncDatabase | null {
  return null;
}
