// app/(tabs)/index.tsx
// Dashboard principal — pantalla de inicio de FinanzasCL
//
// Estructura (de arriba a abajo):
//   1. Header con selector de período
//   2. HeroCard — dinero disponible
//   3. Semáforos — 3 indicadores de salud
//   4. Barras de categoría con presupuesto
//   5. Cuotas próximas a terminar
//   6. FAB — agregar gasto manual

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useFinanzasStore } from '@/store/useFinanzasStore';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import type { Periodo, Transaccion } from '@/types';

// ─── Formateo de moneda ────────────────────────────────────────────────────
function fmt(n: number): string {
  return new Intl.NumberFormat('es-CL', {
    style:    'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

function fmtK(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000)     return `$${Math.round(n / 1_000)}k`;
  return fmt(n);
}

// ─── Tipos internos ────────────────────────────────────────────────────────
interface CatGasto {
  id:         string;
  nombre:     string;
  color:      string;
  monto:      number;
  presupuesto:number;
  pct:        number;      // 0-100 relativo al máximo de la lista
  pasado:     boolean;     // superó el presupuesto
}

// ─── Subcomponente: Header con selector de período ─────────────────────────
interface HeaderProps {
  periodo:    Periodo;
  periodos:   Periodo[];
  onPrev:     () => void;
  onNext:     () => void;
  canPrev:    boolean;
  canNext:    boolean;
}

function Header({ periodo, onPrev, onNext, canPrev, canNext }: HeaderProps) {
  const label = new Date(periodo.anio, periodo.mes - 1)
    .toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })
    .replace(/^\w/, c => c.toUpperCase());

  return (
    <View style={s.header}>
      <TouchableOpacity
        onPress={onPrev}
        disabled={!canPrev}
        hitSlop={12}
        style={[s.navBtn, !canPrev && s.navBtnDisabled]}
      >
        <Text style={[s.navArrow, !canPrev && s.navArrowDisabled]}>‹</Text>
      </TouchableOpacity>

      <Text style={s.headerPeriod}>{label}</Text>

      <TouchableOpacity
        onPress={onNext}
        disabled={!canNext}
        hitSlop={12}
        style={[s.navBtn, !canNext && s.navBtnDisabled]}
      >
        <Text style={[s.navArrow, !canNext && s.navArrowDisabled]}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push('/upload')}
        style={s.uploadBtn}
        hitSlop={8}
      >
        <Text style={s.uploadBtnText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Subcomponente: Hero card ──────────────────────────────────────────────
interface HeroCardProps {
  disponible:    number;
  ingresoNeto:   number;
  totalCuotas:   number;
}

function HeroCard({ disponible, ingresoNeto, totalCuotas }: HeroCardProps) {
  const positivo = disponible >= 0;
  return (
    <View style={s.heroCard}>
      <Text style={s.heroLabel}>Disponible este mes</Text>
      <Text style={[s.heroAmount, { color: positivo ? COLORS.success : COLORS.danger }]}>
        {fmt(disponible)}
      </Text>
      <Text style={s.heroSub}>
        después de cuotas · ingreso {fmt(ingresoNeto)}
      </Text>
      {!positivo && (
        <View style={s.heroAlert}>
          <Text style={s.heroAlertText}>
            Tus cuotas superan tu ingreso declarado este mes
          </Text>
        </View>
      )}
    </View>
  );
}

// ─── Subcomponente: Semáforo individual ───────────────────────────────────
type Semaforo = { label: string; valor: string; estado: 'ok' | 'warn' | 'danger' };

const SEMAFORO_COLORS = {
  ok:     { bg: COLORS.successFill, text: COLORS.success },
  warn:   { bg: COLORS.warningFill, text: COLORS.warning },
  danger: { bg: COLORS.dangerFill,  text: COLORS.danger  },
} as const;

function SemaforoChip({ label, valor, estado }: Semaforo) {
  const { bg, text } = SEMAFORO_COLORS[estado];
  return (
    <View style={[s.semaforoChip, { backgroundColor: bg }]}>
      <Text style={[s.semaforoVal, { color: text }]}>{valor}</Text>
      <Text style={[s.semaforoLabel, { color: text }]}>{label}</Text>
    </View>
  );
}

// ─── Subcomponente: Barra de categoría ────────────────────────────────────
function CatBar({ cat }: { cat: CatGasto }) {
  const barWidth = Math.min(cat.pct, 100);
  const overflow = cat.pct > 100;

  return (
    <View style={s.catRow}>
      <View style={[s.catDot, { backgroundColor: cat.color }]} />
      <Text style={s.catName} numberOfLines={1}>{cat.nombre}</Text>

      <View style={s.catTrack}>
        <View
          style={[
            s.catFill,
            {
              width:           `${Math.min(barWidth, 100)}%`,
              backgroundColor: overflow ? COLORS.danger : cat.color,
            },
          ]}
        />
        {/* Línea de presupuesto — solo si hay presupuesto asignado */}
        {cat.presupuesto > 0 && (
          <View style={s.catBudgetLine} />
        )}
      </View>

      <Text style={[s.catAmount, overflow && { color: COLORS.danger }]}>
        {fmtK(cat.monto)}
      </Text>
    </View>
  );
}

// ─── Subcomponente: Cuota próxima a terminar ──────────────────────────────
function CuotaProxima({ t }: { t: Transaccion }) {
  if (!t.cuotaActual || !t.cuotasTotales) return null;
  const pct = Math.round((t.cuotaActual / t.cuotasTotales) * 100);
  const restantes = t.cuotasTotales - t.cuotaActual;

  return (
    <TouchableOpacity
      style={s.cuotaRow}
      onPress={() => router.push('/cuotas')}
      activeOpacity={0.7}
    >
      <View style={s.cuotaTop}>
        <Text style={s.cuotaNombre} numberOfLines={1}>{t.comercio}</Text>
        <View style={[
          s.cuotaBadge,
          { backgroundColor: restantes <= 2 ? COLORS.dangerFill : COLORS.warningFill },
        ]}>
          <Text style={[
            s.cuotaBadgeText,
            { color: restantes <= 2 ? COLORS.danger : COLORS.warning },
          ]}>
            {restantes} {restantes === 1 ? 'cuota' : 'cuotas'}
          </Text>
        </View>
      </View>
      <View style={s.cuotaTrack}>
        <View style={[s.cuotaFill, { width: `${pct}%`, backgroundColor: COLORS.accent }]} />
      </View>
    </TouchableOpacity>
  );
}

// ─── Pantalla principal ────────────────────────────────────────────────────
export default function DashboardScreen() {
  const {
    periodos,
    categorias,
    periodoActivoId,
    setPeriodoActivo,
    getResumenMes,
    getCuotasActivas,
    cargando,
  } = useFinanzasStore();

  const [refreshing, setRefreshing] = useState(false);

  // ── Navegación entre períodos ────────────────────────────────────────
  const periodosSorted = useMemo(
    () => [...periodos].sort((a, b) =>
      b.anio !== a.anio ? b.anio - a.anio : b.mes - a.mes
    ),
    [periodos]
  );

  const idx     = periodosSorted.findIndex(p => p.id === periodoActivoId);
  const periodo = periodosSorted[idx];
  const canPrev = idx < periodosSorted.length - 1;
  const canNext = idx > 0;

  const handlePrev = useCallback(() => {
    if (canPrev) setPeriodoActivo(periodosSorted[idx + 1].id);
  }, [idx, canPrev, periodosSorted]);

  const handleNext = useCallback(() => {
    if (canNext) setPeriodoActivo(periodosSorted[idx - 1].id);
  }, [idx, canNext, periodosSorted]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // Aquí iría la recarga desde Supabase si se quiere pull-to-refresh
    await new Promise(r => setTimeout(r, 800));
    setRefreshing(false);
  }, []);

  // ── Sin datos: redirigir a onboarding ───────────────────────────────
  if (!cargando && periodos.length === 0) {
    return (
      <View style={s.emptyContainer}>
        <Text style={s.emptyTitle}>Bienvenido a FinanzasCL</Text>
        <Text style={s.emptyBody}>
          Sube tu estado de cuenta para ver tu situación financiera en 30 segundos.
        </Text>
        <TouchableOpacity
          style={s.emptyBtn}
          onPress={() => router.push('/upload')}
        >
          <Text style={s.emptyBtnText}>Cargar estado de cuenta</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (cargando || !periodo) {
    return (
      <View style={s.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  // ── Datos derivados ──────────────────────────────────────────────────
  const resumen  = getResumenMes();
  const cuotas   = getCuotasActivas();

  // Semáforos
  const semaforos: Semaforo[] = [
    {
      label:  'Cupo usado',
      valor:  `${resumen?.pctCupoUsado ?? 0}%`,
      estado: (resumen?.pctCupoUsado ?? 0) > 85 ? 'danger'
            : (resumen?.pctCupoUsado ?? 0) > 60 ? 'warn'
            : 'ok',
    },
    {
      label:  'Cuotas/ing.',
      valor:  `${resumen?.pctCuotasIngreso ?? 0}%`,
      estado: (resumen?.pctCuotasIngreso ?? 0) > 35 ? 'danger'
            : (resumen?.pctCuotasIngreso ?? 0) > 20 ? 'warn'
            : 'ok',
    },
    {
      label:  'Pago',
      valor:  resumen?.pagadoTotal ? 'OK' : 'Pendiente',
      estado: resumen?.pagadoTotal ? 'ok' : 'warn',
    },
  ];

  // Gastos por categoría (excluyendo cuotas — se muestran por separado)
  const gastosPorCat = useMemo(() => {
    const txs = periodo.transacciones.filter(t => !t.esCuota && t.monto > 0);
    const mapa: Record<string, number> = {};
    for (const t of txs) {
      mapa[t.categoriaId] = (mapa[t.categoriaId] ?? 0) + t.monto;
    }
    // Agregar cuotas como categoría propia
    if (resumen && resumen.totalCuotasMes > 0) {
      mapa['cuotas'] = resumen.totalCuotasMes;
    }

    const maxMonto = Math.max(...Object.values(mapa), 1);
    return Object.entries(mapa)
      .map(([id, monto]) => {
        const cat        = categorias.find(c => c.id === id);
        const presupuesto= cat?.presupuesto ?? 0;
        return {
          id,
          nombre:      cat?.nombre ?? 'Otros',
          color:       cat?.color  ?? COLORS.textMuted,
          monto,
          presupuesto,
          pct:         presupuesto > 0
                         ? Math.round((monto / presupuesto) * 100)
                         : Math.round((monto / maxMonto) * 100),
          pasado:      presupuesto > 0 && monto > presupuesto,
        } as CatGasto;
      })
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 6);
  }, [periodo, categorias, resumen]);

  // Cuotas más próximas a terminar (las que quedan menos cuotas)
  const cuotasProximas = useMemo(() =>
    [...cuotas]
      .filter(t => t.cuotaActual != null && t.cuotasTotales != null)
      .sort((a, b) => {
        const restA = (a.cuotasTotales! - a.cuotaActual!);
        const restB = (b.cuotasTotales! - b.cuotaActual!);
        return restA - restB;
      })
      .slice(0, 3),
    [cuotas]
  );

  // ── Render ───────────────────────────────────────────────────────────
  return (
    <View style={s.screen}>
      <Header
        periodo={periodo}
        periodos={periodosSorted}
        onPrev={handlePrev}
        onNext={handleNext}
        canPrev={canPrev}
        canNext={canNext}
      />

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.accent}
          />
        }
      >
        {/* 1. Hero */}
        <HeroCard
          disponible={resumen?.disponible ?? 0}
          ingresoNeto={periodo.ingresoNeto}
          totalCuotas={resumen?.totalCuotasMes ?? 0}
        />

        {/* 2. Semáforos */}
        <View style={s.semaforoRow}>
          {semaforos.map(sem => (
            <SemaforoChip key={sem.label} {...sem} />
          ))}
        </View>

        {/* 3. Categorías */}
        {gastosPorCat.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Gastos por categoría</Text>
            <View style={s.card}>
              {gastosPorCat.map(cat => (
                <CatBar key={cat.id} cat={cat} />
              ))}
            </View>
          </View>
        )}

        {/* 4. Cuotas próximas */}
        {cuotasProximas.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Próximas a terminar</Text>
            <View style={s.card}>
              {cuotasProximas.map(t => (
                <CuotaProxima key={t.id} t={t} />
              ))}
            </View>
          </View>
        )}

        {/* Resumen de pagos del período */}
        <View style={s.section}>
          <View style={s.summaryRow}>
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Facturado</Text>
              <Text style={s.summaryVal}>{fmt(periodo.totalFacturado)}</Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Pagado</Text>
              <Text style={[
                s.summaryVal,
                { color: periodo.totalPagado >= periodo.totalFacturado
                  ? COLORS.success : COLORS.warning },
              ]}>
                {fmt(periodo.totalPagado)}
              </Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Vence</Text>
              <Text style={s.summaryVal}>{periodo.fechaVencimiento}</Text>
            </View>
          </View>
        </View>

        <View style={{ height: SPACING.xxl * 2 }} />
      </ScrollView>

      {/* FAB — agregar gasto */}
      <TouchableOpacity
        style={s.fab}
        onPress={() => router.push('/upload')}
        activeOpacity={0.85}
      >
        <Text style={s.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Estilos ───────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  screen: {
    flex:            1,
    backgroundColor: COLORS.bgPage,
  },

  // Loading / empty
  loadingContainer: {
    flex:           1,
    justifyContent: 'center',
    alignItems:     'center',
    backgroundColor:COLORS.bgPage,
  },
  emptyContainer: {
    flex:           1,
    justifyContent: 'center',
    alignItems:     'center',
    padding:        SPACING.xxl,
    backgroundColor:COLORS.bgPage,
  },
  emptyTitle: {
    fontSize:   22,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign:  'center',
  },
  emptyBody: {
    fontSize:    15,
    color:       COLORS.textSecondary,
    textAlign:   'center',
    lineHeight:  22,
    marginBottom:SPACING.xl,
  },
  emptyBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.xl,
    paddingVertical:   SPACING.md,
    borderRadius:      RADIUS.md,
  },
  emptyBtnText: {
    color:      COLORS.bgCard,
    fontWeight: String(FONTS.bold) as any,
    fontSize:   15,
  },

  // Header
  header: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'center',
    paddingHorizontal:SPACING.lg,
    paddingTop:       Platform.OS === 'ios' ? 56 : SPACING.lg,
    paddingBottom:    SPACING.md,
    backgroundColor:  COLORS.bgPage,
    gap:              SPACING.sm,
  },
  navBtn: {
    width:          28,
    height:         28,
    borderRadius:   RADIUS.pill,
    backgroundColor:COLORS.bgCard,
    borderWidth:    0.5,
    borderColor:    COLORS.border,
    alignItems:     'center',
    justifyContent: 'center',
  },
  navBtnDisabled: {
    opacity: 0.3,
  },
  navArrow: {
    fontSize:   16,
    color:      COLORS.textSecondary,
    lineHeight: 20,
  },
  navArrowDisabled: {
    color: COLORS.textMuted,
  },
  headerPeriod: {
    flex:       1,
    textAlign:  'center',
    fontSize:   15,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
  },
  uploadBtn: {
    width:          28,
    height:         28,
    borderRadius:   RADIUS.sm,
    backgroundColor:COLORS.accent,
    alignItems:     'center',
    justifyContent: 'center',
  },
  uploadBtnText: {
    color:      COLORS.bgCard,
    fontSize:   18,
    fontWeight: String(FONTS.medium) as any,
    lineHeight: 22,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop:        SPACING.md,
    gap:               SPACING.md,
  },

  // Hero card
  heroCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius:    RADIUS.lg,
    padding:         SPACING.lg,
    borderWidth:     0.5,
    borderColor:     COLORS.border,
  },
  heroLabel: {
    fontSize:     11,
    fontWeight:   String(FONTS.medium) as any,
    color:        COLORS.textMuted,
    textTransform:'uppercase',
    letterSpacing:0.6,
    marginBottom: SPACING.xs,
  },
  heroAmount: {
    fontSize:     34,
    fontWeight:   String(FONTS.bold) as any,
    letterSpacing:-0.5,
    lineHeight:   40,
  },
  heroSub: {
    fontSize:   12,
    color:      COLORS.textMuted,
    marginTop:  SPACING.xs,
  },
  heroAlert: {
    marginTop:       SPACING.sm,
    backgroundColor: COLORS.dangerFill,
    borderRadius:    RADIUS.sm,
    paddingVertical: SPACING.xs,
    paddingHorizontal:SPACING.sm,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
  },
  heroAlertText: {
    fontSize: 12,
    color:    COLORS.danger,
    fontWeight:String(FONTS.medium) as any,
  },

  // Semáforos
  semaforoRow: {
    flexDirection: 'row',
    gap:           SPACING.sm,
  },
  semaforoChip: {
    flex:           1,
    borderRadius:   RADIUS.md,
    paddingVertical:SPACING.sm,
    alignItems:     'center',
  },
  semaforoVal: {
    fontSize:   14,
    fontWeight: String(FONTS.bold) as any,
  },
  semaforoLabel: {
    fontSize:  9,
    fontWeight:String(FONTS.medium) as any,
    marginTop: 2,
  },

  // Sección con label
  section: { gap: SPACING.xs },
  sectionLabel: {
    fontSize:     9,
    fontWeight:   String(FONTS.medium) as any,
    color:        COLORS.textMuted,
    textTransform:'uppercase',
    letterSpacing:0.6,
    paddingHorizontal: 2,
  },

  // Card genérica
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius:    RADIUS.lg,
    paddingVertical: SPACING.xs,
    borderWidth:     0.5,
    borderColor:     COLORS.border,
  },

  // Barra de categoría
  catRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical:   7,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.bgPage,
  },
  catDot: {
    width:        8,
    height:       8,
    borderRadius: RADIUS.pill,
    flexShrink:   0,
  },
  catName: {
    fontSize: 11,
    color:    COLORS.textSecondary,
    width:    88,
    flexShrink:0,
  },
  catTrack: {
    flex:            1,
    height:          5,
    backgroundColor: COLORS.bgPage,
    borderRadius:    RADIUS.pill,
    overflow:        'hidden',
    position:        'relative',
  },
  catFill: {
    position:     'absolute',
    left:         0,
    top:          0,
    bottom:       0,
    borderRadius: RADIUS.pill,
  },
  catBudgetLine: {
    position:        'absolute',
    right:           0,
    top:             0,
    bottom:          0,
    width:           2,
    backgroundColor: COLORS.danger,
    opacity:         0.5,
  },
  catAmount: {
    fontSize:   11,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
    width:      40,
    textAlign:  'right',
  },

  // Cuota próxima
  cuotaRow: {
    paddingHorizontal: SPACING.md,
    paddingVertical:   SPACING.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.bgPage,
    gap:               SPACING.xs,
  },
  cuotaTop: {
    flexDirection: 'row',
    alignItems:    'center',
    justifyContent:'space-between',
  },
  cuotaNombre: {
    fontSize:   11,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
    flex:       1,
    marginRight:SPACING.sm,
  },
  cuotaBadge: {
    borderRadius:    RADIUS.pill,
    paddingHorizontal:6,
    paddingVertical:  2,
  },
  cuotaBadgeText: {
    fontSize:  9,
    fontWeight:String(FONTS.bold) as any,
  },
  cuotaTrack: {
    height:          5,
    backgroundColor: COLORS.bgPage,
    borderRadius:    RADIUS.pill,
    overflow:        'hidden',
  },
  cuotaFill: {
    height:       '100%',
    borderRadius: RADIUS.pill,
  },

  // Resumen de pagos
  summaryRow: {
    flexDirection:   'row',
    backgroundColor: COLORS.bgCard,
    borderRadius:    RADIUS.lg,
    borderWidth:     0.5,
    borderColor:     COLORS.border,
    overflow:        'hidden',
  },
  summaryItem: {
    flex:           1,
    alignItems:     'center',
    paddingVertical:SPACING.md,
    gap:            SPACING.xs,
  },
  summaryLabel: {
    fontSize:     10,
    color:        COLORS.textMuted,
    fontWeight:   String(FONTS.medium) as any,
    textTransform:'uppercase',
    letterSpacing:0.4,
  },
  summaryVal: {
    fontSize:   13,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
  },
  summaryDivider: {
    width:           0.5,
    backgroundColor: COLORS.border,
    marginVertical:  SPACING.md,
  },

  // FAB
  fab: {
    position:        'absolute',
    bottom:          Platform.OS === 'ios' ? 100 : 80,
    right:           SPACING.lg,
    width:           52,
    height:          52,
    borderRadius:    RADIUS.pill,
    backgroundColor: COLORS.accent,
    alignItems:      'center',
    justifyContent:  'center',
    // Sombra web-compatible
    ...Platform.select({
      web: { boxShadow: '0 4px 12px rgba(67,97,238,0.35)' },
      default: {
        shadowColor:   COLORS.accent,
        shadowOffset:  { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius:  8,
        elevation:     6,
      },
    }),
  },
  fabText: {
    color:      COLORS.bgCard,
    fontSize:   26,
    fontWeight: String(FONTS.medium) as any,
    lineHeight: 30,
    marginTop:  -2,
  },
});
