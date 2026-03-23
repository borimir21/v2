// lib/calculos.ts
// Todas las funciones de cálculo financiero de la app.
// Funciones puras — sin dependencias de React ni del store.
// Testeable de forma aislada.

import type { Transaccion, Periodo } from '@/types';

// ─── Formateo ──────────────────────────────────────────────────────────────
export function fmtCLP(n: number): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
  }).format(Math.round(n));
}

export function fmtK(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000)     return `${sign}$${Math.round(abs / 1_000)}k`;
  return fmtCLP(n);
}

// ─── Dinero disponible real ───────────────────────────────────────────────
/**
 * Calcula cuánta plata queda después de pagar todas las cuotas del mes.
 * Esta es la cifra principal del hero card del dashboard.
 */
export function calcularDisponible(
  ingresoNeto:   number,
  transacciones: Transaccion[]
): number {
  const totalCuotas = transacciones
    .filter(t => t.esCuota)
    .reduce((sum, t) => {
      // Para cuotas sin interés: monto = precio/cuotas (exacto)
      // Para cuotas con interés: monto ya viene calculado del PDF
      return sum + Math.abs(t.monto);
    }, 0);
  return ingresoNeto - totalCuotas;
}

// ─── Uso del cupo ─────────────────────────────────────────────────────────
export function pctCupoUsado(cupoUtilizado: number, cupoTotal: number): number {
  if (cupoTotal === 0) return 0;
  return Math.round((cupoUtilizado / cupoTotal) * 100);
}

export function estadoCupo(pct: number): 'ok' | 'warn' | 'danger' {
  if (pct > 85) return 'danger';
  if (pct > 60) return 'warn';
  return 'ok';
}

// ─── Cálculo de interés total de una cuota ────────────────────────────────
/**
 * Cuánto pagará el usuario de interés en total por una cuota fija.
 * Fórmula de amortización francesa.
 */
export function calcInteresTotal(
  montoOriginal: number,
  cuotasTotales: number,
  tasaMensual:   number   // en porcentaje, ej: 3.09
): number {
  if (tasaMensual === 0 || cuotasTotales === 0) return 0;
  const tasa = tasaMensual / 100;
  const cuotaMens =
    (montoOriginal * tasa * Math.pow(1 + tasa, cuotasTotales)) /
    (Math.pow(1 + tasa, cuotasTotales) - 1);
  return Math.round(cuotaMens * cuotasTotales - montoOriginal);
}

// ─── Simulador de prepago ─────────────────────────────────────────────────
export interface ResultadoPrepago {
  cuotasOriginal:  number;
  cuotasNuevo:     number;
  mesesAhorrados:  number;
  ahorroInteres:   number;
  cuotaMensual:    number;
  totalOriginal:   number;
  totalNuevo:      number;
}

export function simularPrepago(
  t:          Transaccion,
  montoExtra: number
): ResultadoPrepago {
  const restantes = (t.cuotasTotales ?? 1) - (t.cuotaActual ?? 0);
  const tasa      = (t.tasaMensual ?? 0) / 100;

  // Saldo actual de la deuda
  const saldoActual = t.montoTotalPagar
    ? t.montoTotalPagar * (restantes / (t.cuotasTotales ?? 1))
    : Math.abs(t.monto) * restantes;

  const saldoTrasAbono = Math.max(saldoActual - montoExtra, 0);

  if (tasa === 0) {
    // Sin interés: solo acorta cuotas
    const cuotaMens = t.montoOriginal && t.cuotasTotales
      ? Math.round(t.montoOriginal / t.cuotasTotales)
      : Math.abs(t.monto);
    const cuotasAhorradas  = Math.min(Math.floor(montoExtra / cuotaMens), restantes);
    const cuotasNuevo      = restantes - cuotasAhorradas;
    return {
      cuotasOriginal: restantes,
      cuotasNuevo,
      mesesAhorrados: cuotasAhorradas,
      ahorroInteres:  0,
      cuotaMensual:   cuotaMens,
      totalOriginal:  cuotaMens * restantes,
      totalNuevo:     montoExtra + cuotaMens * cuotasNuevo,
    };
  }

  // Con interés: amortización francesa
  const cuotaMens = saldoActual > 0
    ? Math.round(
        (saldoActual * tasa * Math.pow(1 + tasa, restantes)) /
        (Math.pow(1 + tasa, restantes) - 1)
      )
    : 0;

  let cuotasNuevo = 0;
  if (saldoTrasAbono > 0 && cuotaMens > saldoTrasAbono * tasa) {
    cuotasNuevo = Math.ceil(
      Math.log(cuotaMens / (cuotaMens - saldoTrasAbono * tasa)) /
      Math.log(1 + tasa)
    );
  }

  const totalOriginal   = cuotaMens * restantes;
  const totalNuevo      = montoExtra + cuotaMens * cuotasNuevo;
  const ahorroInteres   = Math.max(Math.round(totalOriginal - totalNuevo), 0);

  return {
    cuotasOriginal: restantes,
    cuotasNuevo:    Math.max(cuotasNuevo, 0),
    mesesAhorrados: Math.max(restantes - cuotasNuevo, 0),
    ahorroInteres,
    cuotaMensual:   cuotaMens,
    totalOriginal,
    totalNuevo,
  };
}

