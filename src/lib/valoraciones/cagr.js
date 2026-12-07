// Rentabilidad esperada (CAGR): TIR de flujos fechados (XIRR), resuelta por
// bisección entre −99 % y 500 %. Funciones puras, sin red.
//
// Flujos: −precio hoy, dividendo de cada cierre de ejercicio (el primero
// prorrateado) y, en el último cierre, venta al valor intrínseco de ese año
// (más su dividendo).

const DIA = 24 * 60 * 60 * 1000;
const aFecha = (d) => (d instanceof Date ? d : new Date(d + 'T00:00:00Z'));

// flujos: [{ fecha: Date | 'AAAA-MM-DD', importe }]. Devuelve decimal (0,2 = 20 %) o null.
export function xirr(flujos, { min = -0.99, max = 5, tolerancia = 1e-10 } = {}) {
  if (flujos.length < 2) return null;
  const t0 = aFecha(flujos[0].fecha).getTime();
  const pts = flujos.map((f) => ({ t: (aFecha(f.fecha).getTime() - t0) / DIA / 365, x: f.importe }));
  const vpn = (r) => pts.reduce((s, p) => s + p.x / Math.pow(1 + r, p.t), 0);
  let a = min;
  let b = max;
  let fa = vpn(a);
  if (fa * vpn(b) > 0) return null; // sin cambio de signo en el intervalo
  for (let i = 0; i < 200 && b - a > tolerancia; i++) {
    const c = (a + b) / 2;
    const fc = vpn(c);
    if (fa * fc <= 0) b = c;
    else {
      a = c;
      fa = fc;
    }
  }
  return (a + b) / 2;
}

// Parte del dividendo del ejercicio en curso que aún se cobra.
// Regla 4 (decidida el 7 dic 2026): solo cuentan los dividendos con fecha ex
// posterior a hoy. fechasEx = fechas ex de los pagos del ejercicio en curso.
// Sin calendario, se supone pago trimestral y cuentan los trimestres que quedan
// hasta el cierre (META, del 20 nov al 31 dic: 1 de 4 → 25 %).
export function fraccionDividendoPendiente(hoy, cierre, fechasEx) {
  if (fechasEx && fechasEx.length)
    return fechasEx.filter((f) => aFecha(f) > aFecha(hoy)).length / fechasEx.length;
  const dias = (aFecha(cierre) - aFecha(hoy)) / DIA;
  if (dias <= 0) return 0;
  return Math.min(4, Math.ceil(dias / (365 / 4))) / 4;
}

// Construye los flujos. cierres y dpa: un valor por ejercicio (el primero es
// el ejercicio en curso). valorFinal: valor intrínseco al último cierre.
// conDividendos = false da la versión sin dividendos.
export function flujosCAGR({ precio, hoy, cierres, dpa, valorFinal, fechasEx, conDividendos = true }) {
  const flujos = [{ fecha: hoy, importe: -precio }];
  cierres.forEach((cierre, i) => {
    let div = conDividendos ? dpa[i] || 0 : 0;
    if (i === 0) div *= fraccionDividendoPendiente(hoy, cierre, fechasEx);
    const ultimo = i === cierres.length - 1;
    flujos.push({ fecha: cierre, importe: div + (ultimo ? valorFinal : 0) });
  });
  return flujos;
}

// CAGR con y sin dividendos.
export function cagr(entrada) {
  return {
    conDividendos: xirr(flujosCAGR({ ...entrada, conDividendos: true })),
    sinDividendos: xirr(flujosCAGR({ ...entrada, conDividendos: false })),
  };
}
