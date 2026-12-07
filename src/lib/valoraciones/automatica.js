// Valoración automática (escenarios base, optimista y pesimista) a partir de los
// datos gratuitos de /api/valoracion-datos. Función pura, sin red: se prueba con
// datos fijos. Toda valoración que sale de aquí es «automática · no revisada».
//
// Unidades: las cifras de empresa se pasan a millones; BPA y dividendo, por acción.
//
// Reglas (versión REGLAS_VERSION; cada una queda anotada en `reglas` con su fuente):
//  1. Años 1 y 2 (ejercicio en curso y siguiente): consenso de Yahoo (BPA y ventas)
//     recortado por el factor de fiabilidad.
//  2. Años 3 a 5: el crecimiento del BPA pasa en línea recta del del año 2 al objetivo
//     = el menor entre el +5 años de Yahoo, el histórico (4 ejercicios) y el 20 %
//     (con suelo de −20 %). Un histórico negativo cuenta 0 % si el consenso del año 2
//     crece (no se proyecta un bache pasado contra lo que esperan los analistas). Sin
//     +5 años ni histórico, el crecimiento del consenso del año 2; sin eso, no se valora.
//     Las ventas crecen al mismo ritmo.
//  3. Margen EBIT, conversión del beneficio en FCF, intereses y SBC sobre ventas,
//     impuestos y variación de acciones: media de los 3 últimos ejercicios, constantes.
//  4. Deuda neta: la del último balance − FCF + dividendos + recompras de cada año
//     (recompras = acciones que desaparecen al ritmo histórico × cotización de hoy).
//  5. Optimista y pesimista: múltiplos de la regla y crecimiento de los años 3-5
//     × 1,25 y × 0,6. Ponderado 50/25/25 (lo calcula modelo.js).
//  6. Fiabilidad: Yahoo solo da unas 4 sorpresas del BPA; su nota pesa el 100 %
//     y se marca «datos limitados». Sin sorpresas: «sin datos» y sin recorte por ese
//     motivo (solo el −5 % si el consenso pide crecer 5 puntos más que el histórico).
//  7. Puntos del múltiplo justo: solo los que se pueden calcular; el resto, 0 y
//     se listan como «sin datos».
//  8. Cíclica: caída pico-suelo del EBIT > 40 % y de las VENTAS > 15 % (hasta 10 años;
//     no cuenta una caída en 2020-2021 recuperada en 2 años). Si solo cae el EBIT
//     (amortización de una compra grande, un cargo puntual) no es ciclo. El PER de hoy
//     se aplica al BPA medio de hasta 5 años.
//  9. Bancos y aseguradoras: solo PER (EV/EBIT y EV/FCF no tienen sentido).
// 10. Dividendo del año en curso: el mayor entre el anual de Yahoo y el pagado el
//     último ejercicio; después, la regla general de dividendo.js.
// 11. ROIC sin compras = (EBIT sin extraordinarios + amortización de intangibles) ×
//     (1 − impuestos) / (capital invertido − fondo de comercio − intangibles): sin el
//     sobreprecio pagado en las compras ni su amortización. Si Yahoo no da intangibles,
//     solo se quita el fondo de comercio. Si ese capital es ≤ 0 con EBIT positivo, ROIC
//     muy alto: se toma 100 %.
// 12. Regla del 40 % sin ningún múltiplo: respaldo de valor.js (uno solo, «valoración
//     de baja confianza»). Bancos: solo PER, sin regla del 40 %.
// 13. Mediana del PER de 5 años: la de /api/historico-multiplo; si no hay (Europa),
//     precios diarios de Yahoo / BPA del último ejercicio publicado (ejercicios disponibles).
// 15. BPA en la base del consenso (decidido el 7 dic 2026): los analistas dan el BPA
//     «ajustado», sin la amortización de intangibles de compras. El BPA de hoy y el
//     histórico se calculan igual: (beneficio sin extraordinarios + amortización de
//     intangibles × (1 − impuestos)) / acciones. Se contrasta el del último ejercicio
//     con el BPA real que da el consenso para ese año: si difieren más del 5 %, se avisa
//     y manda el BPA real del consenso: el BPA de hoy y el histórico se pasan a su base
//     (× BPA real del consenso / BPA propio) y se les aplica el crecimiento del consenso
//     (como la referencia: crecimiento del consenso sobre el BPA real). Si difieren más
//     del 50 % el dato del consenso no es creíble (otro ejercicio, otra clase de acción):
//     se avisa y se queda el BPA propio.
// 16. EBITA (decidido el 7 dic 2026): el EV/EBIT usa el EBIT sin extraordinarios más la
//     amortización de intangibles de compras, en la misma base que el BPA ajustado. Vale
//     para el EBIT de hoy, el margen con que se proyecta y el ROIC.
// 17. El crecimiento g del múltiplo justo se mide desde el último ejercicio cerrado (BPA
//     real en la base del consenso) hasta el año 5, porque el consenso va por ejercicios;
//     los 12 meses solo sirven para el valor de hoy.
// 14. Deuda (en la ruta): con normas de EE. UU., deuda financiera sin arrendamientos
//     (su alquiler ya resta en el EBITDA); con NIIF, deuda total con arrendamientos.
// 18. Un múltiplo con valor negativo o nulo (hoy o algún año) queda fuera de la mediana
//     y del cálculo (valor.js): un múltiplo sobre una magnitud negativa no da precio.
// 19. Utilities reguladas (decidido el 7 dic 2026): sector Utilities salvo los productores
//     independientes (venden a precio de mercado, sin tarifa regulada). Su deuda alta es
//     estructural (activos con retorno regulado) y su FCF sale negativo por la inversión
//     en red: pesos PER 60 / EV-EBIT 40 / EV-FCF 0 (EV/FCF no se calcula, así tampoco
//     entra en la mediana de la regla del 40 %: es una exclusión de raíz, no a mano) y el −2 por deuda
//     solo si la deuda neta pasa de 6 veces el EBITDA (en vez de 3).

