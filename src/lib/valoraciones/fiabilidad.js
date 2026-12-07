// Fiabilidad del consenso (0-100) y recorte que se aplica a sus cifras.
// Funciones puras.
//
// Nota = 50 % acierto en ventas trimestrales + 25 % sorpresa mediana del BPA
//      + 25 % desvío de ventas en los ejercicios cerrados.
//
// La referencia no publica cómo pasa la sorpresa y el desvío a puntos.
// ESCALA PROPUESTA (pendiente de que Juanje la apruebe, ver HISTORIAL.md):
//   - Sorpresa mediana del BPA s, en % (real / estimado − 1):
//       s ≥ 0  → 100 puntos (el consenso no se pasa de optimista)
//       s < 0  → 100 + 20 × s, mínimo 0 (−2,5 % = 50 puntos; −5 % o peor = 0)
//   - Desvío medio de ventas d, en % (media de |real / estimado − 1|):
//       100 − 20 × d, mínimo 0 (2,5 % = 50 puntos; 5 % o más = 0)

const limitar = (x) => Math.max(0, Math.min(100, x));

function mediana(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const puntosSorpresa = (s) => limitar(s >= 0 ? 100 : 100 + 20 * s);
export const puntosDesvio = (d) => limitar(100 - 20 * d);

// trimestres: [{ ventasReal, ventasEst }] (acierto = real ≥ estimado)
// sorpresasBPA: [%] de los trimestres sin extraordinarios
// ejercicios: [{ ventasReal, ventasEst }] de los años cerrados
export function notaFiabilidad({ trimestres, sorpresasBPA, ejercicios }) {
  const acierto = (trimestres.filter((t) => t.ventasReal >= t.ventasEst).length / trimestres.length) * 100;
  const sorpresa = puntosSorpresa(mediana(sorpresasBPA));
  const desvioMedio =
    (ejercicios.reduce((s, e) => s + Math.abs(e.ventasReal / e.ventasEst - 1), 0) / ejercicios.length) * 100;
  const desvio = puntosDesvio(desvioMedio);
  return {
    nota: 0.5 * acierto + 0.25 * sorpresa + 0.25 * desvio,
    partes: { acierto, sorpresa, desvio, desvioMedio },
  };
}

// Recorte del consenso. crecConsenso y crecHistorico en % anual (este, el de
// los últimos 4 años). Los recortes se suman (supuesto): media + exigente = −10 %.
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
