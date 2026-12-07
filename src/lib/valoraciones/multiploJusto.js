// Múltiplo justo (regla general) y pesos de los múltiplos. Funciones puras.
//
//   PER_tabla = 10 + g × f_ROIC      (g = CAGR del BPA base en %, tope 20)
//   f_ROIC    = 0 hasta ROIC 8 %, 0,25 con 10 %, 1 desde 30 %, rectas entre medias
//   puntos    = ajustes ±, como mucho +3
//   base      = min(tabla + puntos, media con la mediana del PER 5 años), techo 28
//   optimista = max(base × 1,15, mediana), tope 38
//   pesimista = tabla sin puntos, nunca más de base × 0,85
//   EV/EBIT   = PER × (1 − t);  EV/FCF = PER
// Todo se redondea a medios puntos.

export const redondeoMedio = (x) => Math.round(x * 2) / 2;

// CAGR del BPA en %, desde el BPA de hoy hasta el del último año.
export const crecimientoBPA = (bpaInicial, bpaFinal, anios) =>
  (Math.pow(bpaFinal / bpaInicial, 1 / anios) - 1) * 100;

// ROIC en % (39 = 39 %).
// Regla 6 (decidida el 7 dic 2026): con un ROIC por debajo del coste de capital
// (~8 %) crecer no crea valor, así que el crecimiento no suma múltiplo
// (McKinsey, «All P/Es are not created equal»). Entre 8 % y 10 % sube en recta
// hasta 0,25; entre 10 % y 30 % hasta 1.
export function factorROIC(roic) {
  if (roic <= 8) return 0;
  if (roic <= 10) return ((roic - 8) / 2) * 0.25;
  if (roic >= 30) return 1;
  return 0.25 + ((roic - 10) / 20) * 0.75;
}

// g y roic en %, impuestos en decimal (0,18). Devuelve cada paso para la ficha.
export function multiploJusto({ g, roic, puntos = 0, medianaPER, impuestos }) {
  const gUsado = Math.min(g, 20);
  const fRoic = factorROIC(roic);
  const tabla = 10 + gUsado * fRoic;
  const puntosUsados = Math.min(puntos, 3);
  const conPuntos = tabla + puntosUsados;
  // Sin mediana histórica (empresa con poco historial): solo la tabla y los puntos
  const hayMediana = typeof medianaPER === 'number' && isFinite(medianaPER);
  const media = hayMediana ? (conPuntos + medianaPER) / 2 : conPuntos;
  const base = redondeoMedio(Math.min(conPuntos, media, 28));
  const optimista = redondeoMedio(Math.min(Math.max(base * 1.15, hayMediana ? medianaPER : 0), 38));
  const pesimista = redondeoMedio(Math.min(tabla, base * 0.85));
  const escenario = (per) => ({ per, ev_ebit: redondeoMedio(per * (1 - impuestos)), ev_fcf: per });
  return {
    pasos: { g: gUsado, fRoic, tabla, puntos: puntosUsados, conPuntos, medianaPER, media },
    base: escenario(base),
    optimista: escenario(optimista),
    pesimista: escenario(pesimista),
  };
}

// Pesos según el perfil. conversionFCF = FCF / beneficio (0,65 = 65 %);
// deudaEbitda = deuda neta / EBITDA.
// Regla 5 (decidida el 7 dic 2026): si se dan las dos a la vez, PER 15 /
// EV/EBIT 70 / EV/FCF 15. La deuda resta valor al PER (no la ve) y el FCF no es
// fiable, así que manda el EV/EBIT, que sí incluye la deuda.
export function pesosMultiplos({ conversionFCF, deudaEbitda }) {
  if (conversionFCF < 0.7 && deudaEbitda > 2)
    return { perfil: 'caja hundida y deuda', per: 0.15, ev_ebit: 0.7, ev_fcf: 0.15 };
  if (conversionFCF < 0.7) return { perfil: 'caja hundida', per: 0.35, ev_ebit: 0.5, ev_fcf: 0.15 };
  if (deudaEbitda > 2) return { perfil: 'deuda relevante', per: 0.15, ev_ebit: 0.45, ev_fcf: 0.4 };
  return { perfil: 'normal', per: 0.25, ev_ebit: 0.35, ev_fcf: 0.4 };
}
