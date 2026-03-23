// app/(tabs)/cuotas.tsx
// Pantalla de línea de tiempo de deudas.
// Muestra cuándo termina cada cuota y cuándo se producen "alivios" de flujo.

import React, { useMemo, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useFinanzasStore } from '@/store/useFinanzasStore';
import { CuotaRow } from '@/components/CuotaRow';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import type { Transaccion } from '@/types';

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

function fmtMes(anio: number, mes: number): string {
  return new Date(anio, mes - 1)
    .toLocaleDateString('es-CL', { month: 'short', year: '2-digit' })
    .replace('.', '');
}

// ─── Cálculo de fecha de término de una cuota ────────────────────────────
function fechaTermino(t: Transaccion, periodo: { mes: number; anio: number }) {
  const restantes = (t.cuotasTotales ?? 1) - (t.cuotaActual ?? 0);
  let mes  = periodo.mes  + restantes;
  let anio = periodo.anio;
  while (mes > 12) { mes -= 12; anio++; }
  return { mes, anio, label: fmtMes(anio, mes) };
}

// ─── Barra de la línea de tiempo ─────────────────────────────────────────
interface TimeBarProps {
  t:          Transaccion;
  color:      string;
  pct:        number;   // 0-100 relativo al horizonte total
  endLabel:   string;
  onPress:    () => void;
}

function TimeBar({ t, color, pct, endLabel, onPress }: TimeBarProps) {
  return (
    <TouchableOpacity style={s.tBarRow} onPress={onPress} activeOpacity={0.7}>
      <Text style={s.tBarName} numberOfLines={1}>{t.comercio}</Text>
      <View style={s.tBarTrack}>
        <View style={[s.tBarFill, { width: `${pct}%`, backgroundColor: color }]} />
        <View style={[s.tBarDot, { left: `${pct}%`, borderColor: color }]} />
      </View>
      <Text style={s.tBarEnd}>{endLabel}</Text>
    </TouchableOpacity>
  );
}

