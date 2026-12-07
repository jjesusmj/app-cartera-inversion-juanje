import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fcfAjustado, valoresPorMultiplo, multiplosUsados, valorar,
  margen, precioMaximo, veredicto, ponderado,
  xirr, fraccionDividendoPendiente, flujosCAGR, cagr,
  multiploJusto, factorROIC, redondeoMedio, crecimientoBPA, pesosMultiplos,
  notaFiabilidad, factorFiabilidad, puntosSorpresa, puntosDesvio,
  dividendos,
} from '../src/lib/valoraciones/index.js';

// Cifras de entrada de referencia (datos públicos, 7 dic 2026). Solo números.
const desvio = (a, b) => Math.abs(a / b - 1);
const cerca = (a, b, e = 1e-9) => Math.abs(a - b) < e;

// ---------- Valor intrínseco hoy ----------

test('META base: VI hoy ≈ 708,38 (V_PER 770,32; V_EBIT 665,03), EV/FCF no se usa', () => {
  const hoy = { bpa: 32.7794, ebit: 89270, deudaNeta: 29646, acciones: 2573.0 };
  const r = valorar({
    hoy,
    mult: { per: 23.5, ev_ebit: 19.5, ev_fcf: 23.5 },
    pesos: { per: 0.35, ev_ebit: 0.5, ev_fcf: 0.15 },
    usar: { ev_fcf: false },
  });
  assert.ok(desvio(r.valoresHoy.per, 770.32) < 0.02, `V_PER ${r.valoresHoy.per}`);
  assert.ok(desvio(r.valoresHoy.ev_ebit, 665.03) < 0.02, `V_EBIT ${r.valoresHoy.ev_ebit}`);
  assert.ok(desvio(r.viHoy, 708.38) < 0.02, `VI ${r.viHoy}`);
  assert.deepEqual(r.usados, ['per', 'ev_ebit']);
});

test('MMM base: VI hoy ≈ 140,75; el EV/FCF de hoy se aleja >40 % y no cuenta', () => {
  const r = valorar({
    hoy: { bpa: 8.7994, ebit: 6167, fcf: 1894, deudaNeta: 9852, acciones: 522.6 },
    mult: { per: 17.0, ev_ebit: 13.0, ev_fcf: 17.0 },
    pesos: { per: 0.35, ev_ebit: 0.5, ev_fcf: 0.15 },
  });
  assert.ok(desvio(r.valoresHoy.per, 149.59) < 0.02);
  assert.ok(desvio(r.valoresHoy.ev_ebit, 134.56) < 0.02);
  assert.ok(desvio(r.valoresHoy.ev_fcf, 42.76) < 0.02);
  assert.deepEqual(r.usados, ['per', 'ev_ebit']);
  assert.ok(desvio(r.viHoy, 140.75) < 0.02, `VI ${r.viHoy}`);
  // con P = 192,04: margen −36 %, sobrevalorada, precio máximo (25 %) 105,56
  assert.ok(Math.abs(margen(192.04, r.viHoy) + 0.36) < 0.01);
  assert.equal(veredicto(192.04, r.viHoy), 'SOB');
  assert.ok(desvio(precioMaximo(r.viHoy), 105.56) < 0.02);
});

test('la regla del 40 % se aplica a hoy y a la suma de 5 años', () => {
  const mult = { per: 10, ev_ebit: 10, ev_fcf: 10 };
  const pesos = { per: 1, ev_ebit: 1, ev_fcf: 1 };
  const p = (bpa, ebit, fcf) => ({ bpa, ebit, fcf, deudaNeta: 0, acciones: 1 });
  // hoy el FCF está hundido (se excluye) aunque en los años se recupere
  const r = valorar({ hoy: p(10, 10, 2), anios: [p(10, 10, 10), p(10, 10, 10)], mult, pesos });
  assert.deepEqual(r.usados, ['per', 'ev_ebit']);
});

test('FCF* = media de 3 FCF + intereses tras impuestos − SBC', () => {
  assert.ok(cerca(fcfAjustado({ fcf: [90, 100, 110], interesesTrasImpuestos: 5, sbc: 15 }), 90));
});

test('V_FCF usa deuda neta y acciones; falta un dato → null', () => {
  const v = valoresPorMultiplo({ bpa: 2, ebit: 100, fcf: 80, deudaNeta: 200, acciones: 50 }, { per: 15, ev_ebit: 12, ev_fcf: 15 });
  assert.ok(cerca(v.per, 30));
  assert.ok(cerca(v.ev_ebit, (1200 - 200) / 50));
  assert.ok(cerca(v.ev_fcf, (1200 - 200) / 50));
  assert.equal(valoresPorMultiplo({ bpa: 2 }, { per: 15, ev_ebit: 12 }).ev_ebit, null);
});

test('un múltiplo que se aleja >40 % de la mediana (suma de 5 años) no cuenta', () => {
  const objetivos = { per: [100, 100, 100, 100, 100], ev_ebit: [110, 110, 110, 110, 110], ev_fcf: [40, 40, 40, 40, 40] };
  assert.deepEqual(multiplosUsados(objetivos), ['per', 'ev_ebit']);
  assert.deepEqual(multiplosUsados(objetivos, { per: false }), ['ev_ebit']);
  // dentro del 40 %: cuentan los tres
  assert.deepEqual(multiplosUsados({ per: [100], ev_ebit: [80], ev_fcf: [135] }), ['per', 'ev_ebit', 'ev_fcf']);
});