import { fcfAjustado, valorar } from './valor.js';
import { multiploJusto, pesosMultiplos, crecimientoBPA } from './multiploJusto.js';
import { puntosSorpresa, factorFiabilidad } from './fiabilidad.js';
import { dividendos } from './dividendo.js';

export const REGLAS_VERSION = 6;
const M = 1e6;
const esNum = (x) => typeof x === 'number' && Number.isFinite(x);
const media = (xs) => {
  const v = xs.filter(esNum);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
};
const mediana = (xs) => {
  const v = xs.filter(esNum).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const masAnios = (fecha, n) => `${Number(fecha.slice(0, 4)) + n}${fecha.slice(4)}`;
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Number(x.toFixed(2));
const r3 = (x) => Number(x.toFixed(3));

export function esBancoOAseguradora(d) {
  return /bank|banco|insurance|seguro|reinsurance/i.test(`${d.industria || ''}`);
}

// Regla 19: eléctricas y utilities reguladas (no los productores independientes).
export function esUtilityRegulada(d) {
  return d.sector === 'Utilities' && !/independent power/i.test(`${d.industria || ''}`);
}

// Caída pico-suelo más grande de una serie [{ fin, ebit }] (0,45 = 45 %), sin la
// caída de 2020-2021 si en 2 años se volvió al pico anterior.
export function caidaPicoSuelo(serie, campo = 'ebit') {
  const v = (serie || []).filter((x) => esNum(x[campo]));
  let peor = 0;
  for (let i = 1; i < v.length; i++) {
    const previos = v.slice(0, i);
    const pico = Math.max(...previos.map((x) => x[campo]));
    if (!(pico > 0)) continue;
    const caida = 1 - v[i][campo] / pico;
    const anio = Number(v[i].fin.slice(0, 4));
    const covid = (anio === 2020 || anio === 2021) && v.slice(i + 1, i + 3).some((x) => x[campo] >= pico);
    if (!covid) peor = Math.max(peor, caida);
  }
  return peor;
}

// Mediana del PER de 5 años cuando /api/historico-multiplo no da BPA (Europa): precio
// diario / BPA del último ejercicio publicado (se da por publicado 75 días tras el
// cierre). Solo cubre los ejercicios que da Yahoo (unos 4). precios: [[fecha, precio]].
export function medianaPERAnual(precios, anios, hoy) {
  const puntos = (anios || [])
    .filter((a) => esNum(a.beneficioSin) && esNum(a.acciones) && a.acciones > 0)
    .map((a) => ({ disp: sumarDias(a.fin, 75), val: a.beneficioSin / a.acciones }));
  if (!puntos.length || !precios?.length) return null;
  const desde5 = masAnios(hoy, -5);
  const pers = [];
  let i = -1;
  for (const [f, p] of precios) {
    while (i + 1 < puntos.length && puntos[i + 1].disp <= f) i++;
    if (i < 0 || f < desde5 || !esNum(p) || !(puntos[i].val > 0)) continue;
    pers.push(p / puntos[i].val);
  }
  if (pers.length < 250) return null; // menos de un año de cotizaciones: no es una mediana fiable
  return { mediana: mediana(pers), desde: precios.find(([f]) => f >= puntos[0].disp)?.[0] || null };
}
function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Dividendo por acción de cada ejercicio cerrado: pagos agrupados por el
// ejercicio en el que caen (fin de ejercicio = ultimoEjercicio y anteriores).
export function dpaPorEjercicio(pagos, ultimoEjercicio, n = 5) {
  if (!ultimoEjercicio || !pagos?.length) return [];
  const fines = Array.from({ length: n }, (_, k) => masAnios(ultimoEjercicio, k - n + 1));
  return fines.map((fin, k) => {
    const inicio = k === 0 ? masAnios(fin, -1) : fines[k - 1];
    return { fin, dpa: pagos.filter((p) => p.fecha > inicio && p.fecha <= fin).reduce((s, p) => s + p.dpa, 0) };
  });
}

// Crecimiento anual compuesto entre el primer y el último valor positivo
function cagrSerie(valores) {
  const v = valores.filter(esNum);
  if (v.length < 2 || !(v[0] > 0) || !(v[v.length - 1] > 0)) return null;
  return Math.pow(v[v.length - 1] / v[0], 1 / (v.length - 1)) - 1;
}

/**
 * d: respuesta de /api/valoracion-datos. medianaPER5: mediana del PER de 5 años (o null).
 * Devuelve { valorada: true, valoracion } con el formato de modelo.js, o
 * { valorada: false, motivo }.
 */
export function valoracionAutomatica(d, { medianaPER5 = null, medianaFuente = null, hoy = new Date().toISOString().slice(0, 10) } = {}) {
  const reglas = [];
  const avisos = [...(d.avisos || [])];
  const no = (motivo) => ({ valorada: false, motivo, avisos });
  const regla = (texto, fuente) => reglas.push({ texto, fuente });

  if (d.error) return no(`Sin datos: ${d.error}`);
  const anios = (d.anios || []).filter((a) => esNum(a.ventas)).slice(-4);
  const ult3 = anios.slice(-3);
  let cons0 = d.consenso?.anioActual;
  let cons1 = d.consenso?.siguiente;
  if (!cons0?.fin || !esNum(cons0.bpa) || !esNum(cons1?.bpa)) return no('Yahoo no da consenso de BPA del año en curso y del siguiente.');
  if (!esNum(d.acciones) || d.acciones <= 0) return no('Sin número de acciones.');
  if (!d.ttm || !esNum(d.ttm.beneficioSin)) return no('Sin cuentas de los últimos 12 meses.');
  if (ult3.length < 3) return no('Yahoo no da 3 ejercicios cerrados.');
  if (!d.balance || !esNum(d.balance.deudaNeta)) return no('Sin deuda neta del último balance.');

  const banco = esBancoOAseguradora(d);
  const utility = !banco && esUtilityRegulada(d);
  const acciones0 = d.acciones / M;
  const precio = d.precio;

  // --- Medias de los 3 últimos ejercicios (regla 3) ---
  // EBITA (regla 16): EBIT sin extraordinarios + amortización de intangibles de compras
  const ebita = (ebitSin, amort) => (esNum(ebitSin) ? ebitSin + (esNum(amort) && amort > 0 ? amort : 0) : null);
  const margenEbit = media(ult3.map((a) => (esNum(a.ebitSin) ? ebita(a.ebitSin, a.amortIntangibles) / a.ventas : null)));
  const conversion = media(ult3.map((a) => (esNum(a.fcf) && a.beneficioSin > 0 ? a.fcf / a.beneficioSin : null)));
  const tasaIntereses = media(ult3.map((a) => (esNum(a.intereses) ? a.intereses / a.ventas : 0)));
  const tasaSbc = media(ult3.map((a) => (esNum(a.sbc) ? a.sbc / a.ventas : 0)));
  const impuestos = Math.min(Math.max(media(ult3.map((a) => a.impuestos)) ?? 0.21, 0), 0.5);
  const acc = ult3.map((a) => a.acciones);
  const varAcciones = esNum(acc[0]) && esNum(acc[2]) && acc[0] > 0 ? Math.pow(acc[2] / acc[0], 1 / 2) - 1 : 0;
  regla(
    `Medias de 3 ejercicios: margen EBITA ${r1((margenEbit ?? 0) * 100)} %, conversión en FCF ${conversion != null ? r1(conversion * 100) + ' %' : '—'}, ` +
      `impuestos ${r1(impuestos * 100)} %, acciones ${varAcciones >= 0 ? '+' : ''}${r1(varAcciones * 100)} % al año.`,
    `Yahoo Finance, ejercicios ${ult3.map((a) => a.fin.slice(0, 4)).join(', ')}`
  );
  if (!esNum(margenEbit) && !banco) return no('Sin EBIT de los últimos ejercicios.');

  // --- Fiabilidad (regla 6) ---
  const sorp = (d.sorpresas || []).map((s) => s.sorpresa).filter(esNum);
  const nota = sorp.length ? puntosSorpresa(mediana(sorp)) : null;
  // Regla 15: BPA ajustado (sin la amortización de intangibles de compras, tras impuestos)
  const ajustado = (beneficio, amort, t) => beneficio + (esNum(amort) && amort > 0 ? amort * (1 - (esNum(t) ? Math.min(Math.max(t, 0), 0.5) : impuestos)) : 0);
  let bpaHist = anios.map((a) => (esNum(a.beneficioSin) && esNum(a.acciones) && a.acciones > 0 ? ajustado(a.beneficioSin, a.amortIntangibles, a.impuestos) / a.acciones : null));
  const crecHist = cagrSerie(bpaHist);
  const amortHoy = esNum(d.ttm.amortIntangibles) ? d.ttm.amortIntangibles : anios[anios.length - 1]?.amortIntangibles;
  let bpaHoy = ajustado(d.ttm.beneficioSin, amortHoy, d.ttm.impuestos) / d.acciones;
  if (esNum(amortHoy) && amortHoy > 0) {
    regla(
      `BPA ajustado como el del consenso: beneficio sin extraordinarios + amortización de intangibles de compras (${r1(amortHoy / M)} M) × (1 − impuestos). BPA de 12 meses ${r2(bpaHoy)}.`,
      'Yahoo Finance'
    );
  }
  // Coherencia del consenso con el BPA de hoy: en algunos ADR Yahoo da el BPA del
  // consenso ya en la moneda de cotización y la ruta lo convierte otra vez.
  if (bpaHoy > 0 && cons0.bpa > 0) {
    const r = cons0.bpa / bpaHoy;
    const dentro = (x) => x >= 0.25 && x <= 4;
    if (!dentro(r)) {
      if (esNum(d.fx) && d.fx > 0 && d.fx !== 1 && dentro(r / d.fx)) {
        cons0 = { ...cons0, bpa: cons0.bpa / d.fx };
        cons1 = { ...cons1, bpa: cons1.bpa / d.fx };
        avisos.push('El BPA del consenso venía ya en la moneda de cotización: se deshace la conversión de moneda.');
      } else {
        return no(`El BPA del consenso (${r1(cons0.bpa)}) no cuadra con el de los últimos 12 meses (${r1(bpaHoy)}): revisar acciones o moneda.`);
      }
    }
  }
  // Contraste con el BPA real que da el consenso para el último ejercicio cerrado (regla 15)
  const bpaRealCons = esNum(cons0.bpaAnterior) && esNum(d.fx) && d.fx !== 1 && cons0.bpa !== d.consenso.anioActual.bpa ? cons0.bpaAnterior / d.fx : cons0.bpaAnterior;
  const bpaUltimo = bpaHist[bpaHist.length - 1];
  if (esNum(bpaRealCons) && bpaRealCons > 0 && bpaUltimo > 0) {
    const dif = bpaUltimo / bpaRealCons - 1;
    if (Math.abs(dif) > 0.5 || bpaUltimo / bpaRealCons > 1.5) {
      avisos.push(`El BPA real del consenso del último ejercicio (${r2(bpaRealCons)}) se aleja más del 50 % del calculado (${r2(bpaUltimo)}): no es creíble y se usa el calculado.`);
      regla(`BPA real del consenso descartado (diferencia ${r1(dif * 100)} %, más del 50 %): se usa el BPA calculado.`, 'Yahoo Finance, consenso y cuentas anuales');
    } else if (Math.abs(dif) > 0.05) {
      const k = bpaRealCons / bpaUltimo;
      bpaHoy *= k;
      bpaHist = bpaHist.map((b) => (esNum(b) ? b * k : b));
      avisos.push(`El BPA del último ejercicio calculado aquí (${r2(bpaUltimo)}) difiere un ${r1(dif * 100)} % del real del consenso (${r2(bpaRealCons)}): manda el del consenso.`);
      regla(`BPA en otra base que el consenso (diferencia ${r1(dif * 100)} % > 5 %): el BPA de hoy y el histórico se pasan a la base del consenso (× ${r3(k)}); BPA de 12 meses ${r2(bpaHoy)}. El crecimiento del consenso se aplica sobre su BPA real.`, 'Yahoo Finance, consenso y cuentas anuales');
    } else {
      regla(`BPA del último ejercicio en la misma base que el consenso (${r2(bpaUltimo)} frente a ${r2(bpaRealCons)}, diferencia ${r1(dif * 100)} %).`, 'Yahoo Finance, consenso y cuentas anuales');
    }
  }
  // Regla 17: el crecimiento se mide desde el último ejercicio cerrado (en la base del consenso)
  const bpaFY = bpaHist[bpaHist.length - 1];
  const crecConsenso = bpaFY > 0 && cons1.bpa > 0 ? Math.pow(cons1.bpa / bpaFY, 1 / 2) - 1 : null;
  const fiab = nota != null
    ? factorFiabilidad(nota, { crecConsenso: crecConsenso != null ? crecConsenso * 100 : undefined, crecHistorico: crecHist != null ? crecHist * 100 : undefined })
    : (() => {
        const exigente = crecConsenso != null && crecHist != null && (crecConsenso - crecHist) * 100 > 5;
        return { nivel: 'sin datos', factor: exigente ? 0.95 : 1, exigente };
      })();
  regla(
    nota != null
      ? `Fiabilidad ${Math.round(nota)} (${fiab.nivel}, datos limitados: solo ${sorp.length} sorpresas del BPA, que pesan el 100 %). Consenso × ${fiab.factor.toFixed(2)}${fiab.exigente ? ' (incluye −5 % por pedir crecer más de 5 puntos sobre el histórico)' : ''}.`
      : `Sin sorpresas del BPA en Yahoo: fiabilidad «sin datos», sin recorte por ese motivo. Consenso × ${fiab.factor.toFixed(2)}${fiab.exigente ? ' (−5 % por pedir crecer más de 5 puntos sobre el histórico)' : ''}.`,
    'Yahoo Finance, historial de resultados'
  );

  // --- Crecimiento de los años 3 a 5 (regla 2) ---
  // Sin +5 años ni histórico (p. ej. pérdidas al inicio): crecimiento del consenso del año 2.
  const crecSiguiente = cons0.bpa > 0 && cons1.bpa > 0 ? cons1.bpa / cons0.bpa - 1 : null;
  // Un histórico negativo no se proyecta si los analistas esperan crecer el año 2: cuenta 0 %.
  const histSuelo = crecHist != null && crecHist < 0 && crecSiguiente > 0;
  const crecHistObj = histSuelo ? 0 : crecHist;
  const objetivos = [d.consenso?.crec5, crecHistObj].filter(esNum);
  const sinObjetivos = !objetivos.length;
  if (sinObjetivos && esNum(crecSiguiente)) objetivos.push(crecSiguiente);
  if (!objetivos.length) return no('Sin crecimiento a 5 años de Yahoo, ni histórico del BPA, ni consenso positivo de los dos años para proyectar los años 3 a 5.');
  const gObjetivo = Math.max(Math.min(...objetivos, 0.2), -0.2);
  const g2 = cons0.bpa > 0 ? cons1.bpa / cons0.bpa - 1 : gObjetivo;
  regla(
    `Años 3-5: el crecimiento del BPA va de ${r1(g2 * 100)} % (año 2 del consenso) a ${r1(gObjetivo * 100)} % ` +
      `(menor entre ${esNum(d.consenso?.crec5) ? `+5 años ${r1(d.consenso.crec5 * 100)} %, ` : ''}${crecHist != null ? `histórico ${r1(crecHist * 100)} %${histSuelo ? ', que cuenta 0 % porque el consenso del año 2 crece' : ''}, ` : ''}${sinObjetivos ? `consenso del año 2 ${r1(crecSiguiente * 100)} % (no hay +5 años ni histórico), ` : ''}y 20 %).`,
    'Yahoo Finance'
  );

  // --- Cierres de ejercicio ---
  const cierres = [0, 1, 2, 3, 4].map((k) => masAnios(cons0.fin, k));

  // --- Dividendos ---
  const dpaHist = dpaPorEjercicio(d.dividendo?.pagos, d.ultimoEjercicio).map((x) => x.dpa);
  const topeDiv = dpaHist.filter((x) => x > 0).length >= 2 ? Math.max(0, cagrSerie(dpaHist.filter((x) => x > 0)) ?? 0) : 0;
  // Yahoo da como «anual» un solo pago en muchas empresas europeas que pagan dos veces
  // al año: se toma el mayor entre ese dato y el pagado el último ejercicio (sin
  // recorte anunciado, no se supone ninguno).
  const ultimoDpa = dpaHist.length ? dpaHist[dpaHist.length - 1] : 0;
  const anunciado = Math.max(esNum(d.dividendo?.anual) ? d.dividendo.anual : 0, ultimoDpa);
  regla(
    anunciado > 0
      ? `Dividendo: ${Math.round(anunciado * 1000) / 1000} el año en curso (el mayor entre el anual de Yahoo y el pagado el último ejercicio); después crece lo menor entre ${r1(topeDiv * 100)} % (histórico) y el BPA, con topes del 60 % del BPA y del FCF.`
      : 'Sin dividendo anunciado: 0.',
    'Yahoo Finance, dividendos pagados'
  );

  // --- Proyección de un escenario ---
  const deudaNeta0 = d.balance.deudaNeta / M;
  function proyectar(factorG) {
    const bpa = [cons0.bpa * fiab.factor, cons1.bpa * fiab.factor];
    const ventas = [esNum(cons0.ventas) ? (cons0.ventas / M) * fiab.factor : null, esNum(cons1.ventas) ? (cons1.ventas / M) * fiab.factor : null];
    for (let k = 1; k <= 3; k++) {
      const g = (g2 + (gObjetivo - g2) * (k / 3)) * factorG;
      bpa.push(bpa[bpa.length - 1] * (1 + g));
      const v = ventas[ventas.length - 1];
      ventas.push(esNum(v) ? v * (1 + g) : null);
    }
    const accs = [];
    let a = acciones0;
    for (let i = 0; i < 5; i++) { a *= 1 + varAcciones; accs.push(a); }
    const beneficio = bpa.map((b, i) => b * accs[i]);
    const fcf = beneficio.map((b) => (esNum(conversion) ? b * conversion : null));
    const fcfAccion = fcf.map((f, i) => (esNum(f) ? f / accs[i] : Infinity));
    const crecMedio = media(bpa.map((b, i) => (i === 0 ? null : b / bpa[i - 1] - 1)));
    const dpa = dividendos({ anunciado, tope: topeDiv, crecBPA: crecMedio ?? 0, bpa, fcfAccion });
    let dn = deudaNeta0;
    const recompraAnual = varAcciones < 0 && precio > 0 ? -varAcciones * precio : 0; // por acción
    const anios5 = bpa.map((b, i) => {
      const fcfHist = [fcf[i], i > 0 ? fcf[i - 1] : ult3[2].fcf / M, i > 1 ? fcf[i - 2] : i > 0 ? ult3[2].fcf / M : ult3[1].fcf / M];
      const fcfStar = esNum(ventas[i]) ? fcfAjustado({ fcf: fcfHist, interesesTrasImpuestos: ventas[i] * tasaIntereses * (1 - impuestos), sbc: ventas[i] * tasaSbc }) : null;
      const recompras = recompraAnual * (i > 0 ? accs[i - 1] : acciones0);
      if (esNum(fcf[i])) dn = dn - fcf[i] + dpa[i] * accs[i] + recompras;
      return {
        bpa: b,
        ebit: esNum(ventas[i]) && esNum(margenEbit) ? ventas[i] * margenEbit : null,
        fcf: fcfStar,
        deudaNeta: dn,
        acciones: accs[i],
        ventas: ventas[i],
      };
    });
    return { anios: anios5, dpa };
  }

  // --- Punto de hoy (TTM sin extraordinarios) ---
  const ttm = d.ttm;
  const fcfHoy = fcfAjustado({
    fcf: [ttm.fcf, ult3[2].fcf, ult3[1].fcf].map((x) => (esNum(x) ? x / M : null)),
    interesesTrasImpuestos: ((ttm.intereses ?? 0) / M) * (1 - impuestos),
    sbc: (ttm.sbc ?? 0) / M,
  });
  // Clase (regla 8)
  const serieEbit = d.ebit10?.length ? d.ebit10 : anios.map((a) => ({ fin: a.fin, ebit: a.ebitSin }));
  const caida = caidaPicoSuelo(serieEbit);
  const serieVentas = d.ventas10?.length ? d.ventas10 : anios.map((a) => ({ fin: a.fin, ventas: a.ventas }));
  const caidaVentas = caidaPicoSuelo(serieVentas, 'ventas');
  const ciclica = caida > 0.4 && caidaVentas > 0.15;
  const bpaMedio5 = media(bpaHist.slice(-5));
  regla(
    ciclica
      ? `Cíclica: el EBIT llegó a caer un ${Math.round(caida * 100)} % y las ventas un ${Math.round(caidaVentas * 100)} % desde su pico. El PER de hoy se aplica al BPA medio de ${bpaHist.filter(esNum).length} años.`
      : `No cíclica: la mayor caída del EBIT fue del ${Math.round(caida * 100)} % (límite 40 %) y la de las ventas del ${Math.round(caidaVentas * 100)} % (límite 15 %; hacen falta las dos).`,
    `${d.ebit10?.length ? `SEC EDGAR, EBIT de ${serieEbit.length} años` : `Yahoo Finance, EBIT de ${serieEbit.length} años`}; ${d.ventas10?.length ? `SEC EDGAR, ventas de ${serieVentas.length} años` : `Yahoo Finance, ventas de ${serieVentas.length} años`}`
  );
  const hoyPunto = {
    bpa: ciclica && esNum(bpaMedio5) ? bpaMedio5 : bpaHoy,
    ebit: esNum(ttm.ebitSin) ? ebita(ttm.ebitSin, amortHoy) / M : null,
    fcf: fcfHoy,
    deudaNeta: deudaNeta0,
    acciones: acciones0,
  };
  if (!(hoyPunto.bpa > 0) && !(hoyPunto.ebit > 0)) return no('Beneficio y EBIT de los últimos 12 meses negativos: los múltiplos no sirven.');

  // --- Múltiplo justo (regla 7) ---
  const base = proyectar(1);
  const bpaFinal = base.anios[4].bpa;
  const aniosG = Math.round((Date.parse(cierres[4]) - Date.parse(anios[anios.length - 1].fin)) / (365.25 * 864e5));
  const g = bpaFY > 0 && bpaFinal > 0 && aniosG > 0 ? crecimientoBPA(bpaFY, bpaFinal, aniosG) : gObjetivo * 100;
  regla(
    `Crecimiento del múltiplo justo: del BPA del ejercicio ${anios[anios.length - 1].fin.slice(0, 4)} (${esNum(bpaFY) ? r2(bpaFY) : '—'}) al del año ${cierres[4].slice(0, 4)} (${r2(bpaFinal)}), ${aniosG} años.`,
    'Consenso de Yahoo Finance y cuentas anuales'
  );
  const ua = anios[anios.length - 1];
  const conIntangibles = esNum(ua.intangibles);
  const quitar = conIntangibles ? ua.intangibles : esNum(ua.fondoComercio) ? ua.fondoComercio : 0;
  const capitalSinFC = esNum(ua.capitalInvertido) ? ua.capitalInvertido - quitar : null;
  const ebitaUa = esNum(ua.ebitSin) ? ua.ebitSin + (conIntangibles && esNum(ua.amortIntangibles) ? ua.amortIntangibles : 0) : null;
  const roic = ebitaUa == null || capitalSinFC == null ? null : capitalSinFC > 0 ? (ebitaUa * (1 - impuestos)) / capitalSinFC * 100 : ebitaUa > 0 ? 100 : null;
  const ebitda = ttm.ebitda ?? ua.ebitda;
  const deudaEbitda = esNum(ebitda) && ebitda > 0 ? d.balance.deudaNeta / ebitda : null;
  const primero = anios[0];
  const puntos = [];
  const sinDatos = ['BPA pasado frente a lo esperado', 'líder del sector con consenso muy fiable'];
  const punto = (cond, valor, texto) => { if (cond) puntos.push({ valor, texto }); };
  if (crecHist == null) sinDatos.push('crecimiento histórico del BPA');
  punto(crecHist > 0.1, 1, 'el BPA creció más del 10 % al año');
  const mPrimero = esNum(primero.ebitSin) ? primero.ebitSin / primero.ventas : null;
  const mUltimo = esNum(ua.ebitSin) ? ua.ebitSin / ua.ventas : null;
  if (mPrimero == null || mUltimo == null) sinDatos.push('evolución del margen operativo');
  punto(mUltimo > mPrimero, 1, 'el margen operativo sube');
  const de = (a) => (esNum(a.deuda) && esNum(a.caja) && a.ebitda > 0 ? (a.deuda - a.caja) / a.ebitda : null);
  if (de(primero) == null || de(ua) == null) sinDatos.push('evolución de deuda/EBITDA');
  punto(de(ua) != null && de(primero) != null && de(ua) < de(primero), 1, 'la deuda/EBITDA baja');
  punto(d.balance.deudaNeta < 0, 1, 'tiene caja neta');
  if (roic == null) sinDatos.push('ROIC');
  punto(roic > 40, 1, 'ROIC mayor del 40 %');
  punto(ciclica, -1, 'cíclica');
  punto(esNum(conversion) && conversion < 0.7, -1, 'convierte menos del 70 % del beneficio en caja');
  const topeDeuda = utility ? 6 : 3;
  punto(deudaEbitda > topeDeuda, -2, `deuda neta mayor de ${topeDeuda} veces el EBITDA`);
  const totalPuntos = puntos.reduce((s, p) => s + p.valor, 0);
  const mj = multiploJusto({ g, roic: roic ?? 10, puntos: totalPuntos, medianaPER: medianaPER5, impuestos });
  if (!(mj.base.per > 0) || !(mj.pesimista.per > 0)) return no(`El múltiplo justo sale negativo o cero (PER base ${mj.base.per}x, pesimista ${mj.pesimista.per}x): el crecimiento esperado no permite valorar por múltiplos.`);
  regla(
    `Múltiplo justo: g ${r1(mj.pasos.g)} %, ROIC ${roic != null ? r1(roic) + ' %' : '— (se toma 10 %)'}${quitar > 0 ? (conIntangibles ? ' (sin fondo de comercio ni intangibles de las compras)' : ' (sin el fondo de comercio de las compras)') : ''} → tabla ${r1(mj.pasos.tabla)}x; ` +
      `puntos ${totalPuntos >= 0 ? '+' : ''}${totalPuntos}${puntos.length ? ` (${puntos.map((p) => `${p.valor > 0 ? '+' : ''}${p.valor} ${p.texto}`).join('; ')})` : ''}; ` +
      `mediana PER 5 años ${esNum(medianaPER5) ? r1(medianaPER5) + 'x' + (medianaFuente ? ` (${medianaFuente})` : '') : '— (sin dato)'} → PER base ${mj.base.per}x, optimista ${mj.optimista.per}x, pesimista ${mj.pesimista.per}x. ` +
      `Sin datos (cuentan 0): ${sinDatos.join(', ')}.`,
    'Cálculo propio con datos de Yahoo Finance y SEC EDGAR'
  );

  // --- Pesos (regla 9 para bancos) ---
  let pesos;
  let usar = {};
  if (banco) {
    pesos = { per: 1, ev_ebit: 0, ev_fcf: 0 };
    usar = { ev_ebit: false, ev_fcf: false };
    regla('Banco o aseguradora: solo PER. EV/EBIT y EV/FCF no tienen sentido con su balance.', `Yahoo Finance, industria «${d.industria}»`);
  } else if (utility) {
    pesos = { per: 0.6, ev_ebit: 0.4, ev_fcf: 0 };
    usar = { ev_fcf: false };
    regla(
      `Utility regulada: pesos 60/40/0. EV/FCF no se calcula ni entra en la mediana de la regla del 40 % (su FCF lo hunde la inversión en red) y la deuda solo resta puntos por encima de 6 veces el EBITDA${esNum(deudaEbitda) ? ` (tiene ${r1(deudaEbitda)} veces)` : ''}.`,
      `Yahoo Finance, sector «${d.sector}», industria «${d.industria}»`
    );
  } else {
    const p = pesosMultiplos({ conversionFCF: conversion ?? 1, deudaEbitda: deudaEbitda ?? 0 });
    pesos = { per: p.per, ev_ebit: p.ev_ebit, ev_fcf: p.ev_fcf };
    regla(`Pesos ${Math.round(p.per * 100)}/${Math.round(p.ev_ebit * 100)}/${Math.round(p.ev_fcf * 100)} (perfil ${p.perfil}).`, 'Regla general');
  }

  const opt = proyectar(1.25);
  const pes = proyectar(0.6);
  regla('Optimista y pesimista: sus múltiplos y el crecimiento de los años 3-5 × 1,25 y × 0,6.', 'Regla general');
  const quitarVentas = (anios5) => anios5.map(({ ventas, ...resto }) => resto);
  // Utilities: sin múltiplo EV/FCF, así no cuenta ni en la mediana de la regla del 40 %.
  const esc = (p, mult) => ({ hoy: hoyPunto, anios: quitarVentas(p.anios), mult: utility ? { ...mult, ev_fcf: null } : mult, dpa: p.dpa });
  // Si ningún múltiplo sobrevive a la regla del 40 % o el valor sale negativo, no se valora.
  for (const [nombre, p, mult] of [['base', base, mj.base], ['optimista', opt, mj.optimista], ['pesimista', pes, mj.pesimista]]) {
    const v = valorar({ hoy: hoyPunto, anios: quitarVentas(p.anios), mult, pesos, usar });
    if (!v.usados.length) return no(`Escenario ${nombre}: ningún múltiplo da un valor positivo hoy y en los 5 años.`);
    if (!(v.viHoy > 0)) return no(`Escenario ${nombre}: el valor intrínseco sale negativo o cero.`);
    if (v.respaldo) regla(`Valoración de baja confianza (escenario ${nombre}): ${v.respaldo.motivo}`, 'Regla del 40 %, respaldo');
  }

  return {
    valorada: true,
    valoracion: {
      symbol: d.symbol,
      nombre: d.nombre,
      moneda: d.moneda,
      fecha: hoy,
      automatica: true,
      revisada: false,
      version: REGLAS_VERSION,
      cierres,
      pesos,
      usar,
      fiabilidad: { nota, nivel: fiab.nivel, factor: fiab.factor, limitados: true },
      medianaPER5: esNum(medianaPER5) ? medianaPER5 : null,
      clase: banco ? 'banco' : utility ? 'utility' : ciclica ? 'cíclica' : 'normal',
      multiploJusto: { pasos: mj.pasos, puntos, sinDatos },
      historia: {
        base: `Valoración automática: consenso de analistas para ${cierres[0].slice(0, 4)} y ${cierres[1].slice(0, 4)}, y después el BPA converge hacia un crecimiento del ${r1(gObjetivo * 100)} %. Sin revisar.`,
        optimista: 'Como la base, con más crecimiento en los años 3-5 (× 1,25) y el múltiplo optimista.',
        pesimista: 'Como la base, con menos crecimiento en los años 3-5 (× 0,6) y el múltiplo pesimista.',
      },
      ventasProyectadas: base.anios.map((a) => a.ventas),
      escenarios: { base: esc(base, mj.base), optimista: esc(opt, mj.optimista), pesimista: esc(pes, mj.pesimista) },
      reglas,
      avisos,
      // Entradas (en millones salvo lo que va por acción) para la pestaña Estados financieros
      entradas: {
        anios: anios.map((a) => ({
          fin: a.fin,
          ventas: a.ventas / M,
          ebitSin: esNum(a.ebitSin) ? a.ebitSin / M : null,
          beneficioSin: esNum(a.beneficioSin) ? a.beneficioSin / M : null,
          bpa: esNum(a.beneficioSin) && a.acciones > 0 ? a.beneficioSin / a.acciones : null,
          fcf: esNum(a.fcf) ? a.fcf / M : null,
          deudaNeta: esNum(a.deuda) && esNum(a.caja) ? (a.deuda - a.caja) / M : null,
          acciones: esNum(a.acciones) ? a.acciones / M : null,
        })),
        dpa: dpaPorEjercicio(d.dividendo?.pagos, d.ultimoEjercicio),
        ttm: { fin: ttm.fin, ventas: esNum(ttm.ventas) ? ttm.ventas / M : null, ebitSin: hoyPunto.ebit, bpa: bpaHoy, fcfAjustado: fcfHoy },
        balance: { fecha: d.balance.fecha, deudaNeta: deudaNeta0 },
        acciones: { valor: acciones0, fuente: d.accionesFuente || null },
        consenso: { anioActual: cons0, siguiente: cons1 },
        sorpresas: d.sorpresas || [],
      },
      fuentes: d.fuentes || [],
      proximosResultados: d.proximosResultados || null,
      ultimoTrimestre: d.ultimoTrimestre || null,
    },
  };
}
