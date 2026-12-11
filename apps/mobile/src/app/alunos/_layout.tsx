import { Redirect, Stack } from 'expo-router';

import { useAcademiaDaEquipe } from '@/alunos/useAcademia';

// Alunos: só para a equipe (administrador, autônomo ou profissional). O banco
// aplica a mesma regra: cada profissional vê os próprios alunos (RLS).
export default function LayoutDosAlunos() {
  const academia = useAcademiaDaEquipe();
  if (!academia) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
