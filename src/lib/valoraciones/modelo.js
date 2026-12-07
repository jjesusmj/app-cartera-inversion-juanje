// De una valoración guardada (Firestore, colección `valoraciones`, un documento
// por ticker) a lo que enseña la tabla. Funciones puras, sin red.
//
// Documento guardado (lo rellenará la fase 5; mientras no exista, la empresa
// sale «sin valorar»):
// {
//   symbol, fecha: 'AAAA-MM-DD' (datos a fecha), moneda,
//   cierres: ['2026-12-31', …]           cierre de cada ejercicio, el primero es el año en curso
//   pesos: { per, ev_ebit, ev_fcf }, usar: { ev_fcf: false, … },
//   fechasEx: ['AAAA-MM-DD', …]           opcional, fechas ex del año en curso
//   fiabilidad: { nota }, medianaPER5,
//   historia: { base, optimista, pesimista },
//   fuentes: [{ dato, fuente, fecha }],
//   escenarios: {
//     base | optimista | pesimista: {
//       hoy:   { bpa, ebit, fcf, deudaNeta, acciones },     TTM sin extraordinarios; fcf = FCF*
//       anios: [{ bpa, ebit, fcf, deudaNeta, acciones }],   uno por cierre
//       mult:  { per, ev_ebit, ev_fcf },
//       dpa:   [ … ]                                         uno por cierre
//     }
//   }
// }

import { valorar, margen as calcMargen, precioMaximo, veredicto, ponderado } from './valor.js';
import { cagr } from './cagr.js';
import { factorFiabilidad } from './fiabilidad.js';

import { REGLAS_VERSION } from './automatica.js';

// ¿Hay que volver a calcular una valoración automática guardada? Sí si no existe,
// si se calculó con otras reglas, si tiene más de 7 días o si desde entonces la
// empresa ha presentado resultados. Las valoraciones revisadas a mano no se tocan.
export function hayQueRecalcular(v, hoy) {
  if (!v) return true;
  if (v.automatica === false || v.revisada) return false;
  if (v.version !== REGLAS_VERSION || !v.fecha) return true;
  const dias = (new Date(hoy) - new Date(v.fecha)) / 86400000;
  if (dias > 7) return true;
  return !!(v.proximosResultados && v.proximosResultados <= hoy && v.fecha < v.proximosResultados);
}

export const ESCENARIOS = ['base', 'pesimista', 'optimista', 'ponderado'];
const PROPIOS = ['base', 'optimista', 'pesimista'];

// ¿Tiene la valoración lo mínimo para calcular? Si no, «sin valorar».
export function valoracionCompleta(v) {
  if (!v || v.sinValorar || !Array.isArray(v.cierres) || !v.cierres.length || !v.pesos || !v.escenarios) return false;
  return PROPIOS.every((k) => {
    const e = v.escenarios[k];
    return e && e.hoy && e.mult && Array.isArray(e.anios) && e.anios.length === v.cierres.length
      && Array.isArray(e.dpa) && e.dpa.length === v.cierres.length;
  });
}

// Valor de hoy y de cada cierre para los cuatro escenarios.
export function calcularEscenarios(v) {
  const r = {};
  for (const k of PROPIOS) {
    const e = v.escenarios[k];
    const val = valorar({ hoy: e.hoy, anios: e.anios, mult: e.mult, pesos: v.pesos, usar: v.usar || {} });
    r[k] = { ...val, mult: e.mult, dpa: e.dpa, bpa: e.anios.map((a) => a.bpa), acciones: e.hoy.acciones };
  }
  const { base: b, optimista: o, pesimista: p } = r;
  r.ponderado = {
    viHoy: ponderado(b.viHoy, o.viHoy, p.viHoy),
    po: ponderado(b.po, o.po, p.po),
    dpa: ponderado(b.dpa, o.dpa, p.dpa),
    bpa: ponderado(b.bpa, o.bpa, p.bpa),
    mult: { per: ponderado(b.mult.per, o.mult.per, p.mult.per), ev_ebit: ponderado(b.mult.ev_ebit, o.mult.ev_ebit, p.mult.ev_ebit), ev_fcf: ponderado(b.mult.ev_fcf, o.mult.ev_fcf, p.mult.ev_fcf) },
    acciones: b.acciones,
    usados: b.usados,
    respaldo: b.respaldo || o.respaldo || p.respaldo || null,
  };
  return r;
}

// Una fila de la tabla. precio en vivo (o null), hoy 'AAAA-MM-DD', m = margen exigido.
export function filaValoracion(v, { precio, hoy, margenExigido = 0.25, escenario = 'base' }) {
  if (!valoracionCompleta(v)) return { valorada: false };
  const esc = calcularEscenarios(v)[escenario];
  const vi = esc.viHoy;
  const fila = {
    valorada: true,
    vi,
    precioMax: vi != null ? precioMaximo(vi, margenExigido) : null,
    multiplo: esc.mult.per,
    usados: esc.usados,
    // Regla del 40 % sin ningún múltiplo: se valora con uno solo (valoración de baja confianza)
    bajaConfianza: esc.respaldo?.motivo || null,
    po: esc.po,
    dpa: esc.dpa,
    bpa: esc.bpa,
    fecha: v.fecha || null,
    fiabilidad: v.fiabilidad?.nota ?? null,
    nivelFiabilidad: v.fiabilidad?.nota != null ? factorFiabilidad(v.fiabilidad.nota).nivel : null,
    capitalizacion: null, margen: null, veredicto: null, conTuMargen: false,
    cagr: null, cagrSinDiv: null, perForward: null,
  };
  if (precio == null || !(precio > 0) || vi == null || !(vi > 0)) return fila;
  fila.margen = calcMargen(precio, vi);
  fila.veredicto = veredicto(precio, vi);
  fila.conTuMargen = fila.margen >= margenExigido;
  fila.capitalizacion = esc.acciones ? precio * esc.acciones : null;
  fila.perForward = esc.bpa[0] > 0 ? precio / esc.bpa[0] : null;
  // Solo los cierres que aún no han pasado (la valoración puede tener meses)
  const desde = v.cierres.findIndex((c) => c > hoy);
  const ultimo = esc.po[esc.po.length - 1];
  if (ultimo != null && desde >= 0) {
    const c = cagr({
      precio, hoy, valorFinal: ultimo,
      cierres: v.cierres.slice(desde), dpa: esc.dpa.slice(desde),
      fechasEx: desde === 0 ? v.fechasEx : undefined,
    });
    fila.cagr = c.conDividendos;
    fila.cagrSinDiv = c.sinDividendos;
  }
  return fila;
}
