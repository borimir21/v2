// Todos los tipos de la app en un solo lugar.
// Estos tipos vienen directamente del parser del estado de cuenta Santander.

export type TipoCuota = 'con_interes' | 'precio_contado' | 'cuota_comercio';

export interface Transaccion {
  id:          string;
  fecha:       string;       // 'DD/MM/YY'
  comercio:    string;       // nombre normalizado
  descripcion: string;       // texto original del PDF
  monto:       number;       // en CLP, positivo = gasto, negativo = pago
  categoriaId: string;
  // Solo si es cuota:
  esCuota:          boolean;
  tipoCuota?:       TipoCuota;
  cuotaActual?:     number;
  cuotasTotales?:   number;
  tasaMensual?:     number;  // 0 si es sin interés
  montoOriginal?:   number;  // precio de la compra
  montoTotalPagar?: number;  // montoOriginal + interés acumulado
}

export interface Periodo {
  id:              string;
  mes:             number;   // 1-12
  anio:            number;
  fechaInicio:     string;
  fechaFin:        string;
  fechaVencimiento:string;
  ingresoNeto:     number;
  totalFacturado:  number;
  totalPagado:     number;
  cupoTotal:       number;
  cupoUtilizado:   number;
  tasaMensual:     number;
  caeCompras:      number;
  transacciones:   Transaccion[];
}

export interface Categoria {
  id:                 string;
  nombre:             string;
  color:              string;
  presupuesto?:       number;   // límite mensual opcional
  comerciosAsociados: string[]; // strings para matching
}

export interface Meta {
  id:           string;
  nombre:       string;
  montoObjetivo:number;
  fechaLimite:  string;   // 'YYYY-MM'
  aportes:      { fecha: string; monto: number }[];
  deudaId?:     string;   // si está vinculada a un prepago
}

// Lo que se guarda en Supabase user_data
export interface UserData {
  periodos:    Periodo[];
  categorias:  Categoria[];
  metas:       Meta[];
  reglas:      { comercio: string; categoriaId: string }[];
  version:     number;
}

// Estado derivado — calculado por selectores, nunca guardado
export interface ResumenMes {
  disponible:       number;   // ingresoNeto - totalCuotasMes
  totalCuotasMes:   number;
  pctCupoUsado:     number;   // 0-100
  pctCuotasIngreso: number;   // 0-100
  pagadoTotal:      boolean;
}