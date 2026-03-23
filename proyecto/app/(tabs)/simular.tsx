// app/(tabs)/simular.tsx
// Simulador de prepago con slider interactivo.
// Responde en tiempo real — sin botón de calcular.

import React, { useState, useMemo, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Platform,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useLocalSearchParams } from 'expo-router';
import { useFinanzasStore } from '@/store/useFinanzasStore';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import type { Transaccion } from '@/types';

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

function fmtMes(mesesDesde: number, periodoMes: number, periodoAnio: number): string {
  let m = periodoMes + mesesDesde, a = periodoAnio;
  while (m > 12) { m -= 12; a++; }
  return new Date(a, m - 1).toLocaleDateString('es-CL', { month: 'short', year: '2-digit' });
}

// ─── Cálculo de impacto del prepago ──────────────────────────────────────
function calcularPrepago(t: Transaccion, montoExtra: number, periodoMes: number, periodoAnio: number) {
  const restantes  = (t.cuotasTotales ?? 1) - (t.cuotaActual ?? 0);
  const tasa       = (t.tasaMensual ?? 0) / 100;
  const montoDeuda = t.montoTotalPagar
    ? t.montoTotalPagar - ((t.cuotaActual ?? 0) * (t.montoTotalPagar / (t.cuotasTotales ?? 1)))
    : Math.abs(t.monto) * restantes;

  if (tasa === 0) {
    // Sin interés: el prepago solo acorta cuotas
    const cuotaMens = t.montoOriginal && t.cuotasTotales
      ? t.montoOriginal / t.cuotasTotales
      : Math.abs(t.monto);
    const cuotasAhorradas = Math.floor(montoExtra / cuotaMens);
    const nuevasRestantes = Math.max(restantes - cuotasAhorradas, 0);
    return {
      cuotasOriginal: restantes,
      cuotasNuevo:    nuevasRestantes,
      fechaOriginal:  fmtMes(restantes, periodoMes, periodoAnio),
      fechaNueva:     fmtMes(nuevasRestantes, periodoMes, periodoAnio),
      ahorroInteres:  0,
      cuotaMensual:   Math.round(cuotaMens),
    };
  }

  // Con interés: usar amortización francesa
  const saldoTrasAbono = Math.max(montoDeuda - montoExtra, 0);
  const cuotaMens = montoDeuda > 0
    ? (montoDeuda * tasa * Math.pow(1 + tasa, restantes)) /
      (Math.pow(1 + tasa, restantes) - 1)
    : 0;

  // Cuántas cuotas quedan con el nuevo saldo
  let nuevasRestantes = 0;
  if (saldoTrasAbono > 0 && tasa > 0) {
    nuevasRestantes = Math.ceil(
      Math.log(cuotaMens / (cuotaMens - saldoTrasAbono * tasa)) /
      Math.log(1 + tasa)
    );
  }

  const totalOriginal = cuotaMens * restantes;
  const totalNuevo    = montoExtra + cuotaMens * nuevasRestantes;
  const ahorroInteres = Math.max(totalOriginal - totalNuevo, 0);

  return {
    cuotasOriginal: restantes,
    cuotasNuevo:    Math.max(nuevasRestantes, 0),
    fechaOriginal:  fmtMes(restantes,        periodoMes, periodoAnio),
    fechaNueva:     fmtMes(nuevasRestantes,   periodoMes, periodoAnio),
    ahorroInteres:  Math.round(ahorroInteres),
    cuotaMensual:   Math.round(cuotaMens),
  };
}

