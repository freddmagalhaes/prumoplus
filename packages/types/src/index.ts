// Tipos compartilhados entre app, web e funções do servidor.

/** Perfis de acesso definidos no entregável 2 (requisitos do MVP). */
export const PERFIS = [
  'plataforma',
  'administrador',
  'profissional',
  'autonomo',
  'aluno',
  'responsavel',
] as const;

export type Perfil = (typeof PERFIS)[number];