test('valor al cierre de cada año con cifras y deuda neta proyectadas', () => {
  const mult = { per: 20, ev_ebit: 16, ev_fcf: 20 };
  const pesos = { per: 0.25, ev_ebit: 0.35, ev_fcf: 0.4 };
  const punto = (k) => ({ bpa: 5 * k, ebit: 600 * k, fcf: 500 * k, deudaNeta: 100, acciones: 100 });
  const r = valorar({ hoy: punto(1), anios: [punto(1.1), punto(1.21)], mult, pesos });
  const vi = (k) => 0.25 * 100 * k + 0.35 * (9600 * k - 100) / 100 + 0.4 * (10000 * k - 100) / 100;
  assert.ok(cerca(r.viHoy, vi(1)));
  assert.ok(cerca(r.po[0], vi(1.1)));
  assert.ok(cerca(r.po[1], vi(1.21)));
});

// ---------- Margen, precio máximo y veredicto ----------

test('margen, precio máximo y veredicto con varios precios', () => {
  const vi = 100;
  assert.ok(cerca(margen(75, vi), 0.25));
  assert.ok(cerca(precioMaximo(vi), 75));
  assert.ok(cerca(precioMaximo(vi, 0.3), 70));
  assert.equal(veredicto(50, vi), 'INF');
  assert.equal(veredicto(90, vi), 'INF'); // margen 10 % justo
  assert.equal(veredicto(95, vi), 'JUS');
  assert.equal(veredicto(105, vi), 'JUS');
  assert.equal(veredicto(110, vi), 'SOB'); // margen −10 % justo
  assert.equal(veredicto(150, vi), 'SOB');
  // META: 560,84 frente a 708,38 → margen ≈ 20,8 %, infravalorada
  assert.ok(desvio(margen(560.84, 708.38), 0.2083) < 0.01);
  assert.equal(veredicto(560.84, 708.38), 'INF');
});

test('escenario ponderado 50/25/25', () => {
  assert.ok(cerca(ponderado(100, 140, 60), 100));
  assert.deepEqual(ponderado([100, 200], [120, 240], [80, 160]), [100, 200]);
});

// ---------- CAGR ----------

const FECHAS_META = ['2026-11-20', '2026-12-31', '2027-12-31', '2028-12-31', '2029-12-31', '2030-12-31', '2031-12-31'];
const IMPORTES_META = [-560.84, 0.525, 2.226, 2.3596, 2.5011, 2.6512, 1458.6869];

test('META CAGR con dividendos ≈ 20,82 % (±0,3 puntos)', () => {
  const r = xirr(FECHAS_META.map((fecha, i) => ({ fecha, importe: IMPORTES_META[i] })));
  assert.ok(Math.abs(r * 100 - 20.82) <= 0.3, `CAGR ${(r * 100).toFixed(3)} %`);
});

test('MMM CAGR ≈ 3,589 % (±0,3 puntos)', () => {
  const fechas = ['2026-12-04', '2026-12-31', '2027-12-31', '2028-12-31', '2029-12-31', '2030-12-31', '2031-12-31'];
  const importes = [-192.04, 0, 3.1803, 3.2432, 3.3074, 3.3728, 215.3753];
  const r = xirr(fechas.map((fecha, i) => ({ fecha, importe: importes[i] })));
  assert.ok(Math.abs(r * 100 - 3.589) <= 0.3, `CAGR ${(r * 100).toFixed(3)} %`);
});

test('FICO CAGR ≈ 14,996 % (±0,3 puntos)', () => {
  const fechas = ['2026-11-27', '2027-09-30', '2028-09-30', '2029-09-30', '2030-09-30', '2031-09-30'];
  const importes = [-708.57, 0, 0, 0, 0, 1394.1763];
  const r = xirr(fechas.map((fecha, i) => ({ fecha, importe: importes[i] })));
  assert.ok(Math.abs(r * 100 - 14.996) <= 0.3, `CAGR ${(r * 100).toFixed(3)} %`);
});

test('flujos de META: dividendo 2,10 al 6 %, primero prorrateado al 25 %', () => {
  assert.equal(fraccionDividendoPendiente('2026-11-20', '2026-12-31'), 0.25);
  // con calendario: solo cuentan las fechas ex posteriores a hoy
  assert.equal(fraccionDividendoPendiente('2026-11-20', '2026-12-31', ['2026-03-15', '2026-06-15', '2026-09-15', '2026-12-15']), 0.25);
  assert.equal(fraccionDividendoPendiente('2026-12-20', '2026-12-31', ['2026-03-15', '2026-06-15', '2026-09-15', '2026-12-15']), 0);
  const dpa = dividendos({ anunciado: 2.1, tope: 0.06, crecBPA: 0.129, bpa: Array(6).fill(40), fcfAccion: Array(6).fill(40) });
  const valorFinal = 1458.6869 - dpa[5];
  const f = flujosCAGR({ precio: 560.84, hoy: '2026-11-20', cierres: FECHAS_META.slice(1), dpa, valorFinal });
  f.forEach((x, i) => assert.ok(Math.abs(x.importe - IMPORTES_META[i]) < 1e-3, `flujo ${i}: ${x.importe}`));
  const r = cagr({ precio: 560.84, hoy: '2026-11-20', cierres: FECHAS_META.slice(1), dpa, valorFinal });
  assert.ok(Math.abs(r.conDividendos * 100 - 20.82) <= 0.3);
  assert.ok(r.sinDividendos < r.conDividendos);
});

test('XIRR sin cambio de signo → null', () => {
  assert.equal(xirr([{ fecha: '2026-01-01', importe: 10 }, { fecha: '2027-01-01', importe: 10 }]), null);
});

