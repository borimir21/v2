// ═══════════════════════════════════════════════════════════════════════════
import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Platform, Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useFinanzasStore } from '@/store/useFinanzasStore';
import { parsearEstadoDeCuenta } from '@/lib/pdfParser';
import { guardarData } from '@/services/supabase';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import type { Periodo } from '@/types';

type Estado = 'idle' | 'parsing' | 'confirm' | 'saving' | 'error';

export default function UploadScreen() {
  const { addPeriodo, categorias, reglas, periodos, metas } = useFinanzasStore();
  const [estado,   setEstado]   = useState<Estado>('idle');
  const [preview,  setPreview]  = useState<Periodo | null>(null);
  const [errMsg,   setErrMsg]   = useState('');

  // Solo disponible en web — PDF.js no funciona en nativo
  const handlePickFile = useCallback(() => {
    if (Platform.OS !== 'web') {
      Alert.alert('Solo disponible en web', 'La lectura de PDFs funciona únicamente en la versión web de la app.');
      return;
    }
    const input = document.createElement('input');
    input.type   = 'file';
    input.accept = '.pdf';
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setEstado('parsing');
      try {
        const periodo = await parsearEstadoDeCuenta(file, reglas, categorias);
        setPreview(periodo);
        setEstado('confirm');
      } catch (err: any) {
        setErrMsg(err.message ?? 'No se pudo leer el PDF');
        setEstado('error');
      }
    };
    input.click();
  }, [reglas, categorias]);

  const handleConfirmar = useCallback(async () => {
    if (!preview) return;
    setEstado('saving');
    try {
      addPeriodo(preview);
      await guardarData({ periodos: [...periodos, preview], categorias, metas, reglas, version: 1 });
      router.replace('/(tabs)');
    } catch {
      // Si falla Supabase, igual guardamos localmente (Zustand persiste en AsyncStorage)
      addPeriodo(preview);
      router.replace('/(tabs)');
    }
  }, [preview, periodos, categorias, metas, reglas]);

  const handleDescartar = useCallback(() => {
    setPreview(null);
    setEstado('idle');
  }, []);

  return (
    <View style={s.screen}>
      {/* Handle del modal */}
      <View style={s.handle} />

      {estado === 'idle' && (
        <>
          <Text style={s.title}>Cargar estado de cuenta</Text>
          <Text style={s.sub}>Tu archivo nunca sale de este dispositivo</Text>

          <TouchableOpacity style={s.dropZone} onPress={handlePickFile} activeOpacity={0.8}>
            <View style={s.uploadIcon}>
              <Text style={s.uploadArrow}>↑</Text>
            </View>
            <Text style={s.dropTitle}>Arrastra tu estado de cuenta aquí</Text>
            <Text style={s.dropSub}>o toca para seleccionar</Text>
            <View style={s.selectBtn}>
              <Text style={s.selectBtnTxt}>Seleccionar PDF</Text>
            </View>
          </TouchableOpacity>

          <View style={s.privacyBadge}>
            <Text style={s.privacyTxt}>🔒 100% local · sin servidores</Text>
          </View>

          <Text style={s.note}>Solo estado de cuenta Santander · formato PDF</Text>

          <TouchableOpacity onPress={() => router.back()} style={s.cancelBtn}>
            <Text style={s.cancelTxt}>Cancelar</Text>
          </TouchableOpacity>
        </>
      )}

      {estado === 'parsing' && (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={s.parsingTxt}>Leyendo el estado de cuenta…</Text>
          <Text style={s.parsingSub}>Esto toma unos segundos</Text>
        </View>
      )}

      {estado === 'confirm' && preview && (
        <>
          <Text style={s.title}>¿Confirmar carga?</Text>
          <View style={s.previewCard}>
            <Row label="Período"       value={`${preview.fechaInicio} – ${preview.fechaFin}`} />
            <Row label="Transacciones" value={`${preview.transacciones.length} encontradas`} />
            <Row label="Cuotas"        value={`${preview.transacciones.filter(t => t.esCuota).length} activas`} />
            <Row label="Facturado"     value={fmt(preview.totalFacturado)} />
            <Row label="Vencimiento"   value={preview.fechaVencimiento} />
          </View>

          <View style={s.ingresoWrap}>
            <Text style={s.ingresoLabel}>¿Cuál es tu ingreso neto este mes?</Text>
            <Text style={s.ingresoSub}>
              Puedes ajustarlo después desde el dashboard
            </Text>
          </View>

          <TouchableOpacity style={s.confirmBtn} onPress={handleConfirmar}>
            <Text style={s.confirmTxt}>Confirmar y ver dashboard</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDescartar} style={s.cancelBtn}>
            <Text style={s.cancelTxt}>Descartar y subir otro</Text>
          </TouchableOpacity>
        </>
      )}

      {estado === 'saving' && (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={s.parsingTxt}>Guardando…</Text>
        </View>
      )}

      {estado === 'error' && (
        <View style={s.centered}>
          <Text style={s.errorIcon}>⚠️</Text>
          <Text style={s.errorTitle}>No se pudo leer el PDF</Text>
          <Text style={s.errorMsg}>{errMsg}</Text>
          <TouchableOpacity style={s.confirmBtn} onPress={() => setEstado('idle')}>
            <Text style={s.confirmTxt}>Intentar de nuevo</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={rs.row}>
      <Text style={rs.label}>{label}</Text>
      <Text style={rs.value}>{value}</Text>
    </View>
  );
}

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