// ─── Proyección mensual de cuotas ────────────────────────────────────────
/**
 * Para cada mes futuro, calcula cuánto se pagará en cuotas.
 * Se usa para el gráfico de barras de la pantalla de cuotas.
 */
export function proyectarCuotasMensuales(
  cuotas:    Transaccion[],
  periodoMes:number,
  periodoAnio:number,
  meses:     number = 24
): { label: string; total: number }[] {
  const resultado: { label: string; total: number }[] = [];

  for (let i = 0; i < meses; i++) {
    let m = periodoMes + i, a = periodoAnio;
    while (m > 12) { m -= 12; a++; }

    const totalMes = cuotas.reduce((sum, t) => {
      if (!t.cuotaActual || !t.cuotasTotales) return sum;
      const restantes = t.cuotasTotales - t.cuotaActual;
      if (i < restantes) {
        // Esta cuota todavía está activa en el mes i
        const cuotaMens = t.montoOriginal && t.cuotasTotales
          ? Math.round(t.montoOriginal / t.cuotasTotales)
          : Math.abs(t.monto);
        return sum + cuotaMens;
      }
      return sum;
    }, 0);

    resultado.push({
      label: new Date(a, m - 1).toLocaleDateString('es-CL', {
        month: 'short', year: '2-digit',
      }),
      total: totalMes,
    });
  }
  return resultado;
}

// ─── Fecha de término de una cuota ───────────────────────────────────────
export function fechaTerminoCuota(
  t:          Transaccion,
  periodoMes: number,
  periodoAnio:number
): { mes: number; anio: number; label: string } {
  const restantes = (t.cuotasTotales ?? 1) - (t.cuotaActual ?? 0);
  let m = periodoMes + restantes, a = periodoAnio;
  while (m > 12) { m -= 12; a++; }
  return {
    mes:   m,
    anio:  a,
    label: new Date(a, m - 1).toLocaleDateString('es-CL', {
      month: 'short', year: '2-digit',
    }),
  };
}

// ─── Factibilidad de una meta ─────────────────────────────────────────────
export interface FactibilidadMeta {
  aporteMensualNecesario: number;
  esAlcanzable:           boolean;
  mesesRestantes:         number;
  pctAportado:            number;
}

export function calcFactibilidadMeta(
  montoObjetivo: number,
  fechaLimite:   string,    // 'YYYY-MM'
  aporteActual:  number,
  disponibleMes: number
): FactibilidadMeta {
  const ahora  = new Date();
  const limite = new Date(fechaLimite + '-01');
  const meses  = Math.max(
    (limite.getFullYear() - ahora.getFullYear()) * 12 +
    (limite.getMonth()    - ahora.getMonth()), 1
  );
  const falta          = Math.max(montoObjetivo - aporteActual, 0);
  const mensualNecesario = Math.round(falta / meses);

  return {
    aporteMensualNecesario: mensualNecesario,
    esAlcanzable:           mensualNecesario <= disponibleMes,
    mesesRestantes:         meses,
    pctAportado:            Math.min(Math.round((aporteActual / montoObjetivo) * 100), 100),
  };
}