// ---------- Múltiplo justo ----------

test('META múltiplo justo: base 23,5; pesimista 20,0; EV/EBIT 19,5', () => {
  const r = multiploJusto({ g: 12.9, roic: 39, puntos: 3, medianaPER: 20.8, impuestos: 0.18 });
  assert.ok(cerca(r.pasos.tabla, 22.9));
  assert.equal(r.base.per, 23.5);
  assert.equal(r.pesimista.per, 20.0);
  assert.equal(r.base.ev_ebit, 19.5);
  assert.equal(r.base.ev_fcf, 23.5);
});

test('FICO múltiplo justo: base 24,0; optimista 38,0; pesimista 20,5; EV/EBIT 19,0', () => {
  const r = multiploJusto({ g: 10.9, roic: 150, puntos: 3, medianaPER: 41.2, impuestos: 0.2 });
  assert.equal(r.base.per, 24.0);
  assert.equal(r.optimista.per, 38.0);
  assert.equal(r.pesimista.per, 20.5);
  assert.equal(r.base.ev_ebit, 19.0);
});

test('f_ROIC, topes de g y puntos, techo 28 y redondeo', () => {
  assert.equal(factorROIC(5), 0);
  assert.equal(factorROIC(8), 0);
  assert.equal(factorROIC(9), 0.125);
  assert.equal(factorROIC(10), 0.25);
  assert.equal(factorROIC(20), 0.625);
  assert.equal(factorROIC(30), 1);
  assert.equal(redondeoMedio(23.35), 23.5);
  assert.equal(redondeoMedio(19.2), 19.0);
  const r = multiploJusto({ g: 35, roic: 50, puntos: 5, medianaPER: 60, impuestos: 0.2 });
  assert.equal(r.pasos.g, 20);
  assert.equal(r.pasos.puntos, 3);
  assert.equal(r.base.per, 28);
  assert.ok(cerca(crecimientoBPA(10, 20, 5), (Math.pow(2, 0.2) - 1) * 100));
});

test('pesos por perfil', () => {
  assert.equal(pesosMultiplos({ conversionFCF: 0.9, deudaEbitda: 1 }).perfil, 'normal');
  assert.equal(pesosMultiplos({ conversionFCF: 0.6, deudaEbitda: 1 }).ev_fcf, 0.15);
  assert.equal(pesosMultiplos({ conversionFCF: 0.9, deudaEbitda: 2.5 }).per, 0.15);
  assert.deepEqual(pesosMultiplos({ conversionFCF: 0.6, deudaEbitda: 2.5 }), { perfil: 'caja hundida y deuda', per: 0.15, ev_ebit: 0.7, ev_fcf: 0.15 });
});

// ---------- Fiabilidad ----------

test('nota de fiabilidad y factor de recorte', () => {
  const r = notaFiabilidad({
    trimestres: [{ ventasReal: 105, ventasEst: 100 }, { ventasReal: 100, ventasEst: 100 }, { ventasReal: 98, ventasEst: 100 }, { ventasReal: 110, ventasEst: 100 }],
    sorpresasBPA: [3, 5, -1, 2],
    ejercicios: [{ ventasReal: 100, ventasEst: 100 }, { ventasReal: 98, ventasEst: 100 }],
  });
  // acierto 75; sorpresa mediana 2,5 % → 50 + 50 × 2,5 / 7,5; desvío medio −1 % → 80
  assert.ok(cerca(r.nota, 0.5 * 75 + 0.25 * (50 + 50 / 3) + 0.25 * 80, 1e-6));
  assert.equal(puntosSorpresa(0), 50);
  assert.equal(puntosSorpresa(7.5), 100);
  assert.equal(puntosSorpresa(8.4), 100); // META
  assert.ok(Math.abs(puntosSorpresa(4.1) - 77.3) < 0.1); // FICO
  assert.equal(puntosSorpresa(-7.5), 0);
  assert.equal(puntosDesvio(3), 100);
  assert.equal(puntosDesvio(-2.5), 50);
  assert.equal(puntosDesvio(-6), 0);
  assert.deepEqual(factorFiabilidad(90), { nivel: 'alta', factor: 1, exigente: false });
  assert.ok(cerca(factorFiabilidad(55).factor, 0.95));
  assert.ok(cerca(factorFiabilidad(30).factor, 0.88));
  assert.ok(cerca(factorFiabilidad(90, { crecConsenso: 15, crecHistorico: 8 }).factor, 0.95));
});

// ---------- Dividendo ----------

test('dividendo: crece min(tope, BPA), ≥ 0, con límites del 60 % del BPA y del FCF', () => {
  const d = dividendos({ anunciado: 2, tope: 0.06, crecBPA: 0.1, bpa: [5, 5, 5, 3], fcfAccion: [5, 5, 1.5, 5] });
  assert.ok(cerca(d[1], 2.12));
  assert.ok(cerca(d[2], 1.5)); // límite FCF por acción
  assert.ok(cerca(d[3], 1.5 * 1.06));
  const neg = dividendos({ anunciado: 2, tope: 0.06, crecBPA: -0.05, bpa: [10, 10], fcfAccion: [10, 10] });
  assert.equal(neg[1], 2); // el crecimiento nunca es negativo
  const tope = dividendos({ anunciado: 2, tope: 0.06, crecBPA: 0.1, bpa: [10, 3], fcfAccion: [10, 10] });
  assert.ok(cerca(tope[1], 1.8)); // 60 % del BPA
});

