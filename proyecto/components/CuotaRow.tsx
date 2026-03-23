// components/CuotaRow.tsx
// Fila de cuota con el sistema de 3 tooltips según tipo:
//   azul  (?) → CUOTA FIJA con interés — tooltip oscuro con costo en pesos
//   verde (?) → N/CUOTAS PRECIO 0%     — tooltip verde, mensaje positivo
//   ámbar (?) → CUOTA COMERCIO 0%      — tooltip ámbar, tono neutro

import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { TooltipBubble, QuestionIcon } from './TooltipBubble';
import type { TooltipVariant } from './TooltipBubble';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import type { Transaccion } from '@/types';

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

interface CuotaRowProps {
  transaccion: Transaccion;
  showDivider?: boolean;
}

// ─── Configuración de tooltip por tipo de cuota ───────────────────────────
function buildTooltipConfig(t: Transaccion): {
  variant:   TooltipVariant;
  etiqueta:  string;
  etiquetaColor: string;
  title:     string;
  body:      string;
  example?:  { label: string; lines: string[] };
  alert?:    string;
  linkLabel?:string;
} {
  const restantes  = (t.cuotasTotales ?? 0) - (t.cuotaActual ?? 0);
  const cuotaLabel = `${t.cuotaActual ?? 0}/${t.cuotasTotales ?? 0}`;

  // ── Cuota con interés (CUOTA FIJA, tasa > 0) ──────────────────────────
  if (t.tipoCuota === 'con_interes') {
    const interes = t.montoTotalPagar && t.montoOriginal
      ? t.montoTotalPagar - t.montoOriginal
      : 0;
    return {
      variant:       'dark',
      etiqueta:      `${cuotaLabel} · con interés`,
      etiquetaColor: COLORS.danger,
      title:         'Esta cuota tiene interés',
      body:          `Santander financió tu compra y cobra ${t.tasaMensual?.toFixed(2)}% mensual. El total que pagarás es mayor al precio original.`,
      example: t.montoOriginal && t.montoTotalPagar ? {
        label: `Tu caso · ${t.comercio}`,
        lines: [
          `Compraste ${fmt(t.montoOriginal)} · pagarás ${fmt(t.montoTotalPagar)} en total`,
          interes > 0 ? `Diferencia: ${fmt(interes)} es puro interés` : '',
        ].filter(Boolean),
      } : undefined,
      alert:     'Prepagar podría ahorrarte parte de ese interés.',
      linkLabel: 'Ver simulador',
    };
  }

  // ── Cuota comercio (CUOTA COMERCIO, tasa 0) ───────────────────────────
  if (t.tipoCuota === 'cuota_comercio') {
    return {
      variant:       'amber',
      etiqueta:      `${cuotaLabel} · cuota comercio`,
      etiquetaColor: COLORS.warning,
      title:         'Cuota comercio — sin interés de tarjeta',
      body:          'Esta cuota la acordó el comercio con Santander. No pagas interés de tarjeta, pero el costo pudo estar en el precio original del producto o servicio.',
      example: t.montoOriginal ? {
        label: `Tu caso · ${t.comercio}`,
        lines: [
          `${fmt(t.montoOriginal)} · ${restantes} cuota${restantes !== 1 ? 's' : ''} restante${restantes !== 1 ? 's' : ''}`,
        ],
      } : undefined,
    };
  }

  // ── Precio contado (N/CUOTAS PRECIO, tasa 0) ──────────────────────────
  return {
    variant:       'green',
    etiqueta:      `${cuotaLabel} · sin interés`,
    etiquetaColor: COLORS.success,
    title:         'Esta cuota no tiene interés',
    body:          'Compraste en cuotas al precio contado. El comercio asumió el costo. Solo pagas el precio original dividido en cuotas, sin ningún cargo extra.',
    example: t.montoOriginal ? {
      label: `Tu caso · ${t.comercio}`,
      lines: [
        `Compraste ${fmt(t.montoOriginal)} · pagarás exactamente ${fmt(t.montoOriginal)}`,
        'Sin costo extra — el comercio lo absorbió',
      ],
    } : undefined,
    alert: t.montoOriginal
      ? `Esta cuota bloquea ${fmt(t.montoOriginal)} de tu cupo disponible.`
      : undefined,
  };
}

export function CuotaRow({ transaccion: t, showDivider = true }: CuotaRowProps) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen(v => !v), []);
  const close  = useCallback(() => setOpen(false), []);

  const cfg = buildTooltipConfig(t);

  return (
    <View>
      <View style={[s.row, showDivider && s.rowBorder]}>
        {/* Nombre + ícono */}
        <View style={s.left}>
          <Text style={s.nombre} numberOfLines={1}>{t.comercio}</Text>
          <QuestionIcon variant={cfg.variant} active={open} onPress={toggle} />
        </View>

        {/* Monto + etiqueta */}
        <View style={s.right}>
          <Text style={[s.monto, { color: t.tipoCuota === 'con_interes' ? COLORS.danger : COLORS.textPrimary }]}>
            {fmt(t.monto)}/mes
          </Text>
          <Text style={[s.etiqueta, { color: cfg.etiquetaColor }]}>
            {cfg.etiqueta}
          </Text>
        </View>
      </View>

      {/* Tooltip expandible */}
      {open && (
        <View style={s.tooltipWrap}>
          <TooltipBubble
            variant={cfg.variant}
            title={cfg.title}
            body={cfg.body}
            example={cfg.example}
            alert={cfg.alert}
            linkLabel={cfg.linkLabel}
            onLinkPress={cfg.linkLabel ? () => {
              close();
              router.push({ pathname: '/simular', params: { deudaId: t.id } });
            } : undefined}
            onClose={close}
          />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection:    'row',
    alignItems:       'center',
    justifyContent:   'space-between',
    paddingHorizontal:SPACING.md,
    paddingVertical:  SPACING.sm,
  },
  rowBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.bgPage,
  },
  left: {
    flexDirection: 'row',
    alignItems:    'center',
    flex:          1,
    marginRight:   SPACING.sm,
  },
  nombre: {
    fontSize:   12,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
    flexShrink: 1,
  },
  right: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  monto: {
    fontSize:   13,
    fontWeight: String(FONTS.bold) as any,
  },
  etiqueta: {
    fontSize:   9,
    fontWeight: String(FONTS.medium) as any,
    marginTop:  1,
  },
  tooltipWrap: {
    marginHorizontal: SPACING.md,
    marginBottom:     SPACING.sm,
  },
});
