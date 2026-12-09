import { Redirect, Stack } from 'expo-router';

import { useAcademiaAdministrada } from '@/admin/useAcademia';

// Área de administração: só para quem administra uma academia (administrador
// ou autônomo). O banco aplica a mesma regra nas gravações (RLS).
export default function LayoutDaAdministracao() {
  const academia = useAcademiaAdministrada();
  if (!academia) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
