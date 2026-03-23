// Estado global con Zustand.
// Un solo store para toda la app — sin Context, sin Redux.
// Los selectores derivados (disponibleMes, etc.) se calculan aquí.

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Periodo, Categoria, Meta, UserData, ResumenMes } from '@/types';
import { CATEGORY_COLORS } from '@/constants/theme';

// Categorías por defecto — se sobrescriben con las del usuario
const CATEGORIAS_DEFAULT: Categoria[] = [
  { id: 'cuotas',       nombre: 'Cuotas',        color: CATEGORY_COLORS.cuotas,       comerciosAsociados: [] },
  { id: 'supermercado', nombre: 'Supermercado',   color: CATEGORY_COLORS.supermercado, comerciosAsociados: ['JUMBO','LIDER','UNIMARC','SANTA ISABEL','TOTTUS'] },
  { id: 'transporte',   nombre: 'Transporte',     color: CATEGORY_COLORS.transporte,   comerciosAsociados: ['UBER','PAYU *UBER'] },
  { id: 'bencina',      nombre: 'Bencina',        color: CATEGORY_COLORS.bencina,      comerciosAsociados: ['COPEC','PETROBRAS','SHELL','COPEC APP'] },
  { id: 'restaurants',  nombre: 'Restaurants',    color: CATEGORY_COLORS.restaurants,  comerciosAsociados: ['BURGERY','TOMMY BEANS','KFC','MELBOURNE'] },
  { id: 'delivery',     nombre: 'Delivery',       color: CATEGORY_COLORS.delivery,     comerciosAsociados: ['PEDIDOSYA','RAPPI','PAYU *UBER EATS'] },
  { id: 'salud',        nombre: 'Salud',          color: CATEGORY_COLORS.salud,        comerciosAsociados: ['CLINICA','FARMACIA','DR.'] },
  { id: 'streaming',    nombre: 'Streaming',      color: CATEGORY_COLORS.streaming,    comerciosAsociados: ['PRIME VIDEO','NETFLIX','SPOTIFY','DLOCAL'] },
  { id: 'otros',        nombre: 'Otros',          color: CATEGORY_COLORS.otros,        comerciosAsociados: [] },
];

interface FinanzasState {
  // Datos
  periodos:    Periodo[];
  categorias:  Categoria[];
  metas:       Meta[];
  reglas:      { comercio: string; categoriaId: string }[];

  // UI state
  periodoActivoId: string | null;
  cargando:        boolean;
  error:           string | null;

  // Acciones
  setPeriodos:      (periodos: Periodo[]) => void;
  addPeriodo:       (periodo: Periodo) => void;
  setPeriodoActivo: (id: string) => void;
  setCategorias:    (cats: Categoria[]) => void;
  addRegla:         (comercio: string, categoriaId: string) => void;
  addMeta:          (meta: Meta) => void;
  updateMeta:       (id: string, aporte: { fecha: string; monto: number }) => void;
  setCargando:      (v: boolean) => void;
  setError:         (msg: string | null) => void;
  reset:            () => void;

  // Selectores derivados (computed)
  getPeriodoActivo: () => Periodo | undefined;
  getResumenMes:    () => ResumenMes | null;
  getCuotasActivas: () => import('@/types').Transaccion[];
}

export const useFinanzasStore = create<FinanzasState>()(
  persist(
    (set, get) => ({
      // Estado inicial
      periodos:        [],
      categorias:      CATEGORIAS_DEFAULT,
      metas:           [],
      reglas:          [],
      periodoActivoId: null,
      cargando:        false,
      error:           null,

      // ── Acciones ───────────────────────────────────────────────────────
      setPeriodos: (periodos) => {
        set({ periodos });
        // Activar el más reciente por defecto
        if (periodos.length > 0 && !get().periodoActivoId) {
          const ultimo = periodos.sort((a, b) =>
            b.anio !== a.anio ? b.anio - a.anio : b.mes - a.mes
          )[0];
          set({ periodoActivoId: ultimo.id });
        }
      },

      addPeriodo: (periodo) => {
        const existe = get().periodos.find(p => p.id === periodo.id);
        if (existe) {
          set(s => ({ periodos: s.periodos.map(p => p.id === periodo.id ? periodo : p) }));
        } else {
          set(s => ({ periodos: [...s.periodos, periodo], periodoActivoId: periodo.id }));
        }
      },

      setPeriodoActivo: (id) => set({ periodoActivoId: id }),

      setCategorias: (categorias) => set({ categorias }),

      addRegla: (comercio, categoriaId) => {
        const reglas = get().reglas.filter(r => r.comercio !== comercio);
        set({ reglas: [...reglas, { comercio, categoriaId }] });
      },

      addMeta: (meta) =>
        set(s => ({ metas: [...s.metas, meta] })),

      updateMeta: (id, aporte) =>
        set(s => ({
          metas: s.metas.map(m =>
            m.id === id ? { ...m, aportes: [...m.aportes, aporte] } : m
          )
        })),

      setCargando: (v) => set({ cargando: v }),
      setError:    (msg) => set({ error: msg }),
      reset:       () => set({ periodos: [], metas: [], reglas: [], periodoActivoId: null }),

      // ── Selectores derivados ───────────────────────────────────────────
      getPeriodoActivo: () => {
        const { periodos, periodoActivoId } = get();
        return periodos.find(p => p.id === periodoActivoId);
      },

      getResumenMes: () => {
        const periodo = get().getPeriodoActivo();
        if (!periodo) return null;

        const cuotasMes = get().getCuotasActivas()
          .reduce((sum, t) => {
            const cuotaVal = t.montoOriginal && t.cuotasTotales
              ? t.montoOriginal / t.cuotasTotales
              : Math.abs(t.monto);
            return sum + cuotaVal;
          }, 0);

        return {
          disponible:       periodo.ingresoNeto - cuotasMes,
          totalCuotasMes:   cuotasMes,
          pctCupoUsado:     Math.round((periodo.cupoUtilizado / periodo.cupoTotal) * 100),
          pctCuotasIngreso: Math.round((cuotasMes / periodo.ingresoNeto) * 100),
          pagadoTotal:      periodo.totalPagado >= periodo.totalFacturado,
        };
      },

      getCuotasActivas: () => {
        const periodo = get().getPeriodoActivo();
        if (!periodo) return [];
        return periodo.transacciones.filter(t => t.esCuota);
      },
    }),
    {
      name:    'finanzascl-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Solo persistir datos, no estado de UI
      partialize: (state) => ({
        periodos:   state.periodos,
        categorias: state.categorias,
        metas:      state.metas,
        reglas:     state.reglas,
      }),
    }
  )
);