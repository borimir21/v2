// components/TooltipBubble.tsx
// Burbuja de tooltip genérica reutilizable.
// Soporta tres variantes visuales: dark (azul oscuro), green, amber.
// Se posiciona debajo del elemento que lo dispara via onLayout.

import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  LayoutChangeEvent,
} from 'react-native';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';

export type TooltipVariant = 'dark' | 'green' | 'amber';

interface TooltipBubbleProps {
  variant:    TooltipVariant;
  title:      string;
  body:       string;
  example?:   { label: string; lines: string[] };
  alert?:     string;
  linkLabel?: string;
  onLinkPress?:() => void;
  onClose:    () => void;
}

const VARIANT_STYLES = {
  dark:  { bg: '#1E293B', border: 'transparent', title: '#FFFFFF', body: '#94A3B8', ex: 'rgba(255,255,255,0.07)', exText: '#E2E8F0', exLabel: '#64748B', alert: 'rgba(239,68,68,0.15)', alertText: '#FCA5A5', arrow: '#1E293B' },
  green: { bg: '#F0FDF4', border: '#BBF7D0',     title: '#15803D', body: '#166534', ex: 'rgba(21,128,61,0.08)',  exText: '#15803D', exLabel: '#166534', alert: 'transparent',             alertText: 'transparent', arrow: '#F0FDF4' },
  amber: { bg: '#FFFBEB', border: '#FDE68A',     title: '#92400E', body: '#713F12', ex: 'rgba(146,64,14,0.08)', exText: '#78350F', exLabel: '#92400E', alert: 'transparent',             alertText: 'transparent', arrow: '#FFFBEB' },
} as const;

export function TooltipBubble({
  variant, title, body, example, alert, linkLabel, onLinkPress, onClose,
}: TooltipBubbleProps) {
  const v      = VARIANT_STYLES[variant];
  const fadeAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue:         1,
      duration:        150,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleClose = () => {
    Animated.timing(fadeAnim, {
      toValue:         0,
      duration:        100,
      useNativeDriver: true,
    }).start(onClose);
  };

  return (
    <Animated.View style={{ opacity: fadeAnim }}>
      {/* Triángulo apuntador */}
      <View style={[s.arrow, { borderBottomColor: v.arrow }]} />

      <View style={[
        s.bubble,
        { backgroundColor: v.bg, borderColor: v.border, borderWidth: variant !== 'dark' ? 1 : 0 },
      ]}>
        {/* Botón cerrar */}
        <TouchableOpacity style={s.closeBtn} onPress={handleClose} hitSlop={8}>
          <Text style={[s.closeTxt, { color: v.body }]}>✕</Text>
        </TouchableOpacity>

        <Text style={[s.title, { color: v.title }]}>{title}</Text>
        <Text style={[s.body,  { color: v.body  }]}>{body}</Text>

        {example && (
          <View style={[s.exBox, { backgroundColor: v.ex }]}>
            <Text style={[s.exLabel, { color: v.exLabel }]}>{example.label}</Text>
            {example.lines.map((l, i) => (
              <Text key={i} style={[s.exVal, { color: v.exText }]}>{l}</Text>
            ))}
          </View>
        )}

        {alert && variant === 'dark' && (
          <View style={[s.alertBox, { backgroundColor: v.alert }]}>
            <Text style={[s.alertTxt, { color: v.alertText }]}>{alert}</Text>
          </View>
        )}

        {linkLabel && onLinkPress && (
          <TouchableOpacity onPress={onLinkPress} style={s.link}>
            <Text style={s.linkTxt}>{linkLabel} →</Text>
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
}

// ─── Ícono (?) ─────────────────────────────────────────────────────────────
interface QuestionIconProps {
  variant: TooltipVariant;
  active:  boolean;
  onPress: () => void;
}

const ICON_COLORS = {
  dark:  { bg: '#EEF2FF', border: '#C7D2FE', text: '#4361EE', activeBg: '#4361EE', activeText: '#FFFFFF' },
  green: { bg: '#F0FDF4', border: '#BBF7D0', text: '#1D9E75', activeBg: '#1D9E75', activeText: '#FFFFFF' },
  amber: { bg: '#FFFBEB', border: '#FDE68A', text: '#F59E0B', activeBg: '#F59E0B', activeText: '#FFFFFF' },
} as const;

export function QuestionIcon({ variant, active, onPress }: QuestionIconProps) {
  const c = ICON_COLORS[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={8}
      style={[
        s.qIcon,
        {
          backgroundColor: active ? c.activeBg  : c.bg,
          borderColor:     active ? c.activeBg  : c.border,
        },
      ]}
    >
      <Text style={[s.qTxt, { color: active ? c.activeText : c.text }]}>?</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  arrow: {
    width:              0,
    height:             0,
    borderLeftWidth:    7,
    borderRightWidth:   7,
    borderBottomWidth:  8,
    borderLeftColor:    'transparent',
    borderRightColor:   'transparent',
    marginLeft:         20,
    marginBottom:       -1,
  },
  bubble: {
    borderRadius:RADIUS.md,
    padding:     SPACING.md,
    gap:         SPACING.xs,
  },
  closeBtn: {
    position: 'absolute',
    top:      SPACING.sm,
    right:    SPACING.sm,
  },
  closeTxt: {
    fontSize: 11,
  },
  title: {
    fontSize:   13,
    fontWeight: String(FONTS.bold) as any,
    paddingRight:SPACING.lg,
  },
  body: {
    fontSize:  12,
    lineHeight:18,
  },
  exBox: {
    borderRadius:  RADIUS.sm,
    padding:       SPACING.sm,
    gap:           2,
    marginTop:     SPACING.xs,
  },
  exLabel: { fontSize: 10 },
  exVal:   { fontSize: 12, fontWeight: String(FONTS.bold) as any },
  alertBox:{
    borderRadius:  RADIUS.sm,
    padding:       SPACING.sm,
    marginTop:     SPACING.xs,
  },
  alertTxt:{ fontSize: 11, fontWeight: String(FONTS.medium) as any },
  link:    { marginTop: SPACING.xs },
  linkTxt: { fontSize: 12, color: COLORS.accent, fontWeight: String(FONTS.medium) as any },
  qIcon: {
    width:        16,
    height:       16,
    borderRadius: RADIUS.pill,
    borderWidth:  0.5,
    alignItems:   'center',
    justifyContent:'center',
    marginLeft:   4,
  },
  qTxt: { fontSize: 9, fontWeight: String(FONTS.bold) as any },
});
