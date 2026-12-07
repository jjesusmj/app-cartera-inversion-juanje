// Fiabilidad del consenso (0-100) y recorte que se aplica a sus cifras.
// Funciones puras.
//
// Nota = 50 % acierto en ventas trimestrales + 25 % sorpresa mediana del BPA
//      + 25 % desvío de ventas en los ejercicios cerrados.
//
// La referencia no publica cómo pasa la sorpresa y el desvío a puntos.
// Escalas decididas el 7 dic 2026 (reglas 1 y 2):
//   - Sorpresa mediana del BPA s, en % (real / estimado − 1):
//       50 + 50 × s / 7,5, entre 0 y 100. Motivo: en el S&P 500 la sorpresa
//       media de 5 años es +7,5 % y bate el 78 % (FactSet, Earnings Insight,
//       nov 2026). Cumplir justo (0 %) es mediocre: 50. Batir como la media: 100.
//   - Desvío medio de ventas en ejercicios cerrados d, en % (media de
//       real / estimado − 1, con signo): d ≥ 0 → 100; d < 0 → 100 + 20 × d,
//       mínimo 0 (−2,5 % = 50; −5 % = 0). Motivo: las ventas se maquillan
//       menos que el BPA; quedarse corto en ventas es la señal más seria.

const limitar = (x) => Math.max(0, Math.min(100, x));

function mediana(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const puntosSorpresa = (s) => limitar(50 + (50 * s) / 7.5);
export const puntosDesvio = (d) => limitar(d >= 0 ? 100 : 100 + 20 * d);

// trimestres: [{ ventasReal, ventasEst }] (acierto = real ≥ estimado)
// sorpresasBPA: [%] de los trimestres sin extraordinarios
// ejercicios: [{ ventasReal, ventasEst }] de los años cerrados
export function notaFiabilidad({ trimestres, sorpresasBPA, ejercicios }) {
  const acierto = (trimestres.filter((t) => t.ventasReal >= t.ventasEst).length / trimestres.length) * 100;
  const sorpresa = puntosSorpresa(mediana(sorpresasBPA));
  const desvioMedio =
    (ejercicios.reduce((s, e) => s + (e.ventasReal / e.ventasEst - 1), 0) / ejercicios.length) * 100;
  const desvio = puntosDesvio(desvioMedio);
  return {
    nota: 0.5 * acierto + 0.25 * sorpresa + 0.25 * desvio,
    partes: { acierto, sorpresa, desvio, desvioMedio },
  };
}

// Recorte del consenso. crecConsenso y crecHistorico en % anual (este, el de
// los últimos 4 años). Regla 3 (decidida el 7 dic 2026): los recortes se suman,
// por prudencia (media + exigente = −10 %).
export function factorFiabilidad(nota, { crecConsenso, crecHistorico } = {}) {
  let nivel = 'alta';
  let recorte = 0;
  if (nota < 40) {
    nivel = 'baja';
    recorte = 0.12;
  } else if (nota < 70) {
    nivel = 'media';
    recorte = 0.05;
  }
  const exigente = crecConsenso - crecHistorico > 5;
  if (exigente) recorte += 0.05;
  return { nivel, factor: 1 - recorte, exigente };
}
