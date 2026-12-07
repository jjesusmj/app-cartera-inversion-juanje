// Vercel Serverless Function — GET /api/search-symbol?query=inditex
// Proxy al buscador de Yahoo Finance: devuelve el símbolo ya en formato
// Yahoo (ITX.MC, ENI.MI, TEP.PA, NVDA), que es el mismo que se usa para
// pedir la cotización. El frontend descarta las bolsas que la app no maneja.
//
// Si Yahoo solo devuelve cotizaciones en bolsas que la app no maneja (con
// «Inditex» da Fráncfort, Toronto…, pero no Madrid), se repite la búsqueda con
// las dos primeras palabras del nombre legal que trae Yahoo («Industria de»),
// que sí encuentra la bolsa principal (ITX.MC).

const BOLSAS_APP = /\.(MC|MI|PA)$/;
const YAHOO_US = ['NMS', 'NGM', 'NCM', 'NYQ', 'ASE', 'PCX', 'BTS', 'NAS', 'NYS'];
const deLaApp = (q) => BOLSAS_APP.test(q.symbol) || (!q.symbol.includes('.') && YAHOO_US.includes(q.exchange));

async function buscar(query) {
  const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
    query
  )}&quotesCount=15&newsCount=0&listsCount=0&lang=es-ES&region=ES`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
  });
  if (!response.ok) throw new Error(`Yahoo respondió ${response.status}`);
  const data = await response.json();
  return (data.quotes || []).filter((q) => q.symbol && (q.quoteType === 'EQUITY' || q.quoteType === 'ETF'));
}

export default async function handler(req, res) {
  const { query } = req.query;
  if (!query || query.length < 2) return res.status(200).json([]);

  try {
    let quotes = await buscar(query);
    if (quotes.length && !quotes.some(deLaApp)) {
      const nombre = quotes.find((q) => q.longname)?.longname;
      const corto = nombre ? nombre.split(/\s+/).slice(0, 2).join(' ') : null;
      if (corto && corto.toLowerCase() !== String(query).toLowerCase()) {
        const extra = await buscar(corto).catch(() => []);
        quotes = [...extra.filter(deLaApp), ...quotes];
      }
    }
    const resultados = quotes.map((q) => ({
      symbol: q.symbol,
      name: q.longname || q.shortname || q.symbol,
      exchange: q.exchDisp || q.exchange,
      exchangeCode: q.exchange,
      type: q.quoteType,
    }));

    res.setHeader('Cache-Control', 's-maxage=3600');
    return res.status(200).json(resultados);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