// ---------- De la valoración guardada a la fila de la tabla ----------
// Documento de prueba con cifras redondas (no es ninguna empresa real).
import { valoracionCompleta, calcularEscenarios, filaValoracion } from '../src/lib/valoraciones/index.js';

const punto = (k) => ({ bpa: 5 * k, ebit: 600 * k, fcf: 500 * k, deudaNeta: 100, acciones: 100 });
const escenarioPrueba = (k, per) => ({
  hoy: punto(1),
  anios: [punto(1.1 * k), punto(1.2 * k), punto(1.3 * k)],
  mult: { per, ev_ebit: per * 0.8, ev_fcf: per },
  dpa: [1, 1.05, 1.1],
});
const DOC = {
  symbol: 'PRUEBA', fecha: '2026-11-01', moneda: 'USD',
  cierres: ['2026-12-31', '2027-12-31', '2028-12-31'],
  pesos: { per: 0.25, ev_ebit: 0.35, ev_fcf: 0.4 },
  fiabilidad: { nota: 55 },
  escenarios: { base: escenarioPrueba(1, 20), optimista: escenarioPrueba(1.1, 23), pesimista: escenarioPrueba(0.9, 17) },
};

test('sin datos suficientes la empresa queda «sin valorar»', () => {
  assert.equal(valoracionCompleta(null), false);
  assert.equal(valoracionCompleta({ symbol: 'X' }), false);
  assert.equal(filaValoracion({ symbol: 'X' }, { precio: 10, hoy: '2026-12-07' }).valorada, false);
  assert.equal(valoracionCompleta(DOC), true);
});

test('fila: VI, margen, veredicto, precio máximo, capitalización y CAGR', () => {
  const f = filaValoracion(DOC, { precio: 80, hoy: '2026-12-07', margenExigido: 0.25 });
  const esc = calcularEscenarios(DOC).base;
  assert.ok(cerca(f.vi, esc.viHoy));
  assert.ok(cerca(f.margen, 1 - 80 / f.vi));
  assert.equal(f.veredicto, veredicto(80, f.vi));
  assert.ok(cerca(f.precioMax, f.vi * 0.75));
  assert.ok(cerca(f.capitalizacion, 8000));
  assert.ok(cerca(f.perForward, 80 / 5.5));
  assert.equal(f.nivelFiabilidad, 'media');
  assert.ok(f.cagr > f.cagrSinDiv);
  // sin precio: no hay margen ni CAGR, pero sí valor
  const sin = filaValoracion(DOC, { precio: null, hoy: '2026-12-07' });
  assert.equal(sin.margen, null);
  assert.ok(sin.vi > 0);
});

test('escenario ponderado = 50/25/25 de los tres', () => {
  const e = calcularEscenarios(DOC);
  assert.ok(cerca(e.ponderado.viHoy, 0.5 * e.base.viHoy + 0.25 * e.optimista.viHoy + 0.25 * e.pesimista.viHoy));
  const f = filaValoracion(DOC, { precio: 80, hoy: '2026-12-07', escenario: 'ponderado' });
  assert.ok(cerca(f.vi, e.ponderado.viHoy));
});

test('cierres ya pasados no entran en la CAGR', () => {
  const f = filaValoracion(DOC, { precio: 80, hoy: '2027-03-01' });
  assert.ok(f.cagr != null);
  assert.equal(filaValoracion(DOC, { precio: 80, hoy: '2029-01-01' }).cagr, null);
});

// ---------- Valoración automática (datos fijos de ejemplo, sin red) ----------
import { valoracionAutomatica, caidaPicoSuelo, dpaPorEjercicio, esBancoOAseguradora } from '../src/lib/valoraciones/index.js';

const MM = 1e6;
const anioEj = (fin, k) => ({
  fin, ventas: 1000 * MM * k, ebit: 200 * MM * k, ebitSin: 200 * MM * k, beneficioSin: 150 * MM * k, fcf: 135 * MM * k,
  intereses: 10 * MM, sbc: 5 * MM, impuestos: 0.2, acciones: 100 * MM, ebitda: 250 * MM * k,
  capitalInvertido: 600 * MM * k, deuda: 300 * MM, caja: 100 * MM,
});
const DATOS = {
  symbol: 'EJEMPLO', nombre: 'Empresa de ejemplo', moneda: 'USD', precio: 30, industria: 'Software',
  acciones: 100 * MM,
  ttm: { fin: '2026-09-30', ventas: 1400 * MM, ebitSin: 280 * MM, beneficioSin: 210 * MM, fcf: 190 * MM, intereses: 10 * MM, sbc: 5 * MM, ebitda: 350 * MM },
  balance: { fecha: '2026-09-30', deuda: 300 * MM, caja: 100 * MM, deudaNeta: 200 * MM },
  anios: [anioEj('2022-12-31', 1), anioEj('2023-12-31', 1.1), anioEj('2024-12-31', 1.21), anioEj('2025-12-31', 1.331)],
  consenso: { anioActual: { fin: '2026-12-31', bpa: 2.2, ventas: 1460 * MM }, siguiente: { fin: '2027-12-31', bpa: 2.42, ventas: 1600 * MM }, crec5: null },
  sorpresas: [{ sorpresa: 5 }, { sorpresa: 8 }, { sorpresa: 7.5 }, { sorpresa: 10 }],
  dividendo: { anual: 0.4, pagos: [{ fecha: '2024-06-15', dpa: 0.3 }, { fecha: '2025-06-15', dpa: 0.35 }] },
  ultimoEjercicio: '2025-12-31',
  ebit10: null,
  fuentes: [{ dato: 'prueba', fuente: 'prueba', fecha: '2026-12-01' }],
};

