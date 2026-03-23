// Persistencia en Supabase.
// Guarda y recupera toda la data del usuario en una sola fila
// de la tabla user_data usando la columna jsonb 'data'.
//
// Schema esperado en Supabase:
//   create table user_data (
//     id         uuid primary key default gen_random_uuid(),
//     user_id    uuid references auth.users not null unique,
//     data       jsonb not null default '{}',
//     updated_at timestamptz default now()
//   );
//   alter table user_data enable row level security;
//   create policy "users can only access own data"
//     on user_data for all using (auth.uid() = user_id);

import { createClient } from '@supabase/supabase-js';
import type { UserData } from '@/types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Guarda toda la data del usuario en Supabase (upsert).
 * Se llama después de cada cambio significativo en el store.
 */
export async function guardarData(data: UserData): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('No hay sesión activa');

  const { error } = await supabase
    .from('user_data')
    .upsert(
      { user_id: user.id, data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );

  if (error) throw error;
}

/**
 * Carga la data del usuario desde Supabase.
 * Se llama al iniciar la app si hay sesión activa.
 */
export async function cargarData(): Promise<UserData | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('user_id', user.id)
    .single();

  if (error || !data) return null;
  return data.data as UserData;
}

/**
 * Inicia sesión con magic link (email sin contraseña).
 * El usuario recibe un link al correo, lo toca y queda autenticado.
 */
export async function loginConEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) throw error;
}

export async function cerrarSesion(): Promise<void> {
  await supabase.auth.signOut();
}