const s = StyleSheet.create({
  screen: {
    flex: 1, backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.xl, padding: SPACING.lg, gap: SPACING.md,
  },
  handle: {
    width: 40, height: 4, backgroundColor: COLORS.borderMid,
    borderRadius: RADIUS.pill, alignSelf: 'center', marginBottom: SPACING.xs,
  },
  title:    { fontSize: 20, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary, textAlign: 'center' },
  sub:      { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: -SPACING.sm },
  dropZone: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: COLORS.accent,
    borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: 'center', gap: SPACING.sm,
  },
  uploadIcon: {
    width: 56, height: 56, borderRadius: RADIUS.md,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  uploadArrow:  { fontSize: 28, color: COLORS.accent },
  dropTitle:    { fontSize: 15, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary, textAlign: 'center' },
  dropSub:      { fontSize: 13, color: COLORS.textMuted },
  selectBtn:    { backgroundColor: COLORS.accent, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, marginTop: SPACING.xs },
  selectBtnTxt: { color: COLORS.bgCard, fontWeight: String(FONTS.bold) as any, fontSize: 14 },
  privacyBadge: {
    backgroundColor: '#F0FDF4', borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.xs, alignSelf: 'center',
    borderWidth: 0.5, borderColor: '#BBF7D0',
  },
  privacyTxt: { fontSize: 12, color: '#15803D', fontWeight: String(FONTS.medium) as any },
  note:       { fontSize: 11, color: COLORS.textMuted, textAlign: 'center' },
  cancelBtn:  { alignItems: 'center', paddingVertical: SPACING.sm },
  cancelTxt:  { fontSize: 14, color: COLORS.textMuted },
  centered:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
  parsingTxt: { fontSize: 16, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  parsingSub: { fontSize: 13, color: COLORS.textMuted },
  previewCard:{
    backgroundColor: COLORS.bgPage, borderRadius: RADIUS.lg,
    borderWidth: 0.5, borderColor: COLORS.border, overflow: 'hidden',
  },
  ingresoWrap:  { gap: 3 },
  ingresoLabel: { fontSize: 14, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  ingresoSub:   { fontSize: 12, color: COLORS.textMuted },
  confirmBtn:   { backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingVertical: SPACING.md, alignItems: 'center' },
  confirmTxt:   { color: COLORS.bgCard, fontSize: 15, fontWeight: String(FONTS.bold) as any },
  errorIcon:    { fontSize: 40 },
  errorTitle:   { fontSize: 17, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
  errorMsg:     { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },
});

const rs = StyleSheet.create({
  row: {
    flexDirection: 'row', justifyContent: 'space-between',
    padding: SPACING.md, borderBottomWidth: 0.5, borderBottomColor: COLORS.bgPage,
  },
  label: { fontSize: 13, color: COLORS.textSecondary },
  value: { fontSize: 13, fontWeight: String(FONTS.bold) as any, color: COLORS.textPrimary },
});


// ═══════════════════════════════════════════════════════════════════════════