test('automática: valora con consenso, crecimiento histórico y las reglas anotadas', () => {
  const r = valoracionAutomatica(DATOS, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(r.valorada, true, r.motivo);
  const v = r.valoracion;
  assert.equal(v.automatica, true);
  assert.equal(v.revisada, false);
  assert.deepEqual(v.cierres, ['2026-12-31', '2027-12-31', '2028-12-31', '2029-12-31', '2030-12-31']);
  assert.equal(valoracionCompleta(v), true);
  // fiabilidad: sorpresa mediana 7,75 % → 100 puntos, alta, sin recorte
  assert.equal(v.fiabilidad.factor, 1);
  // años 1 y 2 = consenso; años 3-5 convergen al histórico (10 %)
  const bpa = v.escenarios.base.anios.map((a) => a.bpa);
  assert.ok(cerca(bpa[0], 2.2) && cerca(bpa[1], 2.42));
  assert.ok(cerca(bpa[4] / bpa[3] - 1, 0.1, 1e-9));
  // hoy: BPA TTM 2,10; EBIT 280; deuda neta 200 (millones)
  assert.ok(cerca(v.escenarios.base.hoy.bpa, 2.1));
  assert.ok(cerca(v.escenarios.base.hoy.deudaNeta, 200));
  // perfil normal (conversión 90 %, deuda/EBITDA < 2)
  assert.deepEqual(v.pesos, { per: 0.25, ev_ebit: 0.35, ev_fcf: 0.4 });
  // dividendo del año: el mayor entre 0,40 de Yahoo y 0,35 pagado
  assert.ok(cerca(v.escenarios.base.dpa[0], 0.4));
  assert.ok(v.reglas.length >= 8);
  const e = calcularEscenarios(v);
  assert.ok(e.optimista.viHoy > e.base.viHoy && e.base.viHoy > e.pesimista.viHoy);
  assert.ok(e.optimista.po[4] > e.base.po[4] && e.base.po[4] > e.pesimista.po[4]);
});

test('automática: sin consenso o sin crecimiento no se valora y dice por qué', () => {
  const sinCons = valoracionAutomatica({ ...DATOS, consenso: {} });
  assert.equal(sinCons.valorada, false);
  assert.match(sinCons.motivo, /consenso/);
  const pocos = { ...DATOS, anios: DATOS.anios.map((a) => ({ ...a, beneficioSin: null })) };
  // Sin histórico ni +5 años: usa el crecimiento del consenso del año 2 (2,42 / 2,2 − 1 = 10 %)
  const conSiguiente = valoracionAutomatica(pocos, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(conSiguiente.valorada, true);
  assert.ok(conSiguiente.valoracion.reglas.some((r) => /consenso del año 2 10 %/.test(r.texto)));
  const consBaja = { ...pocos, consenso: { ...DATOS.consenso, siguiente: { ...DATOS.consenso.siguiente, bpa: -1 } } };
  const sinCrec = valoracionAutomatica(consBaja);
  assert.equal(sinCrec.valorada, false);
  assert.match(sinCrec.motivo, /crecimiento/);
  assert.equal(valoracionAutomatica({ ...DATOS, error: 'x' }).valorada, false);
});

test('automática: consenso que no cuadra con el BPA de hoy', () => {
  // ADR: el consenso llegó convertido dos veces con fx 0,03 → se deshace la conversión
  const doble = { ...DATOS, fx: 0.03, consenso: { ...DATOS.consenso, anioActual: { ...DATOS.consenso.anioActual, bpa: 2.2 * 0.03 }, siguiente: { ...DATOS.consenso.siguiente, bpa: 2.42 * 0.03 } } };
  const r = valoracionAutomatica(doble, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(r.valorada, true);
  assert.ok(Math.abs(r.valoracion.entradas.consenso.anioActual.bpa - 2.2) < 1e-9);
  assert.ok(r.valoracion.avisos.some((t) => /moneda de cotización/.test(t)));
  // Sin moneda que lo explique (p. ej. acciones mal) → no se valora
  const mal = valoracionAutomatica({ ...DATOS, acciones: DATOS.acciones / 1e6 });
  assert.equal(mal.valorada, false);
  assert.match(mal.motivo, /no cuadra/);
});

test('automática: sin mediana del PER usa solo tabla y puntos', () => {
  const r = valoracionAutomatica(DATOS, { medianaPER5: null, hoy: '2026-12-07' });
  assert.equal(r.valorada, true);
  assert.equal(r.valoracion.medianaPER5, null);
});

test('automática: bancos y aseguradoras solo con PER', () => {
  assert.equal(esBancoOAseguradora({ industria: 'Banks - Diversified' }), true);
  const r = valoracionAutomatica({ ...DATOS, industria: 'Insurance - Life' }, { medianaPER5: 12, hoy: '2026-12-07' });
  assert.deepEqual(r.valoracion.usar, { ev_ebit: false, ev_fcf: false });
  assert.deepEqual(calcularEscenarios(r.valoracion).base.usados, ['per']);
});

test('cíclica: caída pico-suelo del EBIT, sin contar el covid recuperado', () => {
  assert.ok(cerca(caidaPicoSuelo([{ fin: '2015-12-31', ebit: 100 }, { fin: '2016-12-31', ebit: 50 }, { fin: '2017-12-31', ebit: 120 }]), 0.5));
  const covid = [{ fin: '2019-12-31', ebit: 100 }, { fin: '2020-12-31', ebit: 30 }, { fin: '2021-12-31', ebit: 110 }];
  assert.equal(caidaPicoSuelo(covid), 0);
  const ebit10 = [{ fin: '2016-12-31', ebit: 300 * MM }, { fin: '2017-12-31', ebit: 100 * MM }, ...DATOS.anios.map((a) => ({ fin: a.fin, ebit: a.ebitSin }))];
  // Solo cae el EBIT (las ventas no): no es cíclica (p. ej. amortización de una compra)
  const soloEbit = valoracionAutomatica({ ...DATOS, ebit10 }, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(soloEbit.valoracion.clase, 'normal');
  // Caen el EBIT (−67 %) y las ventas (−30 %): cíclica
  const ventas10 = [{ fin: '2016-12-31', ventas: 1000 * MM }, { fin: '2017-12-31', ventas: 700 * MM }, ...DATOS.anios.map((a) => ({ fin: a.fin, ventas: a.ventas }))];
  const r = valoracionAutomatica({ ...DATOS, ebit10, ventas10 }, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(r.valoracion.clase, 'cíclica');
  assert.ok(cerca(caidaPicoSuelo(ventas10, 'ventas'), 0.3));
  // PER sobre el BPA medio de los ejercicios (1,5 · 1,65 · 1,815 · 1,9965)
  assert.ok(cerca(r.valoracion.escenarios.base.hoy.bpa, (1.5 + 1.65 + 1.815 + 1.9965) / 4, 1e-9));
});

test('dividendos agrupados por ejercicio fiscal', () => {
  const pagos = [{ fecha: '2025-04-29', dpa: 0.84 }, { fecha: '2025-10-30', dpa: 0.84 }, { fecha: '2026-04-29', dpa: 0.875 }];
  const r = dpaPorEjercicio(pagos, '2026-01-31', 2);
  assert.deepEqual(r.map((x) => x.fin), ['2025-01-31', '2026-01-31']);
  assert.ok(cerca(r[1].dpa, 1.68));
  assert.equal(r[0].dpa, 0);
});

test('recalcular: si falta, si cambian las reglas, a los 7 días o tras presentar resultados', () => {
  const { hayQueRecalcular, REGLAS_VERSION: V } = { hayQueRecalcular: hayQueRecalcularImp, REGLAS_VERSION: REGLAS_V };
  assert.equal(hayQueRecalcular(null, '2026-12-07'), true);
  assert.equal(hayQueRecalcular({ automatica: true, version: V, fecha: '2026-12-05' }, '2026-12-07'), false);
  assert.equal(hayQueRecalcular({ automatica: true, version: V - 1, fecha: '2026-12-05' }, '2026-12-07'), true);
  assert.equal(hayQueRecalcular({ automatica: true, version: V, fecha: '2026-11-20' }, '2026-12-07'), true);
  assert.equal(hayQueRecalcular({ automatica: true, version: V, fecha: '2026-12-02', proximosResultados: '2026-12-05' }, '2026-12-07'), true);
  assert.equal(hayQueRecalcular({ automatica: false, fecha: '2020-01-01' }, '2026-12-07'), false);
  assert.equal(valoracionCompleta({ sinValorar: 'motivo' }), false);
});
import { hayQueRecalcular as hayQueRecalcularImp, REGLAS_VERSION as REGLAS_V } from '../src/lib/valoraciones/index.js';

import { medianaPERAnual } from '../src/lib/valoraciones/index.js';

test('regla del 40 %: respaldo con un solo múltiplo y baja confianza', () => {
  const mult = { per: 20, ev_ebit: 15, ev_fcf: 20 };
  const pesos = { per: 0.25, ev_ebit: 0.35, ev_fcf: 0.4 };
  // Hoy pasa solo el PER (200; 75 y 800 se alejan) y en 5 años solo EV/EBIT y EV/FCF
  // (sumas 500, 1500, 2000): la regla no deja ninguno
  const hoy = { bpa: 10, ebit: 5, fcf: 40, deudaNeta: 0, acciones: 1 };
  const anio = { bpa: 5, ebit: 20, fcf: 20, deudaNeta: 0, acciones: 1 };
  const anios = [anio, anio, anio, anio, anio];
  const r = valorar({ hoy, anios, mult, pesos });
  assert.ok(r.respaldo);
  // Peor desvío: PER 67 % (5 años), EV/EBIT 62,5 % (hoy), EV/FCF 300 % → EV/EBIT
  assert.deepEqual(r.usados, ['ev_ebit']);
  assert.equal(r.viHoy, 75);
  assert.match(r.respaldo.motivo, /más cercano a la mediana/);
  // Sin años y con hoy divergente no hace falta respaldo: la mediana siempre pasa
  assert.equal(valorar({ hoy, anios: [], mult, pesos }).respaldo, null);
});

test('regla del 40 %: bancos con un solo múltiplo permitido, sin regla', () => {
  const r = valorar({ hoy: { bpa: 1, ebit: 50, fcf: 50, deudaNeta: 0, acciones: 1 }, anios: [], mult: { per: 10, ev_ebit: 10, ev_fcf: 10 }, pesos: { per: 1, ev_ebit: 0, ev_fcf: 0 }, usar: { ev_ebit: false, ev_fcf: false } });
  // Con la regla, el PER (10) se alejaría de la mediana (500) y se perdería
  assert.deepEqual(r.usados, ['per']);
  assert.equal(r.viHoy, 10);
  assert.equal(r.respaldo, null);
});

test('automática: sin sorpresas la fiabilidad es «sin datos» y no recorta', () => {
  const r = valoracionAutomatica({ ...DATOS, sorpresas: [] }, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(r.valoracion.fiabilidad.nota, null);
  assert.equal(r.valoracion.fiabilidad.nivel, 'sin datos');
  assert.equal(r.valoracion.fiabilidad.factor, 1);
  assert.ok(cerca(r.valoracion.escenarios.base.anios[0].bpa, 2.2, 1e-9));
});

test('automática: histórico negativo cuenta 0 % si el consenso del año 2 crece', () => {
  const baja = DATOS.anios.map((a, i) => ({ ...a, beneficioSin: 150 * MM * [1.4, 1.3, 1.2, 1.1][i] }));
  const r = valoracionAutomatica({ ...DATOS, anios: baja }, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.equal(r.valorada, true);
  assert.ok(r.valoracion.reglas.some((x) => /cuenta 0 % porque el consenso del año 2 crece/.test(x.texto)));
});

test('automática: ROIC sin fondo de comercio ni intangibles de las compras', () => {
  const ua = DATOS.anios[3];
  const anios = [...DATOS.anios.slice(0, 3), { ...ua, intangibles: 400 * MM, amortIntangibles: 20 * MM }];
  const r = valoracionAutomatica({ ...DATOS, anios }, { medianaPER5: 20, hoy: '2026-12-07' });
  // (266,2 + 20) × 0,8 / (798,6 − 400) = 57,4 %
  assert.ok(r.valoracion.reglas.some((x) => /ROIC 57\.4 % \(sin fondo de comercio ni intangibles de las compras\)/.test(x.texto)));
});

test('mediana del PER con precios diarios y BPA anual (Europa)', () => {
  const precios = [];
  for (let d = new Date('2023-01-01T00:00:00Z'); d < new Date('2026-12-01T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) precios.push([d.toISOString().slice(0, 10), 30]);
  const r = medianaPERAnual(precios, DATOS.anios, '2026-12-07');
  // BPA 1,5 · 1,65 · 1,815 · 1,9965 → PER 20 · 18,2 · 16,5 · 15,0; el más largo en vigor da la mediana
  assert.ok(r.mediana > 15 && r.mediana < 20.01);
  assert.equal(r.desde, '2023-03-16');
  assert.equal(medianaPERAnual(precios.slice(0, 100), DATOS.anios, '2026-12-07'), null);
});

test('BPA ajustado: suma la amortización de intangibles tras impuestos', () => {
  const r = valoracionAutomatica({ ...DATOS, ttm: { ...DATOS.ttm, amortIntangibles: 10 * MM } }, { medianaPER5: 20, hoy: '2026-12-07' });
  // (210 + 10 × (1 − 0,2)) / 100 = 2,18
  assert.ok(cerca(r.valoracion.escenarios.base.hoy.bpa, 2.18, 1e-9));
  assert.ok(r.valoracion.reglas.some((x) => /BPA ajustado como el del consenso/.test(x.texto)));
});

test('BPA ajustado: contraste con el BPA real del consenso del último ejercicio', () => {
  const conAnterior = (bpaAnterior) => ({ ...DATOS, consenso: { ...DATOS.consenso, anioActual: { ...DATOS.consenso.anioActual, bpaAnterior } } });
  const opc = { medianaPER5: 20, hoy: '2026-12-07' };
  // Misma base (diferencia < 5 %): no cambia nada
  const igual = valoracionAutomatica(conAnterior(2.0), opc);
  assert.ok(cerca(igual.valoracion.escenarios.base.hoy.bpa, 2.1, 1e-9));
  assert.ok(igual.valoracion.reglas.some((x) => /misma base que el consenso/.test(x.texto)));
  // El consenso va un 10 % por encima (1,9965 × 1,1): hoy pasa a su base, × 1,1
  const otra = valoracionAutomatica(conAnterior(1.9965 * 1.1), opc);
  assert.ok(cerca(otra.valoracion.escenarios.base.hoy.bpa, 2.1 * 1.1, 1e-9));
  assert.ok(otra.valoracion.avisos.some((t) => /manda el del consenso/.test(t)));
  // Más del 50 % de diferencia: no es creíble, se queda el propio
  const rara = valoracionAutomatica(conAnterior(5), opc);
  assert.ok(cerca(rara.valoracion.escenarios.base.hoy.bpa, 2.1, 1e-9));
  assert.ok(rara.valoracion.avisos.some((t) => /no es creíble/.test(t)));
});

test('EBITA: el EV/EBIT usa el EBIT más la amortización de intangibles de compras', () => {
  const anios = DATOS.anios.map((a) => ({ ...a, amortIntangibles: 20 * MM }));
  const r = valoracionAutomatica({ ...DATOS, anios, ttm: { ...DATOS.ttm, amortIntangibles: 10 * MM } }, { medianaPER5: 20, hoy: '2026-12-07' });
  const b = r.valoracion.escenarios.base;
  assert.equal(b.hoy.ebit, 290); // 280 + 10
  // Margen EBITA de 3 ejercicios: 20 % + 20 M sobre ventas de 1.100, 1.210 y 1.331
  const margen = (0.2 + 20 / 1100 + 0.2 + 20 / 1210 + 0.2 + 20 / 1331) / 3;
  assert.ok(cerca(b.anios[0].ebit / (1460 * r.valoracion.fiabilidad.factor), margen, 1e-9));
});

test('g del múltiplo justo: desde el último ejercicio cerrado hasta el año 5', () => {
  const r = valoracionAutomatica(DATOS, { medianaPER5: 20, hoy: '2026-12-07' });
  const regla = r.valoracion.reglas.find((x) => /^Crecimiento del múltiplo justo/.test(x.texto));
  assert.match(regla.texto, /ejercicio 2025 \(2\) al del año 2030 .* 5 años/);
  const bpa5 = r.valoracion.escenarios.base.anios[4].bpa;
  const g = (Math.pow(bpa5 / 1.9965, 1 / 5) - 1) * 100;
  assert.ok(Math.abs(r.valoracion.multiploJusto.pasos.g - Math.round(g * 10) / 10) <= 0.1);
});

test('regla del 40 %: caso AMD (cada comprobación tiene su propia mediana)', () => {
  // Valores por acción de AMD (7 dic 2026): hoy PER 158,9 · EV/EBIT 97,9 · EV/FCF 53,1;
  // suma de 5 años PER 3.559 · EV/EBIT 1.696 · EV/FCF 3.422.
  const uno = { per: 1, ev_ebit: 1, ev_fcf: 1 };
  const hoy = { bpa: 158.9, ebit: 97.9, fcf: 53.1, deudaNeta: 0, acciones: 1 };
  const anio = { bpa: 3559 / 5, ebit: 1696 / 5, fcf: 3422 / 5, deudaNeta: 0, acciones: 1 };
  const r = valorar({ hoy, anios: [anio, anio, anio, anio, anio], mult: uno, pesos: { per: 0.25, ev_ebit: 0.35, ev_fcf: 0.4 } });
  // Hoy la mediana es EV/EBIT: pasa solo él (EV/FCF −46 %, PER +62 %).
  assert.deepEqual(multiplosUsados({ per: [158.9], ev_ebit: [97.9], ev_fcf: [53.1] }), ['ev_ebit']);
  // En 5 años la mediana es EV/FCF: pasan PER (+4 %) y EV/FCF; EV/EBIT −50 % no.
  assert.deepEqual(multiplosUsados({ per: [3559], ev_ebit: [1696], ev_fcf: [3422] }), ['per', 'ev_fcf']);
  // Ninguno pasa las dos: respaldo con el de menor desvío máximo (EV/FCF 46 % < EV/EBIT 50 % < PER 62 %)
  assert.deepEqual(r.usados, ['ev_fcf']);
  assert.ok(r.respaldo);
});

// --- Regla 18: valores negativos o nulos fuera de la mediana y del cálculo ---
test('regla 18: un múltiplo negativo o nulo no entra en la mediana ni en el valor', () => {
  // Caso Iberdrola de antes: EV/FCF −0,25 bajaba la mediana y echaba a PER y EV/EBIT.
  assert.deepEqual(multiplosUsados({ per: [9.65], ev_ebit: [7], ev_fcf: [-0.25] }), ['per', 'ev_ebit']);
  assert.deepEqual(multiplosUsados({ per: [10], ev_ebit: [9], ev_fcf: [0] }), ['per', 'ev_ebit']);
  // Un año negativo basta para dejarlo fuera de la suma de 5 años.
  assert.deepEqual(multiplosUsados({ per: [10, 11], ev_ebit: [9, 10], ev_fcf: [12, -1] }), ['per', 'ev_ebit']);
  // Si solo queda uno positivo, cuenta él solo.
  assert.deepEqual(multiplosUsados({ per: [10], ev_ebit: [-3], ev_fcf: [-1] }), ['per']);
});

// --- Regla 19: utilities reguladas ---
import { esUtilityRegulada } from '../src/lib/valoraciones/index.js';
test('regla 19: utilities reguladas con pesos 60/40/0, sin EV/FCF y deuda hasta 6 veces', () => {
  assert.equal(esUtilityRegulada({ sector: 'Utilities', industria: 'Utilities - Regulated Electric' }), true);
  assert.equal(esUtilityRegulada({ sector: 'Utilities', industria: 'Utilities - Independent Power Producers' }), false);
  assert.equal(esUtilityRegulada({ sector: 'Technology', industria: 'Software' }), false);
  // Deuda neta 1.200 / EBITDA 350 = 3,4 veces: con la regla general resta 2 puntos; en una utility, no.
  const deuda = { ...DATOS, balance: { ...DATOS.balance, deuda: 1300 * MM, deudaNeta: 1200 * MM } };
  const normal = valoracionAutomatica(deuda, { medianaPER5: 20, hoy: '2026-12-07' });
  const util = valoracionAutomatica({ ...deuda, sector: 'Utilities', industria: 'Utilities - Regulated Electric' }, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.ok(normal.valoracion.reglas.some((r) => /-2 deuda neta mayor de 3 veces/.test(r.texto)));
  assert.ok(!util.valoracion.reglas.some((r) => /-2 deuda neta/.test(r.texto)));
  assert.deepEqual(util.valoracion.pesos, { per: 0.6, ev_ebit: 0.4, ev_fcf: 0 });
  assert.equal(util.valoracion.clase, 'utility');
  const e = calcularEscenarios(util.valoracion).base;
  assert.equal(e.valoresHoy.ev_fcf, null);
  assert.ok(!e.usados.includes('ev_fcf'));
  // Por encima de 6 veces sí resta.
  const mucha = valoracionAutomatica({ ...deuda, sector: 'Utilities', industria: 'Utilities - Diversified', balance: { ...deuda.balance, deudaNeta: 2200 * MM } }, { medianaPER5: 20, hoy: '2026-12-07' });
  assert.ok(mucha.valoracion.reglas.some((r) => /-2 deuda neta mayor de 6 veces/.test(r.texto)));
});
