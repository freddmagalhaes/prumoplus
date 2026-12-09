// Tabelas do banco local (SQLite) sincronizadas pelo PowerSync.
// Cada tabela aqui precisa estar na publicação "powersync" do Supabase e em
// infra/powersync/config/sync-config.yaml. O PowerSync cria a coluna id sozinho.
import { column, Schema, Table } from '@powersync/common';

const sincronizacao_teste = new Table({
  usuario_id: column.text,
  texto: column.text,
  criado_em: column.text,
  atualizado_em: column.text,
});

// Só no aparelho: alterações que o Supabase recusou de vez (regra de acesso,
// dado inválido). Ficam guardadas para revisão em vez de sumirem.
const envio_recusado = new Table(
  {
    tabela: column.text,
    operacao: column.text,
    registro_id: column.text,
    dados: column.text,
    erro: column.text,
    ocorrido_em: column.text,
  },
  { localOnly: true },
);

export const esquemaLocal = new Schema({ sincronizacao_teste, envio_recusado });
