// app/(tabs)/gastos.tsx — Lista de transacciones del período
// ═══════════════════════════════════════════════════════════════════════════

import React, { useState as useState, useMemo as useMemo } from 'react';
import {
  View as View, Text as Text, FlatList, TouchableOpacity as TouchableOpacity,
  StyleSheet as StyleSheet, Platform as Platform,
} from 'react-native';
import { useFinanzasStore as useFinanzasStore } from '@/store/useFinanzasStore';
import { CuotaRow } from '@/components/CuotaRow';
import { COLORS as COLORS, SPACING as SPACING, RADIUS as RADIUS, FONTS as FONTS } from '@/constants/theme';
import type { Transaccion as Transaccion } from '@/types';

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

type FiltroGastos = 'todos' | 'cuotas' | 'gastos';

export function GastosScreen() {
  const { getPeriodoActivo, categorias } = useFinanzasStore();
  const [filtro, setFiltro] = useState<FiltroGastos>('todos');

  const periodo = getPeriodoActivo();

  const txsFiltradas = useMemo(() => {
    if (!periodo) return [];
    return periodo.transacciones.filter(t => {
      if (filtro === 'cuotas') return t.esCuota;
      if (filtro === 'gastos') return !t.esCuota && t.monto > 0;
      return t.monto > 0;
    });
  }, [periodo, filtro]);

  if (!periodo) return (
    <View style={g.empty}>
      <Text style={g.emptyTxt}>No hay datos cargados</Text>
    </View>
  );

  return (
    <View style={g.screen}>
      <View style={g.header}>
        <Text style={g.headerTitle}>Gastos</Text>
      </View>

      {/* Filtros */}
      <View style={g.filterRow}>
        {(['todos', 'cuotas', 'gastos'] as FiltroGastos[]).map(f => (
          <TouchableOpacity
            key={f}
            style={[g.filterBtn, filtro === f && g.filterBtnActive]}
            onPress={() => setFiltro(f)}
          >
            <Text style={[g.filterTxt, filtro === f && g.filterTxtActive]}>
              {f === 'todos' ? 'Todos' : f === 'cuotas' ? 'Cuotas' : 'Gastos'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={txsFiltradas}
        keyExtractor={t => t.id}
        contentContainerStyle={g.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: t, index }) => {
          if (t.esCuota) {
            return (
              <View style={[g.card, index === 0 && g.cardFirst]}>
                <CuotaRow transaccion={t} showDivider={false} />
              </View>
            );
          }
          const cat = categorias.find(c => c.id === t.categoriaId);
          return (
            <View style={[g.txRow, index === 0 && g.cardFirst]}>
              <View style={[g.txDot, { backgroundColor: cat?.color ?? COLORS.textMuted }]} />
              <View style={g.txInfo}>
                <Text style={g.txNombre} numberOfLines={1}>{t.comercio}</Text>
                <Text style={g.txFecha}>{t.fecha} · {cat?.nombre ?? 'Otros'}</Text>
              </View>
              <Text style={g.txMonto}>{fmt(t.monto)}</Text>
            </View>
          );
        }}
        ListFooterComponent={<View style={{ height: SPACING.xxl * 2 }} />}
      />
    </View>
  );
}

export default GastosScreen;

const g = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgPage },
  empty:  { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyTxt: { color: COLORS.textMuted, fontSize: 15 },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: Platform.OS === 'ios' ? 56 : SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerTitle: { fontSize: 20, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  filterRow: {
    flexDirection: 'row', gap: SPACING.sm,
    paddingHorizontal: SPACING.lg, marginBottom: SPACING.sm,
  },
  filterBtn: {
    paddingHorizontal: SPACING.md, paddingVertical: 6,
    borderRadius: RADIUS.pill, borderWidth: 0.5, borderColor: COLORS.border,
    backgroundColor: COLORS.bgCard,
  },
  filterBtnActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  filterTxt:       { fontSize: 13, color: COLORS.textSecondary },
  filterTxtActive: { color: COLORS.bgCard, fontWeight: String(FONTS.bold) as any },
  listContent: { paddingHorizontal: SPACING.lg, gap: SPACING.xs },
  card:      { backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg, borderWidth: 0.5, borderColor: COLORS.border, overflow: 'hidden' },
  cardFirst: {},
  txRow: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    backgroundColor: COLORS.bgCard, borderRadius: RADIUS.md,
    padding: SPACING.md, borderWidth: 0.5, borderColor: COLORS.border,
  },
  txDot:    { width: 10, height: 10, borderRadius: RADIUS.pill, flexShrink: 0 },
  txInfo:   { flex: 1 },
  txNombre: { fontSize: 13, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  txFecha:  { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  txMonto:  { fontSize: 14, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
});