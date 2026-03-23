// Paleta de colores y espaciado — única fuente de verdad para toda la app.
// Nunca hardcodear colores en los componentes: siempre importar desde aquí.

export const COLORS = {
  // Primarios
  accent:   '#4361EE',
  primary:  '#1A1A2E',
  // Semáforos
  success:  '#1D9E75',
  warning:  '#F59E0B',
  danger:   '#E63946',
  // Texto
  textPrimary:   '#1A1A2E',
  textSecondary: '#6B7280',
  textMuted:     '#9CA3AF',
  // Fondos
  bgPage:   '#F3F4F6',
  bgCard:   '#FFFFFF',
  bgSurface:'#F9FAFB',
  // Bordes
  border:   '#E5E7EB',
  borderMid:'#D1D5DB',
  // Tooltips por tipo de cuota
  tooltipDark:   '#1E293B',  // cuota con interés
  tooltipGreen:  '#F0FDF4',  // precio contado
  tooltipAmber:  '#FFFBEB',  // cuota comercio
  // Fills semáforos
  dangerFill:  '#FEF2F2',
  warningFill: '#FFFBEB',
  successFill: '#F0FDF4',
} as const;

export const FONTS = {
  regular: 400,
  medium:  500,
  bold:    700,
} as const;

export const RADIUS = {
  sm:  6,
  md:  10,
  lg:  14,
  xl:  20,
  pill: 999,
} as const;

export const SPACING = {
  xs:  4,
  sm:  8,
  md:  12,
  lg:  16,
  xl:  24,
  xxl: 32,
} as const;

// Mapa de colores por categoría de gasto
export const CATEGORY_COLORS: Record<string, string> = {
  cuotas:       '#4361EE',
  supermercado: '#1D9E75',
  transporte:   '#F59E0B',
  restaurants:  '#7C3AED',
  bencina:      '#E63946',
  delivery:     '#F97316',
  salud:        '#1D9E75',
  streaming:    '#3B82F6',
  otros:        '#6B7280',
};