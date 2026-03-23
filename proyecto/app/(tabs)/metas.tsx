// ═══════════════════════════════════════════════════════════════════════════
// app/(tabs)/metas.tsx
// ═══════════════════════════════════════════════════════════════════════════

import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, Platform, Modal,
} from 'react-native';
import { useFinanzasStore } from '@/store/useFinanzasStore';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import type { Meta } from '@/types';
import { nanoid } from 'nanoid/non-secure';

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

function calcPct(m: Meta): number {
  const total = m.aportes.reduce((s, a) => s + a.monto, 0);
  return Math.min(Math.round((total / m.montoObjetivo) * 100), 100);
}

function calcAporteMensual(m: Meta): number {
  const ahora  = new Date();
  const limite = new Date(m.fechaLimite + '-01');
  const meses  = Math.max(
    (limite.getFullYear() - ahora.getFullYear()) * 12 +
    (limite.getMonth()    - ahora.getMonth()), 1
  );
  const aportado = m.aportes.reduce((s, a) => s + a.monto, 0);
  const falta    = Math.max(m.montoObjetivo - aportado, 0);
  return Math.round(falta / meses);
}

// Modal para crear meta
function CrearMetaModal({ visible, onClose, onCrear }: {
  visible: boolean; onClose: () => void;
  onCrear: (m: Omit<Meta, 'id' | 'aportes'>) => void;
}) {
  const [nombre, setNombre] = useState('');
  const [monto,  setMonto]  = useState('');
  const [fecha,  setFecha]  = useState('');

  const handleCrear = () => {
    if (!nombre || !monto || !fecha) return;
    onCrear({ nombre, montoObjetivo: parseInt(monto.replace(/\D/g, ''), 10), fechaLimite: fecha });
    setNombre(''); setMonto(''); setFecha('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={ms.overlay}>
        <View style={ms.sheet}>
          <View style={ms.handle} />
          <Text style={ms.sheetTitle}>Nueva meta</Text>

          <Text style={ms.inputLabel}>Nombre de la meta</Text>
          <TextInput
            style={ms.input}
            value={nombre}
            onChangeText={setNombre}
            placeholder="Ej: Capital negocio TCG"
            placeholderTextColor={COLORS.textMuted}
          />
          <Text style={ms.inputLabel}>Monto objetivo (CLP)</Text>
          <TextInput
            style={ms.input}
            value={monto}
            onChangeText={setMonto}
            placeholder="Ej: 2000000"
            keyboardType="numeric"
            placeholderTextColor={COLORS.textMuted}
          />
          <Text style={ms.inputLabel}>Fecha límite (YYYY-MM)</Text>
          <TextInput
            style={ms.input}
            value={fecha}
            onChangeText={setFecha}
            placeholder="Ej: 2026-09"
            placeholderTextColor={COLORS.textMuted}
          />
          <TouchableOpacity style={ms.btn} onPress={handleCrear}>
            <Text style={ms.btnTxt}>Crear meta</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={ms.cancelBtn}>
            <Text style={ms.cancelTxt}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export default function MetasScreen() {
  const { metas, addMeta, updateMeta, getResumenMes } = useFinanzasStore();
  const [modalOpen, setModalOpen] = useState(false);

  const resumen = getResumenMes();
  const totalAporteMensualNecesario = useMemo(
    () => metas.reduce((s, m) => s + calcAporteMensual(m), 0),
    [metas]
  );

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Mis metas</Text>
        <Text style={s.headerSub}>Objetivos concretos con fecha</Text>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Banner de factibilidad */}
        {metas.length > 0 && resumen && (
          <View style={[s.banner, {
            backgroundColor: totalAporteMensualNecesario <= resumen.disponible ? '#F0FDF4' : '#FFFBEB',
            borderLeftColor: totalAporteMensualNecesario <= resumen.disponible ? '#16A34A' : COLORS.warning,
          }]}>
            <Text style={[s.bannerTitle, {
              color: totalAporteMensualNecesario <= resumen.disponible ? '#15803D' : '#92400E',
            }]}>
              Para lograr todo necesitas
            </Text>
            <Text style={[s.bannerBody, {
              color: totalAporteMensualNecesario <= resumen.disponible ? '#166534' : '#713F12',
            }]}>
              Apartar {fmt(totalAporteMensualNecesario)}/mes adicionales · disponible actual: {fmt(resumen.disponible)}
            </Text>
          </View>
        )}

        {/* Lista de metas */}
        {metas.map((m, i) => {
          const pct     = calcPct(m);
          const mensual = calcAporteMensual(m);
          const aportado = m.aportes.reduce((s, a) => s + a.monto, 0);
          return (
            <View key={m.id} style={s.metaCard}>
              <View style={s.metaTop}>
                <View style={s.metaIconWrap}>
                  <Text style={s.metaIcon}>★</Text>
                </View>
                <View style={s.metaInfo}>
                  <Text style={s.metaNombre}>{m.nombre}</Text>
                  <Text style={s.metaSub}>
                    Meta: {fmt(m.montoObjetivo)} · {m.fechaLimite.replace('-', '/')}
                  </Text>
                  <View style={s.metaProgTrack}>
                    <View style={[s.metaProgFill, {
                      width: `${pct}%`,
                      backgroundColor: pct >= 100 ? COLORS.success : COLORS.accent,
                    }]} />
                  </View>
                  <Text style={s.metaNecesitas}>
                    Necesitas apartar {fmt(mensual)}/mes para lograrlo a tiempo
                  </Text>
                </View>
                <Text style={[s.metaPct, {
                  color: pct > 0 ? COLORS.success : COLORS.textMuted,
                }]}>
                  {pct}%
                </Text>
              </View>
              <TouchableOpacity
                style={s.aportarBtn}
                onPress={() => updateMeta(m.id, {
                  fecha: new Date().toISOString().slice(0, 10),
                  monto: mensual,
                })}
              >
                <Text style={s.aportarTxt}>+ Registrar aporte</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        {/* Agregar nueva */}
        <TouchableOpacity style={s.addCard} onPress={() => setModalOpen(true)}>
          <Text style={s.addTxt}>+ Nueva meta</Text>
        </TouchableOpacity>

        <View style={{ height: SPACING.xxl * 2 }} />
      </ScrollView>

      <CrearMetaModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        onCrear={(data) => addMeta({ id: nanoid(), aportes: [], ...data })}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgPage },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: Platform.OS === 'ios' ? 56 : SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerTitle: { fontSize: 20, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  headerSub:   { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, gap: SPACING.md },
  banner: {
    borderLeftWidth: 3, padding: SPACING.sm,
    paddingLeft: SPACING.md, borderRadius: 0,
  },
  bannerTitle: { fontSize: 12, fontWeight: String(FONTS.bold) as any },
  bannerBody:  { fontSize: 11, marginTop: 2 },
  metaCard: {
    backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg,
    padding: SPACING.md, borderWidth: 0.5, borderColor: COLORS.border, gap: SPACING.sm,
  },
  metaTop:   { flexDirection: 'row', gap: SPACING.sm, alignItems: 'flex-start' },
  metaIconWrap: {
    width: 32, height: 32, borderRadius: RADIUS.sm,
    backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center',
  },
  metaIcon:  { fontSize: 16, color: COLORS.accent },
  metaInfo:  { flex: 1, gap: 3 },
  metaNombre:{ fontSize: 13, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  metaSub:   { fontSize: 11, color: COLORS.textMuted },
  metaProgTrack: {
    height: 4, backgroundColor: COLORS.bgPage, borderRadius: RADIUS.pill, overflow: 'hidden',
  },
  metaProgFill:  { height: '100%', borderRadius: RADIUS.pill },
  metaNecesitas: { fontSize: 10, color: COLORS.textSecondary },
  metaPct: { fontSize: 13, fontWeight: String(FONTS.bold) as any },
  aportarBtn: {
    borderTopWidth: 0.5, borderTopColor: COLORS.bgPage,
    paddingTop: SPACING.sm, alignItems: 'center',
  },
  aportarTxt: { fontSize: 13, color: COLORS.accent, fontWeight: String(FONTS.medium) as any },
  addCard: {
    borderWidth: 1, borderColor: COLORS.borderMid, borderStyle: 'dashed',
    borderRadius: RADIUS.lg, padding: SPACING.md, alignItems: 'center',
  },
  addTxt: { fontSize: 13, color: COLORS.textMuted, fontWeight: String(FONTS.medium) as any },
});

const ms = StyleSheet.create({
  overlay:    { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet:      { backgroundColor: COLORS.bgCard, borderRadius: RADIUS.xl, padding: SPACING.lg, gap: SPACING.md, margin: SPACING.sm },
  handle:     { width: 36, height: 4, backgroundColor: COLORS.borderMid, borderRadius: RADIUS.pill, alignSelf: 'center', marginBottom: SPACING.xs },
  sheetTitle: { fontSize: 17, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary, textAlign: 'center' },
  inputLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: String(FONTS.medium) as any },
  input: {
    borderWidth: 0.5, borderColor: COLORS.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    fontSize: 15, color: COLORS.textPrimary, backgroundColor: COLORS.bgCard,
  },
  btn: { backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingVertical: SPACING.md, alignItems: 'center' },
  btnTxt: { color: COLORS.bgCard, fontSize: 15, fontWeight: String(FONTS.bold) as any },
  cancelBtn: { alignItems: 'center', paddingVertical: SPACING.sm },
  cancelTxt: { fontSize: 14, color: COLORS.textMuted },
});
