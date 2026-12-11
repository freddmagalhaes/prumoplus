// Banco local criptografado (SQLCipher) e sincronização com o PowerSync.
// Só no celular e no tablet; no navegador vale banco.web.ts (sem dados locais).
import { PowerSyncDatabase, type UploadMutationsOptions } from '@powersync/react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { supabase } from '@/lib/supabase';

import { erroDefinitivo, gravacaoDaOperacao, type Gravacao } from './envio';
import { esquemaLocal } from './esquema';

export const sincronizacaoDisponivel = true;

const CHAVE_DO_BANCO = 'prumoplus.chave-banco-local';
let banco: PowerSyncDatabase | null = null;

export function enderecoDoSync(): string | undefined {
  return process.env.EXPO_PUBLIC_POWERSYNC_URL;
}

// Uma chave por aparelho, gerada na primeira vez e guardada no Keychain/Keystore,
// disponível só com o aparelho desbloqueado e sem ir para backups.
async function chaveDoBanco(): Promise<string> {
  const opcoes = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  const existente = await SecureStore.getItemAsync(CHAVE_DO_BANCO, opcoes);
  if (existente) return existente;
  const bytes = await Crypto.getRandomBytesAsync(32);
  const nova = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(CHAVE_DO_BANCO, nova, opcoes);
  return nova;
}

export async function abrirBanco(): Promise<PowerSyncDatabase> {
  if (banco) return banco;
  const encryptionKey = await chaveDoBanco();
  banco = new PowerSyncDatabase({
    schema: esquemaLocal,
    database: { dbFilename: 'prumoplus.db', sqliteOptions: { encryptionKey } },
  });
  await banco.init();
  return banco;
}

async function aplicar(gravacao: Gravacao): Promise<void> {
  const tabela = supabase().from(gravacao.tabela);
  const { error } =
    gravacao.tipo === 'gravar'
      ? await tabela.upsert(gravacao.linha)
      : gravacao.tipo === 'alterar'
        ? await tabela.update(gravacao.campos).eq('id', gravacao.id)
        : await tabela.delete().eq('id', gravacao.id);
  if (error) throw error;
}

// Envia as alterações do aparelho ao Supabase, uma transação por vez, na ordem.
// As regras de acesso (RLS) do banco decidem o que é aceito.
async function enviarAlteracoes({ database }: UploadMutationsOptions): Promise<void> {
  const transacao = await database.getNextCrudTransaction();
  if (!transacao) return;
  for (const operacao of transacao.crud) {
    try {
      await aplicar(gravacaoDaOperacao(operacao));
    } catch (erro) {
      if (!erroDefinitivo(erro)) throw erro; // rede ou servidor: o PowerSync tenta de novo
      await database.execute(
        `INSERT INTO envio_recusado (id, tabela, operacao, registro_id, dados, erro, ocorrido_em)
         VALUES (uuid(), ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`,
        [
          operacao.table,
          operacao.op,
          operacao.id,
          JSON.stringify(operacao.opData ?? null),
          JSON.stringify({ code: (erro as { code?: string }).code, message: (erro as Error).message }),
        ],
      );
    }
  }
  await transacao.complete();
}

export async function conectar(): Promise<void> {
  const endereco = enderecoDoSync();
  if (!endereco) return;
  const local = await abrirBanco();
  await local.connect({
    powerSyncEndpoint: endereco,
    authenticator: {
      async resolveCredentials() {
        const { data } = await supabase().auth.getSession();
        if (!data.session) throw new Error('sem sessão');
        return data.session.access_token;
      },
      invalidateCredentials() {
        void supabase().auth.refreshSession();
      },
    },
    upload: enviarAlteracoes,
  });
}

/** Ao sair: para a sincronização e apaga os dados locais (LGPD, M1-08). */
export async function desconectarEApagar(): Promise<void> {
  if (!banco) return;
  await banco.disconnectAndClear();
}

/**
 * Apaga os dados locais mesmo com o banco fechado: usado ao abrir o app sem
 * sessão (saída forçada, aparelho encerrado em "Meus aparelhos").
 */
export async function apagarDadosLocais(): Promise<void> {
  const aberto = await abrirBanco();
  await aberto.disconnectAndClear();
}

export function bancoAberto(): PowerSyncDatabase | null {
  return banco;
}
