// Detecta el tipo de cuota a partir del texto del PDF de Santander.
// Retorna: 'con_interes' | 'precio_contado' | 'cuota_comercio'
// Esta lógica determina el COLOR del ícono (?) en toda la app.

import type { TipoCuota } from '@/types';

/**
 * Detecta el tipo de cuota desde la descripción raw del PDF.
 * Ejemplos reales del estado de cuenta:
 *   'N/CUOTAS PRECIO'    → precio_contado   (verde)
 *   'CUOTA COMERCIO'     → cuota_comercio   (ámbar)
 *   'CUOTA FIJA'         → con_interes      (azul)
 */
export function detectarTipoCuota(
  descripcion: string,
  tasa: number
): TipoCuota {
  const desc = descripcion.toUpperCase().trim();

  if (desc.includes('N/CUOTAS PRECIO') || desc.includes('NCUOTAS PRECIO')) {
    return 'precio_contado';
  }
  if (desc.includes('CUOTA COMERCIO')) {
    return 'cuota_comercio';
  }
  if (tasa > 0) {
    return 'con_interes';
  }
  // Fallback: si tasa = 0 y no matchea ningún patrón, tratar como precio contado
  return 'precio_contado';
}

/**
 * Categoriza una transacción a partir de su nombre de comercio.
 * Primero aplica reglas aprendidas del usuario (reglas),
 * luego usa las categorías predefinidas con sus comerciosAsociados.
 */
export function categorizarTransaccion(
  comercio: string,
  reglas:      { comercio: string; categoriaId: string }[],
  categorias:  { id: string; comerciosAsociados: string[] }[]
): string {
  const nombre = comercio.toUpperCase().trim();

  // 1. Reglas personalizadas del usuario (aprendidas)
  const regla = reglas.find(r => nombre.includes(r.comercio.toUpperCase()));
  if (regla) return regla.categoriaId;

  // 2. Matching con categorías predefinidas
  for (const cat of categorias) {
    if (cat.comerciosAsociados.some(c => nombre.includes(c.toUpperCase()))) {
      return cat.id;
    }
  }

  return 'otros';
}

/**
 * Calcula el interés total de una cuota fija.
 * Solo aplica para cuotas con_interes.
 */
export function calcularInteresTotal(
  montoOriginal: number,
  cuotasTotales: number,
  tasaMensual:   number   // ej: 3.09 (no 0.0309)
): number {
  if (tasaMensual === 0) return 0;
  const tasa = tasaMensual / 100;
  // Fórmula de amortización francesa
  const cuotaMensual = (montoOriginal * tasa * Math.pow(1 + tasa, cuotasTotales)) /
                       (Math.pow(1 + tasa, cuotasTotales) - 1);
  const totalAPagar  = cuotaMensual * cuotasTotales;
  return Math.round(totalAPagar - montoOriginal);
}