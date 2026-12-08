// Cliente do Supabase do app. Usa só a chave publicável (sb_publishable_);
// a proteção dos dados está nas regras de acesso (RLS) do banco.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { armazenamentoDaSessao } from './armazenamento-sessao';

let cliente: SupabaseClient | null = null;

export function configuracaoPresente(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

// Criado na primeira chamada, nunca durante a geração estática das páginas web.
export function supabase(): SupabaseClient {
  if (cliente) return cliente;
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const chave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) {
    throw new Error('EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY são obrigatórias');
  }
  cliente = createClient(url, chave, {
    auth: {
      storage: armazenamentoDaSessao,
      autoRefreshToken: true,
      persistSession: true,
      // O retorno do link mágico é tratado na tela auth/retorno, igual em todas as plataformas.
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });

  // No celular, renova o token só com o app em primeiro plano (recomendação do Supabase).
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (estado) => {
      if (estado === 'active') cliente?.auth.startAutoRefresh();
      else cliente?.auth.stopAutoRefresh();
    });
  }
  return cliente;
}
