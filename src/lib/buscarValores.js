// Buscador doble de JJ Valoraciones: funciones puras (sin red), para probarlas.
// «Tu universo» se filtra en el navegador al momento; «Mercado» son los resultados
// de /api/search-symbol (Yahoo) sin las empresas que ya están en tu universo.
import { exchangeIdFromYahoo } from './exchanges.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// universo: [{ symbol, nombre, perfil: { industry, sector } }]. Orden: ticker exacto,
// ticker que empieza, nombre que empieza, nombre que contiene, ticker que contiene,
// industria o sector.
export function filtrarUniverso(universo, consulta, max = 8) {
  const t = norm(consulta);
  if (t.length < 2) return [];
  const nivel = (u) => {
    const sym = norm(u.symbol);
    const nom = norm(u.nombre);
    const ind = `${norm(u.perfil?.industry)} ${norm(u.perfil?.sector)}`;
    if (sym === t || sym.split('.')[0] === t) return 0;
    if (sym.startsWith(t)) return 1;
    if (nom.startsWith(t)) return 2;
    if (nom.includes(t)) return 3;
    if (sym.includes(t)) return 4;
    if (ind.includes(t)) return 5;
    return -1;
  };
  return universo
    .map((u) => ({ u, n: nivel(u) }))
    .filter((x) => x.n >= 0)
    .sort((a, b) => a.n - b.n || a.u.symbol.localeCompare(b.u.symbol))
    .slice(0, max)
    .map((x) => ({ ...x.u, porIndustria: x.n === 5 }));
}

// resultados de /api/search-symbol → solo bolsas de la app, sin repetir y sin las del universo
export function filtrarMercado(resultados, universo, max = 8) {
  const enUniverso = new Set(universo.map((u) => u.symbol));
  const vistos = new Set();
  const out = [];
  for (const r of resultados || []) {
    if (r.type && r.type !== 'EQUITY') continue;
    const exchangeId = exchangeIdFromYahoo(r.symbol, r.exchangeCode);
    if (!exchangeId || enUniverso.has(r.symbol) || vistos.has(r.symbol)) continue;
    vistos.add(r.symbol);
    out.push({ symbol: r.symbol, name: r.name, exchange: r.exchange, exchangeId });
    if (out.length >= max) break;
  }
  return out;
}
