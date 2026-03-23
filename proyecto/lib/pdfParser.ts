// Parser del estado de cuenta PDF de Santander.
// Solo funciona en web (usa PDF.js que requiere DOM).
// Llama a este módulo únicamente desde la pantalla de upload.

import type { Periodo, Transaccion } from '@/types';
import { detectarTipoCuota, categorizarTransaccion } from './categorizer';
import { nanoid } from 'nanoid/non-secure';

// PDF.js se carga como script en el HTML (web only)
declare const pdfjsLib: any;

/**
 * Extrae texto plano de todas las páginas del PDF.
 */
async function extraerTextoPDF(file: File): Promise<string[]> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const paginas: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page    = await pdf.getPage(i);
    const content = await page.getTextContent();
    const texto   = content.items
      .map((item: any) => item.str)
      .join(' ');
    paginas.push(texto);
  }
  return paginas;
}

/**
 * Parser principal. Recibe el File del PDF y retorna un Periodo completo.
 * Lanza un error si el PDF no parece ser un estado de cuenta Santander.
 */
export async function parsearEstadoDeCuenta(
  file: File,
  reglas:     { comercio: string; categoriaId: string }[],
  categorias: { id: string; comerciosAsociados: string[] }[]
): Promise<Periodo> {
  const paginas = await extraerTextoPDF(file);
  const texto   = paginas.join(' ');

  // ── Validar que es un estado de cuenta Santander ──────────────────────
  if (!texto.includes('SANTANDER') || !texto.includes('PERÍODO FACTURADO')) {
    throw new Error('El archivo no parece ser un estado de cuenta Santander.');
  }

  // ── Extraer período ───────────────────────────────────────────────────
  const periodoMatch = texto.match(
    /PERÍODO FACTURADO\s+(\d{2}\/\d{2}\/\d{4})\s+(\d{2}\/\d{2}\/\d{4})/
  );
  if (!periodoMatch) throw new Error('No se encontró el período de facturación.');
  const [, fechaInicio, fechaFin] = periodoMatch;

  // ── Extraer fecha de vencimiento ──────────────────────────────────────
  const vencMatch = texto.match(/PAGAR HASTA\s+(\d{2}\/\d{2}\/\d{4})/);
  const fechaVencimiento = vencMatch ? vencMatch[1] : '';

  // ── Extraer montos generales ───────────────────────────────────────────
  const extractMonto = (pattern: RegExp): number => {
    const m = texto.match(pattern);
    if (!m) return 0;
    return parseInt(m[1].replace(/\./g, '').replace(/\$/g, ''), 10);
  };

  const cupoTotal     = extractMonto(/CUPO TOTAL.*?\$([\d.]+)/);
  const cupoUtilizado = extractMonto(/CUPO UTILIZADO.*?\$([\d.]+)/);
  const totalFacturado= extractMonto(/MONTO TOTAL FACTURADO A PAGAR\s*\$([\d.]+)/);

  // ── Extraer tasas ─────────────────────────────────────────────────────
  const tasaMatch  = texto.match(/TASA INTERÉS VIGENTE.*?(\d+,\d+)\s*%.*?(\d+,\d+)\s*%.*?(\d+,\d+)\s*%/);
  const tasaMensual = tasaMatch ? parseFloat(tasaMatch[2].replace(',', '.')) : 3.35;
  const caeMatch   = texto.match(/CAE\s+(\d+,\d+)\s*%.*?(\d+,\d+)\s*%/);
  const caeCompras = caeMatch ? parseFloat(caeMatch[2].replace(',', '.')) : 40.8;

  // ── Extraer transacciones ─────────────────────────────────────────────
  const transacciones: Transaccion[] = [];

  // Patrón para cuotas con N°cuota
  // Ejemplo: "26/04/24 TELEFONICA PROVIDENCIA CUOTA COMERCIO 0,00 % $ 812.970 $ 812.970 21/24 $33.874"
  const patronCuota = /(\d{2}\/\d{2}\/\d{2})\s+([A-ZÁÉÍÓÚ\s\*]+?)\s+(N\/CUOTAS PRECIO|CUOTA COMERCIO|CUOTA FIJA)\s+([\d,]+)\s*%\s*\$\s*([\d.]+)\s*\$\s*([\d.]+)\s+(\d+)\/(\d+)\s*\$([\d.]+)/g;

  let match;
  while ((match = patronCuota.exec(texto)) !== null) {
    const [, fecha, comercioRaw, tipoDesc, tasaStr, montoOrig, montoTotal, cuotaActStr, cuotasTotStr, cuotaMes] = match;
    const tasa         = parseFloat(tasaStr.replace(',', '.'));
    const tipoCuota    = detectarTipoCuota(tipoDesc, tasa);
    const montoOrigNum = parseInt(montoOrig.replace(/\./g, ''), 10);
    const categoriaId  = categorizarTransaccion(comercioRaw.trim(), reglas, categorias);

    transacciones.push({
      id:              nanoid(),
      fecha,
      comercio:        normalizarComercio(comercioRaw),
      descripcion:     tipoDesc,
      monto:           parseInt(cuotaMes.replace(/\./g, ''), 10),
      categoriaId,
      esCuota:         true,
      tipoCuota,
      cuotaActual:     parseInt(cuotaActStr, 10),
      cuotasTotales:   parseInt(cuotasTotStr, 10),
      tasaMensual:     tasa,
      montoOriginal:   montoOrigNum,
      montoTotalPagar: parseInt(montoTotal.replace(/\./g, ''), 10),
    });
  }

  // Patrón para transacciones simples (sin cuotas)
  // Ejemplo: "SANTIAGO 27/01/26 PAYU *UBER TRIP $1.534"
  const patronSimple = /(?:[A-Z\s]+)?\s+(\d{2}\/\d{2}\/\d{2})\s+([A-ZÁÉÍÓÚ\s\*]+?)\s*\$([\d.]+)(?!\s*\d+\/\d+)/g;
  while ((match = patronSimple.exec(texto)) !== null) {
    const [, fecha, comercioRaw, montoStr] = match;
    const monto       = parseInt(montoStr.replace(/\./g, ''), 10);
    const categoriaId = categorizarTransaccion(comercioRaw.trim(), reglas, categorias);

    // Evitar duplicar cuotas ya parseadas
    const yaAgregada = transacciones.some(t =>
      t.fecha === fecha && t.comercio === normalizarComercio(comercioRaw)
    );
    if (!yaAgregada && monto > 0 && monto < 5_000_000) {
      transacciones.push({
        id:          nanoid(),
        fecha,
        comercio:    normalizarComercio(comercioRaw),
        descripcion: '',
        monto,
        categoriaId,
        esCuota:     false,
      });
    }
  }

  // ── Detectar pagos realizados ─────────────────────────────────────────
  const pagoMatch = texto.match(/MONTO CANCELADO\s*\$\s*-?([\d.]+)/g);
  const totalPagado = pagoMatch
    ? pagoMatch.reduce((sum, m) => {
        const n = m.match(/([\d.]+)$/);
        return sum + (n ? parseInt(n[1].replace(/\./g, ''), 10) : 0);
      }, 0)
    : 0;

  // ── Construir período ─────────────────────────────────────────────────
  const [dia, mes, anio] = fechaInicio.split('/');
  const id = `${anio}-${mes.padStart(2, '0')}`;

  return {
    id,
    mes:              parseInt(mes, 10),
    anio:             parseInt(anio, 10),
    fechaInicio,
    fechaFin,
    fechaVencimiento,
    ingresoNeto:      0,  // el usuario lo ingresa manualmente
    totalFacturado,
    totalPagado,
    cupoTotal,
    cupoUtilizado,
    tasaMensual,
    caeCompras,
    transacciones,
  };
}

function normalizarComercio(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/PAYU \*/g, '')
    .replace(/MERCADOPAGO\*/g, 'MercadoPago ')
    .replace(/DLOCAL \*/g, '')
    .toUpperCase();
}