// ─── Pantalla ─────────────────────────────────────────────────────────────
export default function CuotasScreen() {
  const { getPeriodoActivo, getCuotasActivas } = useFinanzasStore();
  const [vista, setVista] = useState<'timeline' | 'lista'>('timeline');

  const periodo = getPeriodoActivo();
  const cuotas  = getCuotasActivas();

  const {
    cuotasConTermino,
    totalCuotasMes,
    capitalTotal,
    ultimaFecha,
    alivios,
    horizonte,
    mesesAje,
  } = useMemo(() => {
    if (!periodo || cuotas.length === 0) return {
      cuotasConTermino: [], totalCuotasMes: 0, capitalTotal: 0,
      ultimaFecha: '', alivios: [], horizonte: 24, mesesAje: [],
    };

    // Calcular término de cada cuota
    const conTermino = cuotas
      .filter(t => t.cuotaActual != null)
      .map(t => ({
        t,
        termino: fechaTermino(t, periodo),
        cuotaMes: t.montoOriginal && t.cuotasTotales
          ? Math.round(t.montoOriginal / t.cuotasTotales)
          : Math.abs(t.monto),
      }))
      .sort((a, b) => {
        const ma = a.termino.anio * 12 + a.termino.mes;
        const mb = b.termino.anio * 12 + b.termino.mes;
        return ma - mb;
      });

    const totalMes  = conTermino.reduce((s, c) => s + c.cuotaMes, 0);
    const capital   = cuotas.reduce((s, t) => s + (t.montoTotalPagar ?? t.montoOriginal ?? 0), 0);
    const horizonte = conTermino.length > 0
      ? Math.max(
          (conTermino[conTermino.length - 1].termino.anio - periodo.anio) * 12 +
          (conTermino[conTermino.length - 1].termino.mes  - periodo.mes) + 2,
          12
        )
      : 24;

    const ultima = conTermino[conTermino.length - 1]?.termino;
    const ultimaFecha = ultima ? fmtMes(ultima.anio, ultima.mes) : '';

    // Detectar meses de alivio (cuando termina alguna cuota)
    const terminosPorMes: Record<string, { cuotasMes: number; cuotas: string[] }> = {};
    for (const c of conTermino) {
      const key = `${c.termino.anio}-${c.termino.mes}`;
      if (!terminosPorMes[key]) terminosPorMes[key] = { cuotasMes: 0, cuotas: [] };
      terminosPorMes[key].cuotasMes += c.cuotaMes;
      terminosPorMes[key].cuotas.push(c.t.comercio);
    }
    const alivios = Object.entries(terminosPorMes)
      .map(([key, val]) => {
        const [anio, mes] = key.split('-').map(Number);
        return { label: fmtMes(anio, mes), monto: val.cuotasMes, cuotas: val.cuotas };
      })
      .filter(a => a.monto >= 20_000)
      .slice(0, 3);

    // Eje de meses para el timeline (cada 3 meses)
    const mesesAje: string[] = [];
    for (let i = 0; i <= horizonte; i += Math.ceil(horizonte / 4)) {
      let m = periodo.mes + i, a = periodo.anio;
      while (m > 12) { m -= 12; a++; }
      mesesAje.push(i === 0 ? 'Hoy' : fmtMes(a, m));
    }

    return { cuotasConTermino: conTermino, totalCuotasMes: totalMes, capitalTotal: capital,
             ultimaFecha, alivios, horizonte, mesesAje };
  }, [cuotas, periodo]);

  if (!periodo) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyTxt}>No hay datos cargados</Text>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>¿Cuándo respiro?</Text>
        <Text style={s.headerSub}>Toca cualquier barra para simular prepago</Text>
      </View>

      {/* Toggle vista */}
      <View style={s.toggle}>
        {(['timeline', 'lista'] as const).map(v => (
          <TouchableOpacity
            key={v}
            style={[s.toggleBtn, vista === v && s.toggleBtnActive]}
            onPress={() => setVista(v)}
          >
            <Text style={[s.toggleTxt, vista === v && s.toggleTxtActive]}>
              {v === 'timeline' ? 'Línea de tiempo' : 'Lista'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Resumen superior */}
        <View style={s.summaryRow}>
          <View style={s.summaryCard}>
            <Text style={s.summaryLabel}>Este mes</Text>
            <Text style={[s.summaryVal, { color: COLORS.danger }]}>
              {fmt(totalCuotasMes)}
            </Text>
          </View>
          <View style={s.summaryCard}>
            <Text style={s.summaryLabel}>Capital total</Text>
            <Text style={[s.summaryVal, { color: COLORS.danger, fontSize: 14 }]}>
              {fmt(capitalTotal)}
            </Text>
          </View>
          <View style={s.summaryCard}>
            <Text style={s.summaryLabel}>Libre en</Text>
            <Text style={s.summaryVal}>{ultimaFecha || '—'}</Text>
          </View>
        </View>

        {vista === 'timeline' ? (
          <>
            {/* Eje de tiempo */}
            <View style={s.card}>
              <View style={s.axisRow}>
                {mesesAje.map((m, i) => (
                  <Text key={i} style={s.axisTxt}>{m}</Text>
                ))}
              </View>

              {cuotasConTermino.map(({ t, termino, cuotaMes }, i) => {
                const mesesRest = (termino.anio - periodo.anio) * 12 +
                                  (termino.mes  - periodo.mes);
                const pct = Math.min(Math.round((mesesRest / horizonte) * 100), 96);
                const colors = [
                  COLORS.accent, '#7C3AED', COLORS.danger,
                  COLORS.warning, COLORS.success, '#6B7280',
                ];
                return (
                  <TimeBar
                    key={t.id}
                    t={t}
                    color={colors[i % colors.length]}
                    pct={pct}
                    endLabel={termino.label}
                    onPress={() => router.push({
                      pathname: '/simular',
                      params: { deudaId: t.id },
                    })}
                  />
                );
              })}
            </View>

            {/* Banners de alivio */}
            {alivios.map((a, i) => (
              <View key={i} style={i === 0 ? s.alivioGreen : s.alivioBlue}>
                <Text style={[s.alivioTitle, { color: i === 0 ? '#15803D' : '#1D4ED8' }]}>
                  Alivio en {a.label}
                </Text>
                <Text style={[s.alivioBod, { color: i === 0 ? '#166534' : '#1E40AF' }]}>
                  Liberas {fmt(a.monto)}/mes cuando termina{a.cuotas.length > 1 ? 'n' : ''} {a.cuotas.slice(0, 2).join(' y ')}
                </Text>
              </View>
            ))}
          </>
        ) : (
          /* Vista lista */
          <View style={s.card}>
            {cuotasConTermino.map(({ t }, i) => (
              <CuotaRow
                key={t.id}
                transaccion={t}
                showDivider={i < cuotasConTermino.length - 1}
              />
            ))}
          </View>
        )}

        <View style={{ height: SPACING.xxl * 2 }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgPage },
  empty:  { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyTxt: { color: COLORS.textMuted, fontSize: 15 },

  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop:  Platform.OS === 'ios' ? 56 : SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerTitle: { fontSize: 20, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  headerSub:   { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },

  toggle: {
    flexDirection: 'row',
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    borderWidth: 0.5,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  toggleBtn: { flex: 1, paddingVertical: SPACING.sm, alignItems: 'center' },
  toggleBtnActive: { backgroundColor: COLORS.accent },
  toggleTxt: { fontSize: 13, color: COLORS.textSecondary },
  toggleTxtActive: { color: COLORS.bgCard, fontWeight: String(FONTS.bold) as any },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SPACING.lg, gap: SPACING.sm },

  summaryRow: { flexDirection: 'row', gap: SPACING.sm },
  summaryCard: {
    flex: 1, backgroundColor: COLORS.bgCard, borderRadius: RADIUS.md,
    padding: SPACING.sm, borderWidth: 0.5, borderColor: COLORS.border, gap: 3,
  },
  summaryLabel: { fontSize: 9, color: COLORS.textMuted, fontWeight: String(FONTS.medium) as any, textTransform: 'uppercase', letterSpacing: 0.4 },
  summaryVal:   { fontSize: 15, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },

  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.lg,
    borderWidth: 0.5,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },

  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  axisTxt: { fontSize: 9, color: COLORS.textMuted },

  tBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    gap: SPACING.sm,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgPage,
  },
  tBarName:  { fontSize: 10, fontWeight: String(FONTS.bold) as any, color: COLORS.textSecondary, width: 80 },
  tBarTrack: { flex: 1, height: 11, backgroundColor: COLORS.bgPage, borderRadius: RADIUS.pill, overflow: 'visible', position: 'relative' },
  tBarFill:  { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: RADIUS.pill },
  tBarDot:   { position: 'absolute', width: 9, height: 9, borderRadius: RADIUS.pill, backgroundColor: COLORS.bgCard, borderWidth: 2, top: 1, marginLeft: -4 },
  tBarEnd:   { fontSize: 9, color: COLORS.textMuted, width: 36, textAlign: 'right' },

  alivioGreen: {
    backgroundColor: '#F0FDF4', borderLeftWidth: 3, borderLeftColor: '#16A34A',
    borderRadius: 0, padding: SPACING.sm, paddingLeft: SPACING.md,
  },
  alivioBlue: {
    backgroundColor: '#EFF6FF', borderLeftWidth: 3, borderLeftColor: '#3B82F6',
    borderRadius: 0, padding: SPACING.sm, paddingLeft: SPACING.md,
  },
  alivioTitle: { fontSize: 12, fontWeight: String(FONTS.bold) as any },
  alivioBod:   { fontSize: 11, marginTop: 2 },
});
