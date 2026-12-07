// Valor intrínseco por múltiplos (JJ Valoraciones). Funciones puras, sin red.
//
// Tres valores por acción, sin descontar:
//   V_PER    = PER × BPA (TTM sin extraordinarios)
//   V_EBIT   = (EV/EBIT × EBIT − deuda neta) / acciones diluidas
//   V_FCF    = (EV/FCF × FCF* − deuda neta) / acciones diluidas
// VI = media ponderada de los que cuentan (los pesos se reparten entre ellos).
//
// Las cifras de empresa (EBIT, FCF, deuda neta, acciones) van en la misma
// unidad (por ejemplo millones); BPA y resultado, por acción.

export const MULTIPLOS = ['per', 'ev_ebit', 'ev_fcf'];
const DESVIO_MAX = 0.4; // un múltiplo no cuenta si su objetivo se aleja >40 % de la mediana

const num = (x) => typeof x === 'number' && isFinite(x);

// FCF* = media del FCF (TTM y los 2 ejercicios anteriores) + intereses tras impuestos − SBC
export function fcfAjustado({ fcf, interesesTrasImpuestos = 0, sbc = 0 }) {
  const lista = fcf.filter(num);
  if (!lista.length) return null;
  return lista.reduce((s, x) => s + x, 0) / lista.length + interesesTrasImpuestos - sbc;
}

// Valor por acción de cada múltiplo para un punto (hoy o un cierre de año).
// p = { bpa, ebit, fcf (ya ajustado, FCF*), deudaNeta, acciones }
// mult = { per, ev_ebit, ev_fcf }
export function valoresPorMultiplo(p, mult) {
  const porAccion = (m, base) =>
    num(m) && num(base) && num(p.deudaNeta) && num(p.acciones) && p.acciones > 0
      ? (m * base - p.deudaNeta) / p.acciones
      : null;
  return {
    per: num(mult.per) && num(p.bpa) ? mult.per * p.bpa : null,
    ev_ebit: porAccion(mult.ev_ebit, p.ebit),
    ev_fcf: porAccion(mult.ev_fcf, p.fcf),
  };
}