export default function SimularScreen() {
  const params    = useLocalSearchParams<{ deudaId?: string }>();
  const { getPeriodoActivo, getCuotasActivas } = useFinanzasStore();

  const periodo = getPeriodoActivo();
  const cuotas  = getCuotasActivas().filter(t => t.cuotaActual != null);

  // Ordenar por costo (con interés primero, mayor tasa primero)
  const cuotasOrdenadas = useMemo(() =>
    [...cuotas].sort((a, b) => (b.tasaMensual ?? 0) - (a.tasaMensual ?? 0)),
    [cuotas]
  );

  const [deudaSelId, setDeudaSelId] = useState<string>(
    params.deudaId ?? cuotasOrdenadas[0]?.id ?? ''
  );
  const [montoExtra, setMontoExtra] = useState(200_000);

  const deudaSel = cuotasOrdenadas.find(t => t.id === deudaSelId) ?? cuotasOrdenadas[0];

  const resultado = useMemo(() => {
    if (!deudaSel || !periodo) return null;
    return calcularPrepago(deudaSel, montoExtra, periodo.mes, periodo.anio);
  }, [deudaSel, montoExtra, periodo]);

  const pctOriginal = resultado
    ? Math.round((resultado.cuotasOriginal / (deudaSel?.cuotasTotales ?? 1)) * 100)
    : 0;
  const pctNuevo = resultado
    ? Math.round((resultado.cuotasNuevo / (deudaSel?.cuotasTotales ?? 1)) * 100)
    : 0;

  if (!periodo || cuotas.length === 0) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyTxt}>No hay cuotas activas para simular</Text>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <Text style={s.headerTitle}>¿Qué pasa si pago más?</Text>
        <Text style={s.headerSub}>Los resultados se actualizan al instante</Text>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Selector de deuda */}
        <Text style={s.sectionLabel}>¿A qué deuda aplicar?</Text>
        <View style={s.selectorCard}>
          {cuotasOrdenadas.map((t, i) => {
            const selected = t.id === deudaSelId;
            const esMayCara = i === 0 && (t.tasaMensual ?? 0) > 0;
            return (
              <TouchableOpacity
                key={t.id}
                style={[s.selectorRow, selected && s.selectorRowActive,
                        i < cuotasOrdenadas.length - 1 && s.selectorRowBorder]}
                onPress={() => setDeudaSelId(t.id)}
                activeOpacity={0.7}
              >
                <View style={[s.selectorRadio, selected && s.selectorRadioActive]}>
                  {selected && <View style={s.selectorRadioDot} />}
                </View>
                <Text style={[s.selectorName, selected && s.selectorNameActive]}
                      numberOfLines={1}>
                  {t.comercio}
                </Text>
                {esMayCara && (
                  <View style={s.tagRed}>
                    <Text style={s.tagRedTxt}>Mayor interés</Text>
                  </View>
                )}
                {t.tipoCuota !== 'con_interes' && (
                  <View style={s.tagGray}>
                    <Text style={s.tagGrayTxt}>Sin interés</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Slider */}
        <View style={s.sliderCard}>
          <View style={s.sliderTop}>
            <Text style={s.sliderLabel}>Monto extra este mes</Text>
            <Text style={s.sliderVal}>{fmt(montoExtra)}</Text>
          </View>
          <Slider
            minimumValue={10_000}
            maximumValue={500_000}
            step={10_000}
            value={montoExtra}
            onValueChange={setMontoExtra}
            minimumTrackTintColor={COLORS.accent}
            maximumTrackTintColor={COLORS.bgPage}
            thumbTintColor={COLORS.accent}
            style={s.slider}
          />
          <View style={s.sliderRange}>
            <Text style={s.sliderRangeTxt}>$10k</Text>
            <Text style={s.sliderRangeTxt}>$500k</Text>
          </View>
        </View>

        {/* Resultados */}
        {resultado && (
          <View style={s.resultsCard}>
            <Text style={s.sectionLabel}>Resultado del prepago</Text>

            <View style={s.resultRow}>
              <Text style={s.resultLabel}>Cuotas restantes</Text>
              <Text style={[s.resultVal, { color: COLORS.success }]}>
                {resultado.cuotasOriginal} → {resultado.cuotasNuevo}
              </Text>
            </View>
            <View style={[s.resultRow, s.resultRowBorder]}>
              <Text style={s.resultLabel}>Terminas en</Text>
              <Text style={[s.resultVal, { color: COLORS.success }]}>
                {resultado.fechaNueva}
                <Text style={[s.resultVal, { color: COLORS.textMuted, fontSize: 11 }]}>
                  {' '}(antes {resultado.fechaOriginal})
                </Text>
              </Text>
            </View>
            {resultado.ahorroInteres > 0 && (
              <View style={[s.resultRow, s.resultRowBorder]}>
                <Text style={s.resultLabel}>Ahorras en interés</Text>
                <Text style={[s.resultVal, { color: COLORS.success }]}>
                  ~{fmt(resultado.ahorroInteres)}
                </Text>
              </View>
            )}
            <View style={[s.resultRow, s.resultRowBorder]}>
              <Text style={s.resultLabel}>Cuota mensual</Text>
              <Text style={s.resultVal}>{fmt(resultado.cuotaMensual)}/mes</Text>
            </View>

            {/* Barras comparativas */}
            <View style={s.compareSection}>
              <View style={s.compareRow}>
                <Text style={s.compareLabel}>Sin prepago</Text>
                <View style={s.compareTrack}>
                  <View style={[s.compareFill, { width: `${pctOriginal}%`, backgroundColor: COLORS.borderMid }]} />
                </View>
              </View>
              <View style={s.compareRow}>
                <Text style={s.compareLabel}>Con prepago</Text>
                <View style={s.compareTrack}>
                  <View style={[s.compareFill, { width: `${pctNuevo}%`, backgroundColor: COLORS.accent }]} />
                </View>
              </View>
            </View>
          </View>
        )}

        {/* CTA */}
        <TouchableOpacity style={s.cta} activeOpacity={0.85}>
          <Text style={s.ctaTxt}>Registrar este prepago</Text>
        </TouchableOpacity>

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
    paddingTop: Platform.OS === 'ios' ? 56 : SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerTitle: { fontSize: 20, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  headerSub:   { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, gap: SPACING.md },
  sectionLabel: {
    fontSize: 9, fontWeight: String(FONTS.medium) as any, color: COLORS.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4,
  },
  selectorCard: {
    backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg,
    borderWidth: 0.5, borderColor: COLORS.border, overflow: 'hidden',
  },
  selectorRow: {
    flexDirection: 'row', alignItems: 'center', padding: SPACING.md, gap: SPACING.sm,
  },
  selectorRowActive: { backgroundColor: '#EEF2FF' },
  selectorRowBorder: { borderBottomWidth: 0.5, borderBottomColor: COLORS.bgPage },
  selectorRadio: {
    width: 18, height: 18, borderRadius: RADIUS.pill, borderWidth: 1.5,
    borderColor: COLORS.borderMid, alignItems: 'center', justifyContent: 'center',
  },
  selectorRadioActive: { borderColor: COLORS.accent },
  selectorRadioDot: { width: 8, height: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.accent },
  selectorName: { flex: 1, fontSize: 13, color: COLORS.textSecondary },
  selectorNameActive: { color: COLORS.accent, fontWeight: String(FONTS.bold) as any },
  tagRed:  { backgroundColor: COLORS.dangerFill,  borderRadius: RADIUS.pill, paddingHorizontal: 7, paddingVertical: 2 },
  tagGray: { backgroundColor: COLORS.bgPage,       borderRadius: RADIUS.pill, paddingHorizontal: 7, paddingVertical: 2 },
  tagRedTxt:  { fontSize: 9, fontWeight: String(FONTS.bold) as any, color: COLORS.danger },
  tagGrayTxt: { fontSize: 9, fontWeight: String(FONTS.bold) as any, color: COLORS.textMuted },
  sliderCard: {
    backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg,
    padding: SPACING.md, borderWidth: 0.5, borderColor: COLORS.border,
  },
  sliderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  sliderLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: String(FONTS.medium) as any, textTransform: 'uppercase', letterSpacing: 0.4 },
  sliderVal:   { fontSize: 20, fontWeight: String(FONTS.bold) as any, color: COLORS.accent },
  slider:      { marginHorizontal: -SPACING.xs },
  sliderRange: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -SPACING.xs },
  sliderRangeTxt: { fontSize: 10, color: COLORS.textMuted },
  resultsCard: {
    backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg,
    padding: SPACING.md, borderWidth: 0.5, borderColor: COLORS.border, gap: SPACING.xs,
  },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  resultRowBorder: { borderTopWidth: 0.5, borderTopColor: COLORS.bgPage },
  resultLabel: { fontSize: 12, color: COLORS.textSecondary },
  resultVal:   { fontSize: 13, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  compareSection: { marginTop: SPACING.sm, gap: SPACING.xs },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  compareLabel: { fontSize: 10, color: COLORS.textMuted, width: 72 },
  compareTrack: { flex: 1, height: 8, backgroundColor: COLORS.bgPage, borderRadius: RADIUS.pill, overflow: 'hidden' },
  compareFill:  { height: '100%', borderRadius: RADIUS.pill },
  cta: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.md,
    paddingVertical: SPACING.md, alignItems: 'center',
  },
  ctaTxt: { color: COLORS.bgCard, fontSize: 15, fontWeight: String(FONTS.bold) as any },
});
