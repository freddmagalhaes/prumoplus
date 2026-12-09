import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Testes só da lógica sem React Native (src/**/*.test.ts).
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // Também as regras compartilhadas com as funções do servidor (supabase/functions).
    include: ['src/**/*.test.ts', '../../supabase/functions/**/*.test.ts'],
  },
});
