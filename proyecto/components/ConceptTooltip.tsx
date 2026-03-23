// components/ConceptTooltip.tsx
// Tooltip para los 3 conceptos financieros generales:
//   - Mínimo vs total a pagar
//   - Cupo vs saldo adeudado
//   - CAE y tasa de interés
// Todos usan variante 'dark'. El contenido se adapta con los datos reales del usuario.

import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TooltipBubble, QuestionIcon } from './TooltipBubble';
import { COLORS, SPACING, FONTS } from '@/constants/theme';

export type ConceptKey =
  | 'total_pagar'
  | 'minimo_pagar'
  | 'saldo_adeudado'
  | 'cupo_utilizado'
  | 'cupo_disponible'
  | 'cae'
  | 'tasa_mensual';

interface ConceptTooltipProps {
  conceptKey: ConceptKey;
  label:      string;
  value:      string;
  valueColor?:string;
  // Datos del período para personalizar el tooltip
  datos?: {
    totalFacturado?:  number;
    totalPagado?:     number;
    tasaMensual?:     number;
    caeCompras?:      number;
    cupoTotal?:       number;
    cupoUtilizado?:   number;
    cupoDisponible?:  number;
    saldoAdeudado?:   number;
  };
}

function fmt(n: number) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

// Construye el contenido del tooltip según el concepto y los datos del período
function buildContent(key: ConceptKey, datos?: ConceptTooltipProps['datos']) {
  const tasa  = datos?.tasaMensual ?? 3.35;
  const cae   = datos?.caeCompras  ?? 40.8;
  const total = datos?.totalFacturado ?? 0;
  const cupoDisp = datos?.cupoDisponible ?? 0;

  switch (key) {
    case 'total_pagar':
      return {
        title: 'Total a pagar — ¿qué significa?',
        body:  'Es todo lo que facturó Santander este mes: tus compras, cuotas y cargos sumados. Si pagas este monto completo antes del vencimiento, no pagas intereses sobre nada.',
        example: total > 0 ? {
          label: 'En tu caso',
          lines: [`Pagas ${fmt(total)} → $0 de interés extra este mes`],
        } : undefined,
      };

    case 'minimo_pagar':
      return {
        title: 'Mínimo a pagar — ojo con esto',
        body:  `El banco te permite pagar menos, pero el saldo restante sigue generando interés del ${tasa.toFixed(2)}% mensual sobre el total que debas.`,
        example: total > 0 ? {
          label: 'Lo que cuesta no pagar el total',
          lines: [`~${fmt(total * (tasa / 100))} extra por mes si no pagas nada`],
        } : undefined,
        alert: 'Pagar solo el mínimo no cancela la deuda — los intereses siguen corriendo.',
      };

    case 'saldo_adeudado':
      return {
        title: 'Cupo usado ≠ saldo adeudado',
        body:  'El saldo adeudado es lo que deberías pagar hoy para quedar a cero con la tarjeta. El cupo bloqueado es mayor porque incluye cuotas futuras que aún no te han cobrado.',
        example: datos?.cupoUtilizado && datos?.saldoAdeudado ? {
          label: 'Por qué difieren en tu caso',
          lines: [
            `Cupo usado ${fmt(datos.cupoUtilizado)} → incluye cuotas hasta 2027`,
            `Saldo hoy ${fmt(datos.saldoAdeudado)} → lo que pagarías para quedar a cero`,
          ],
        } : undefined,
        alert: cupoDisp < 500_000
          ? `Con ${fmt(cupoDisp)} disponibles, evita compras sobre ${fmt(cupoDisp * 0.7)}.`
          : undefined,
      };

    case 'cupo_utilizado':
      return {
        title: 'Por qué el cupo bloqueado es tan alto',
        body:  'El banco bloquea el cupo por el total de todas tus cuotas futuras comprometidas, aunque aún no te las hayan cobrado. Por eso puede estar casi agotado aunque el saldo actual sea menor.',
        example: datos?.cupoUtilizado && datos?.cupoTotal ? {
          label: 'Tu caso',
          lines: [
            `${Math.round((datos.cupoUtilizado / datos.cupoTotal) * 100)}% del cupo bloqueado por cuotas futuras`,
          ],
        } : undefined,
      };

    case 'cupo_disponible':
      return {
        title: 'Cupo disponible — tu margen de emergencia',
        body:  'Es lo que puedes gastar hoy con la tarjeta. Mantener al menos $300k disponibles es importante para emergencias.',
        alert: cupoDisp < 300_000
          ? 'Tu cupo disponible está en zona crítica. Evita nuevas compras en cuotas por ahora.'
          : cupoDisp < 500_000
          ? 'Tu cupo disponible es bajo. Úsalo solo para emergencias.'
          : undefined,
      };

    case 'cae':
      return {
        title: '¿Qué es el CAE?',
        body:  `El Costo Anual Equivalente es el precio real de tu deuda en 12 meses. Incluye interés + comisiones + cargos del banco.`,
        example: {
          label: `Lo que significa el ${cae.toFixed(1)}%`,
          lines: [
            `Por cada $100.000 en deuda → pagas ${fmt(100_000 * (cae / 100))} extra al año`,
            'Prepaga primero la deuda con mayor CAE: ahorras más interés',
          ],
        },
      };

    case 'tasa_mensual':
      return {
        title: 'Tasa mensual vs costo anual real',
        body:  `El banco muestra la tasa mensual (${tasa.toFixed(2)}%) porque el número se ve pequeño. Pero se acumula mes a mes.`,
        example: {
          label: 'La diferencia',
          lines: [
            `${tasa.toFixed(2)}% mensual = ${(((1 + tasa / 100) ** 12 - 1) * 100).toFixed(1)}% anual efectivo`,
            `Por $100.000 en deuda → ${fmt(100_000 * ((1 + tasa / 100) ** 12 - 1))} de costo al año`,
          ],
        },
      };

    default:
      return { title: '', body: '' };
  }
}

export function ConceptTooltip({
  conceptKey, label, value, valueColor, datos,
}: ConceptTooltipProps) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen(v => !v), []);
  const close  = useCallback(() => setOpen(false), []);

  const content = buildContent(conceptKey, datos);

  return (
    <View>
      {/* Fila de dato */}
      <View style={s.row}>
        <View style={s.labelWrap}>
          <Text style={s.label}>{label}</Text>
          <QuestionIcon variant="dark" active={open} onPress={toggle} />
        </View>
        <Text style={[s.value, valueColor ? { color: valueColor } : undefined]}>
          {value}
        </Text>
      </View>

      {/* Tooltip */}
      {open && (
        <View style={s.tooltipWrap}>
          <TooltipBubble
            variant="dark"
            title={content.title}
            body={content.body}
            example={content.example}
            alert={content.alert}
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
    borderBottomWidth:0.5,
    borderBottomColor:COLORS.bgPage,
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems:    'center',
    flex:          1,
  },
  label: {
    fontSize: 12,
    color:    COLORS.textSecondary,
  },
  value: {
    fontSize:   13,
    fontWeight: String(FONTS.bold) as any,
    color:      COLORS.textPrimary,
  },
  tooltipWrap: {
    marginHorizontal: SPACING.md,
    marginBottom:     SPACING.sm,
  },
});
