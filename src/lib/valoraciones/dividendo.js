// Dividendo estimado por acción de cada ejercicio. Función pura.
//
// Año en curso: el anunciado. Después crece min(tope histórico, crecimiento
// medio del BPA del escenario), nunca menos de 0. Límites cada año: 60 % del
// BPA y 100 % del FCF por acción.
//
// anunciado: dividendo del ejercicio en curso
// tope, crecBPA: decimales (0,06 = 6 %)
// bpa, fcfAccion: un valor por ejercicio (el primero es el año en curso)
export function dividendos({ anunciado, tope, crecBPA, bpa, fcfAccion }) {
  const crec = Math.max(0, Math.min(tope, crecBPA));
  const dpa = [anunciado];
  for (let i = 1; i < bpa.length; i++) {
    const limite = Math.min(0.6 * bpa[i], fcfAccion[i]);
    dpa.push(Math.max(0, Math.min(dpa[i - 1] * (1 + crec), limite)));
  }
  return dpa;
}
