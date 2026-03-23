# FinanzasCL — Código fuente

## Stack
React Native + Expo (web) · expo-router · Zustand · Supabase · PDF.js

## Estructura
```
app/
  _layout.tsx              ← layout raíz, carga sesión Supabase
  upload.tsx               ← modal de subida y parsing del PDF
  (tabs)/
    _layout.tsx            ← barra de navegación inferior
    index.tsx              ← Dashboard principal
    gastos.tsx             ← Lista de transacciones
    cuotas.tsx             ← Línea de tiempo de deudas
    simular.tsx            ← Simulador de prepago
    metas.tsx              ← Metas de ahorro

components/
  TooltipBubble.tsx        ← Burbuja genérica + ícono (?)
  CuotaRow.tsx             ← Fila con tooltip inteligente (3 tipos)
  ConceptTooltip.tsx       ← Tooltips de conceptos (CAE, cupo, mínimo)

lib/
  pdfParser.ts             ← Parser del estado de cuenta Santander
  categorizer.ts           ← Detección tipo de cuota + categorización
  calculos.ts              ← Cálculos financieros puros (testeable)

store/
  useFinanzasStore.ts      ← Estado global Zustand

services/
  supabase.ts              ← Auth + persistencia en Supabase

constants/
  theme.ts                 ← Paleta de colores y espaciado

types/
  index.ts                 ← Todos los tipos TypeScript
```

## Setup
```bash
npx expo install zustand @react-native-async-storage/async-storage
npx expo install @supabase/supabase-js
npx expo install @react-native-community/slider
npm install nanoid
```

## Variables de entorno (.env.local)
```
EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
```

## Schema Supabase
```sql
create table user_data (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users not null unique,
  data       jsonb not null default '{}',
  updated_at timestamptz default now()
);
alter table user_data enable row level security;
create policy "users can only access own data"
  on user_data for all using (auth.uid() = user_id);
```

## PDF.js en web
Agregar en app/index.html (o index.html de Expo web):
```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
<script>pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';</script>
```
