// app/_layout.tsx
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFinanzasStore } from '@/store/useFinanzasStore';
import { cargarData, supabase } from '@/services/supabase';

export default function RootLayout() {
  const { setPeriodos, setCategorias, setCargando } = useFinanzasStore();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session) {
          setCargando(true);
          try {
            const data = await cargarData();
            if (data) {
              setPeriodos(data.periodos);
              setCategorias(data.categorias);
            }
          } finally {
            setCargando(false);
          }
        }
      }
    );
    return () => subscription.unsubscribe();
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)"  options={{ headerShown: false }} />
        <Stack.Screen name="upload"  options={{ presentation: 'modal' }} />
        <Stack.Screen name="onboard" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────