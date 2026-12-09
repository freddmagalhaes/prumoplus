// Liga a sincronização quando o acesso está liberado (sessão com o nível exigido)
// e entrega o banco local às telas pelos hooks do PowerSync (useQuery, useStatus).
import type { CommonPowerSyncDatabase } from '@powersync/common';
import { PowerSyncContext } from '@powersync/react';
import { useEffect, useState, type ReactNode } from 'react';

import { useAcesso } from '@/auth/ProvedorDeAcesso';

import { abrirBanco, conectar, sincronizacaoDisponivel } from './banco';

export function ProvedorDeSincronizacao({ children }: { children: ReactNode }) {
  const { etapa, sessao } = useAcesso();
  const [banco, setBanco] = useState<CommonPowerSyncDatabase | null>(null);
  const usuario = sessao?.user.id;

  useEffect(() => {
    if (!sincronizacaoDisponivel || etapa !== 'liberado' || !usuario) return;
    let ativo = true;
    abrirBanco()
      .then((aberto) => {
        if (ativo) setBanco(aberto);
        return conectar();
      })
      .catch(() => {
        // Sem conexão ou sem endereço do sync: o banco local segue usável e o
        // PowerSync tenta de novo sozinho quando a conexão volta.
      });
    return () => {
      ativo = false;
    };
  }, [etapa, usuario]);

  return <PowerSyncContext.Provider value={banco}>{children}</PowerSyncContext.Provider>;
}