function mediana(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Regla 7 (decidida el 7 dic 2026): la mediana es la de los tres múltiplos
// calculables, también el marcado «no usar»; así un múltiplo raro que se
// excluye a mano no desplaza la referencia de los demás.
// Qué múltiplos cuentan. objetivos = { per: [..], ev_ebit: [..], ev_fcf: [..] }
// (valores por acción de cada año proyectado; se suman). usar = { per: false, ... }
// marca los que el analista excluye a mano.
// Regla 18 (decidida el 7 dic 2026): un múltiplo con valor negativo o nulo (hoy o en
// cualquier año) queda fuera de la mediana y del cálculo: un múltiplo aplicado a una
// magnitud negativa (FCF, EBIT o BPA en pérdidas) no da un precio con sentido.
export function multiplosUsados(objetivos, usar = {}) {
  const sumas = {};
  for (const k of MULTIPLOS) {
    const serie = objetivos[k];
    if (!serie || !serie.length || !serie.every((x) => num(x) && x > 0)) continue;
    sumas[k] = serie.reduce((s, x) => s + x, 0);
  }
  // La mediana es la de los tres (los calculables), también los marcados «no usar».
  const claves = Object.keys(sumas);
  const med = claves.length ? mediana(Object.values(sumas)) : null;
  return claves.filter(
    (k) => usar[k] !== false && (claves.length < 2 || Math.abs(sumas[k] / med - 1) <= DESVIO_MAX)
  );
}

// Media ponderada de los valores de los múltiplos usados.
export function mediaPonderada(valores, pesos, usados) {
  let suma = 0;
  let peso = 0;
  for (const k of usados) {
    if (!num(valores[k]) || !num(pesos[k])) continue;
    suma += valores[k] * pesos[k];
    peso += pesos[k];
  }
  return peso > 0 ? suma / peso : null;
}

// Valoración completa de un escenario.
// hoy: punto TTM; anios: puntos proyectados al cierre de cada ejercicio
// (cifras proyectadas y deuda neta proyectada). La regla del 40 % se aplica al
// valor de hoy y, si hay años, también a la suma de los 5 años: un múltiplo
// cuenta solo si pasa las dos (así lo hace la referencia con MMM, cuyo EV/FCF
// de hoy se aleja más del 40 %).
export function valorar({ hoy, anios = [], mult, pesos, usar = {} }) {
  const vHoy = valoresPorMultiplo(hoy, mult);
  const vAnios = anios.map((a) => valoresPorMultiplo(a, mult));
  const deHoy = {};
  const suma5 = {};
  for (const k of MULTIPLOS) {
    deHoy[k] = [vHoy[k]];
    suma5[k] = vAnios.map((v) => v[k]);
  }
  const permitidos = MULTIPLOS.filter((k) => usar[k] !== false);
  const valido = (k) => num(vHoy[k]) && vHoy[k] > 0 && vAnios.every((v) => num(v[k]) && v[k] > 0);
  let usados;
  let respaldo = null;
  if (permitidos.length === 1) {
    // Un solo múltiplo permitido (bancos: solo PER): la regla del 40 % no aplica.
    usados = valido(permitidos[0]) ? permitidos : [];
  } else {
    usados = multiplosUsados(deHoy, usar);
    if (anios.length) {
      const porAnios = multiplosUsados(suma5, usar);
      usados = usados.filter((k) => porAnios.includes(k));
    }
    if (!usados.length) ({ usados, respaldo } = respaldo40(vHoy, vAnios, permitidos.filter(valido)));
  }
  return {
    viHoy: mediaPonderada(vHoy, pesos, usados),
    valoresHoy: vHoy,
    po: vAnios.map((v) => mediaPonderada(v, pesos, usados)),
    usados,
    respaldo,
  };
}

// Respaldo de la regla del 40 % (decidido el 7 dic 2026 para los casos raros): si la regla
// deja la empresa sin ningún múltiplo, cuenta el que menos se aleja de la mediana (su peor
// desvío entre el valor de hoy y la suma de 5 años). Si incluso ese se aleja más del 40 %
// en las dos medidas (los tres divergen), se usa EV/EBIT, el más neutro frente a la deuda y
// a la inversión. Solo cuentan múltiplos con valor positivo hoy y todos los años. La
// valoración queda marcada como de baja confianza.
function respaldo40(vHoy, vAnios, candidatos) {
  if (!candidatos.length) return { usados: [], respaldo: null };
  const desvio = (k, valores) => {
    const v = MULTIPLOS.map((m) => valores[m]).filter((x) => num(x) && x > 0);
    const med = mediana(v);
    return med ? Math.abs(valores[k] / med - 1) : Infinity;
  };
  const suma = {};
  for (const k of MULTIPLOS) suma[k] = vAnios.length && vAnios.every((v) => num(v[k])) ? vAnios.reduce((s, v) => s + v[k], 0) : vHoy[k];
  const desvios = candidatos.map((k) => ({ k, hoy: desvio(k, vHoy), suma: desvio(k, suma) }));
  desvios.sort((a, b) => Math.max(a.hoy, a.suma) - Math.max(b.hoy, b.suma));
  const mejor = desvios[0];
  const divergen = mejor.hoy > DESVIO_MAX && mejor.suma > DESVIO_MAX;
  const k = divergen && candidatos.includes('ev_ebit') ? 'ev_ebit' : mejor.k;
  const nombre = { per: 'PER', ev_ebit: 'EV/EBIT', ev_fcf: 'EV/FCF' }[k];
  return {
    usados: [k],
    respaldo: {
      multiplo: k,
      motivo: divergen
        ? `Los tres múltiplos se alejan más del 40 % de su mediana: se usa solo ${nombre}.`
        : `La regla del 40 % no dejaba ningún múltiplo que pasara hoy y en la suma de 5 años: se usa solo ${nombre}, el más cercano a la mediana.`,
    },
  };
}

// Margen de seguridad, precio máximo de compra y veredicto.
export const margen = (precio, vi) => 1 - precio / vi;
export const precioMaximo = (vi, margenExigido = 0.25) => vi * (1 - margenExigido);
export function veredicto(precio, vi) {
  const m = margen(precio, vi);
  const e = 1e-9; // para que un margen de 10 % exacto no quede en 0,0999…
  if (m >= 0.1 - e) return 'INF';
  if (m <= -0.1 + e) return 'SOB';
  return 'JUS';
}

// Escenario ponderado 50/25/25. Acepta números o listas del mismo largo.
export function ponderado(base, optimista, pesimista) {
  const f = (b, o, p) => (num(b) && num(o) && num(p) ? 0.5 * b + 0.25 * o + 0.25 * p : null);
  if (Array.isArray(base)) return base.map((b, i) => f(b, optimista[i], pesimista[i]));
  return f(base, optimista, pesimista);
}
