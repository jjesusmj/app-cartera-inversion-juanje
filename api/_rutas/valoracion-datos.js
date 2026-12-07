// Vercel Serverless Function — GET /api/valoracion-datos?symbol=MSFT&currency=USD&market=us
// Datos de partida para la valoración automática de JJ Valoraciones. Todo gratis:
//   - Yahoo Finance (no oficial), todas las bolsas: cuentas anuales (unos 4 años) y de
//     los últimos 12 meses, incluidos los extraordinarios («unusual items») y la deuda
//     con arrendamientos; consenso (año en curso y siguiente), sorpresas del BPA,
//     calendario, dividendo y dividendos pagados por acción (10 años).
//   - SEC EDGAR, solo EE. UU. (necesita SEC_USER_AGENT): acciones diluidas y EBIT de
//     hasta 10 años, que Yahoo no da (sirve para ver si la empresa es cíclica).
// Los importes van en la divisa de cotización (tipo del BCE si informa en otra).
// La mediana del PER de 5 años la calcula la app con /api/historico-multiplo.
// Cada dato lleva su fuente en `fuentes`. Depuración: &debug=1

import { seriesYahoo, serieEdgar, anuales } from '../_fundamentos.js';
import { pedir, yahooJson } from '../_yahoo.js';

const esNum = (x) => typeof x === 'number' && Number.isFinite(x);
const raw = (x) => (x && typeof x === 'object' && 'raw' in x ? x.raw : esNum(x) ? x : null);

// Yahoo devuelve menos años si se piden muchos tipos a la vez: se piden por grupos
const GRUPOS = [
  ['annualTotalRevenue', 'annualEBIT', 'annualNormalizedIncome', 'annualFreeCashFlow', 'annualTotalUnusualItems', 'annualCashDividendsPaid'],
  ['annualInterestExpense', 'annualStockBasedCompensation', 'annualTaxRateForCalcs', 'annualOrdinarySharesNumber', 'annualEBITDA', 'annualInvestedCapital'],
  ['annualTotalDebt', 'annualCashCashEquivalentsAndShortTermInvestments', 'annualStockholdersEquity', 'annualRepurchaseOfCapitalStock'],
  ['trailingTotalRevenue', 'trailingEBIT', 'trailingNormalizedIncome', 'trailingFreeCashFlow', 'trailingTotalUnusualItems', 'trailingInterestExpense'],
  ['trailingStockBasedCompensation', 'trailingEBITDA', 'trailingTaxRateForCalcs', 'quarterlyTotalDebt', 'quarterlyCashCashEquivalentsAndShortTermInvestments', 'quarterlyOrdinarySharesNumber'],
  // Deuda financiera sin arrendamientos (para normas de EE. UU.) y fondo de comercio (ROIC sin compras)
  ['annualLongTermDebt', 'annualCurrentDebt', 'quarterlyLongTermDebt', 'quarterlyCurrentDebt'],
  ['annualGoodwill', 'annualGoodwillAndOtherIntangibleAssets', 'annualAmortizationOfIntangiblesIncomeStatement', 'trailingAmortizationOfIntangiblesIncomeStatement'],
];

let tickersSec = null;
async function cikDe(ticker, ua) {
  if (!tickersSec) {
    const res = await pedir('https://www.sec.gov/files/company_tickers.json', { headers: { 'User-Agent': ua } });
    const json = await res.json();
    tickersSec = new Map(Object.values(json).map((x) => [String(x.ticker).toUpperCase(), x.cik_str]));
  }
  const cik = tickersSec.get(ticker.toUpperCase().replace('.', '-'));
  return cik ? String(cik).padStart(10, '0') : null;
}

async function tipoCambio(desde, hasta) {
  if (!desde || !hasta || desde === hasta) return 1;
  try {
    const r = (await (await pedir(`https://api.frankfurter.dev/v1/latest?from=${desde}&to=${hasta}`)).json())?.rates?.[hasta];
    if (r) return r;
  } catch {
    // se prueba Yahoo
  }
  const j = await yahooJson(`https://query2.finance.yahoo.com/v8/finance/chart/${desde}${hasta}=X?range=5d&interval=1d`, false);
  const r = j?.chart?.result?.[0]?.meta?.regularMarketPrice;
  if (!r) throw new Error(`Sin tipo de cambio ${desde}→${hasta}`);
  return r;
}

async function seriesTodas(sym) {
  const ahora = Math.floor(Date.now() / 1000);
  const partes = await Promise.all(
    GRUPOS.map((tipos) =>
      yahooJson(
        `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}` +
          `?symbol=${encodeURIComponent(sym)}&type=${tipos.join(',')}&period1=${ahora - 12 * 365 * 86400}&period2=${ahora}&merge=false&padTimeSeries=true`
      ).then(seriesYahoo).catch(() => ({}))
    )
  );
  return Object.assign({}, ...partes);
}

const ultimo = (lista) => (lista && lista.length ? lista[lista.length - 1] : null);

export default async function handler(req, res) {
  const { symbol, currency, market, debug } = req.query;
  if (!symbol) return res.status(400).json({ error: 'Falta el parámetro symbol' });
  const esUS = market === 'us';
  const sym = esUS ? symbol.replace('.', '-') : symbol;
  const avisos = [];
  const fuentes = [];
  const hoy = new Date().toISOString().slice(0, 10);
  const fuente = (dato, de, fecha = hoy) => fuentes.push({ dato, fuente: de, fecha });

  try {
    const [series, resumen, chart] = await Promise.all([
      seriesTodas(sym),
      yahooJson(
        `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(sym)}` +
          '?modules=earningsTrend,earningsHistory,calendarEvents,summaryDetail,defaultKeyStatistics,financialData,price,assetProfile'
      ).then((j) => j?.quoteSummary?.result?.[0] || null),
      yahooJson(
        `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=10y&interval=1mo&events=div,split&includePrePost=false`,
        false
      ).then((j) => j?.chart?.result?.[0] || null).catch(() => null),
    ]);
    if (!resumen) throw new Error('Yahoo no tiene datos de esta empresa');

    const moneda = resumen.price?.currency || currency || null;
    const monedaInformes = resumen.financialData?.financialCurrency || moneda;
    const fx = await tipoCambio(monedaInformes, moneda);
    const conv = (x) => (esNum(x) ? x * fx : null);

    // --- Ejercicios cerrados (Yahoo, unos 4) ---
    const fines = (series.annualTotalRevenue || series.annualEBIT || []).map((e) => e.fecha);
    const en = (tipo, fin) => (series[tipo] || []).find((e) => e.fecha === fin)?.valor ?? null;
    // Deuda: con normas de EE. UU. (US GAAP) el alquiler de los arrendamientos operativos ya
    // resta en el EBIT y el EBITDA; sumar además su pasivo a la deuda los contaría dos veces.
    // Allí se usa la deuda financiera (largo + corto plazo, sin arrendamientos). Con NIIF
    // (Europa) el alquiler no resta en el EBITDA y el pasivo sí es deuda: deuda total.
    const sinArr = (pre, fin) => {
      const l = en(`${pre}LongTermDebt`, fin);
      const c = en(`${pre}CurrentDebt`, fin);
      return esNum(l) || esNum(c) ? (l ?? 0) + (c ?? 0) : null;
    };
    const deudaDe = (pre, fin, total) => (esUS && esNum(sinArr(pre, fin)) ? conv(sinArr(pre, fin)) : conv(total));
    const anios = fines.map((fin) => {
      const ebit = conv(en('annualEBIT', fin));
      const extra = conv(en('annualTotalUnusualItems', fin)) ?? 0;
      return {
        fin,
        ventas: conv(en('annualTotalRevenue', fin)),
        ebit,
        ebitSin: ebit != null ? ebit - extra : null,
        beneficioSin: conv(en('annualNormalizedIncome', fin)),
        fcf: conv(en('annualFreeCashFlow', fin)),
        intereses: conv(en('annualInterestExpense', fin)),
        sbc: conv(en('annualStockBasedCompensation', fin)),
        impuestos: en('annualTaxRateForCalcs', fin),
        acciones: en('annualOrdinarySharesNumber', fin),
        ebitda: conv(en('annualEBITDA', fin)),
        capitalInvertido: conv(en('annualInvestedCapital', fin)),
        fondoComercio: conv(en('annualGoodwill', fin)),
        // Fondo de comercio + intangibles (sobre todo de compras) y su amortización: para el ROIC sin compras
        intangibles: conv(en('annualGoodwillAndOtherIntangibleAssets', fin)),
        amortIntangibles: conv(en('annualAmortizationOfIntangiblesIncomeStatement', fin)),
        deuda: deudaDe('annual', fin, en('annualTotalDebt', fin)),
        caja: conv(en('annualCashCashEquivalentsAndShortTermInvestments', fin)),
        dividendosPagados: conv(en('annualCashDividendsPaid', fin)),
        recompras: conv(en('annualRepurchaseOfCapitalStock', fin)),
      };
    });
    if (anios.length) fuente('Cuentas anuales (ventas, EBIT, beneficio normalizado, FCF, deuda…)', 'Yahoo Finance', ultimo(anios).fin);

    // --- Últimos 12 meses ---
    const tr = (tipo) => ultimo(series[tipo]);
    const ebitT = tr('trailingEBIT');
    const ttm = {
      fin: tr('trailingTotalRevenue')?.fecha || null,
      ventas: conv(tr('trailingTotalRevenue')?.valor),
      ebit: conv(ebitT?.valor),
      ebitSin: ebitT ? conv(ebitT.valor - (tr('trailingTotalUnusualItems')?.valor ?? 0)) : null,
      beneficioSin: conv(tr('trailingNormalizedIncome')?.valor),
      fcf: conv(tr('trailingFreeCashFlow')?.valor),
      intereses: conv(tr('trailingInterestExpense')?.valor),
      sbc: conv(tr('trailingStockBasedCompensation')?.valor),
      amortIntangibles: conv(tr('trailingAmortizationOfIntangiblesIncomeStatement')?.valor),
      ebitda: conv(tr('trailingEBITDA')?.valor),
      impuestos: tr('trailingTaxRateForCalcs')?.valor ?? null,
    };
    if (ttm.fin) fuente('Últimos 12 meses sin extraordinarios (EBIT − partidas extraordinarias, beneficio normalizado)', 'Yahoo Finance', ttm.fin);

    // --- Balance más reciente: deuda total (con arrendamientos) − caja e inversiones a corto ---
    const deudaQ = tr('quarterlyTotalDebt');
    const cajaQ = tr('quarterlyCashCashEquivalentsAndShortTermInvestments');
    const ua = ultimo(anios);
    const balance = deudaQ
      ? { fecha: deudaQ.fecha, deuda: deudaDe('quarterly', deudaQ.fecha, deudaQ.valor), caja: conv(cajaQ?.valor ?? 0) }
      : ua && ua.deuda != null ? { fecha: ua.fin, deuda: ua.deuda, caja: ua.caja ?? 0 } : null;
    if (balance) {
      balance.deudaNeta = balance.deuda - balance.caja;
      fuente(
        esUS && esNum(sinArr('quarterly', balance.fecha))
          ? 'Deuda neta (deuda financiera sin arrendamientos, por normas de EE. UU. − caja e inversiones a corto)'
          : 'Deuda neta (deuda total con arrendamientos − caja e inversiones a corto)',
        'Yahoo Finance',
        balance.fecha
      );
    } else avisos.push('Sin deuda ni caja en Yahoo.');

    // --- Acciones: diluidas de EDGAR (EE. UU.); si no, en circulación de Yahoo ---
    let acciones = raw(resumen.defaultKeyStatistics?.sharesOutstanding);
    let accionesFuente = 'Yahoo Finance (acciones en circulación; Yahoo no da las diluidas)';
    let ebit10 = null;
    let ventas10 = null;
    const splits = Object.values(chart?.events?.splits || {}).map((s) => ({ fecha: new Date(s.date * 1000).toISOString().slice(0, 10), ratio: s.numerator / s.denominator }));
    if (esUS && process.env.SEC_USER_AGENT) {
      try {
        const uaSec = process.env.SEC_USER_AGENT;
        const cik = await cikDe(symbol, uaSec);
        if (!cik) throw new Error('ticker no encontrado en la SEC');
        const facts = await (await pedir(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, { headers: { 'User-Agent': uaSec } })).json();
        const dil = serieEdgar(facts, ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'shares');
        const ult = ultimo(dil);
        if (ult) {
          const ratio = splits.filter((s) => s.fecha > ult.end).reduce((p, s) => p * s.ratio, 1);
          const dil = ult.val * ratio;
          // Algunas empresas declaran en EDGAR las acciones en millones (p. ej. 708,3): menos de
          // un millón no es creíble y se queda Yahoo. Si no, manda EDGAR, que suma todas las
          // clases de acciones (Yahoo da solo una en GOOG o DELL).
          if (dil >= 1e6) {
            acciones = dil;
            accionesFuente = 'SEC EDGAR (acciones diluidas medias del último periodo)';
            fuente('Acciones diluidas', 'SEC EDGAR', ult.end);
          } else avisos.push(`Las acciones diluidas de EDGAR (${dil}) no son creíbles (¿en millones?): se usa Yahoo.`);
        }
        const divisaSec = facts?.facts?.['us-gaap']?.OperatingIncomeLoss?.units?.USD ? 'USD' : null;
        if (divisaSec) {
          const fxSec = await tipoCambio(divisaSec, moneda);
          ebit10 = anuales(serieEdgar(facts, ['OperatingIncomeLoss'], divisaSec)).slice(-10).map((e) => ({ fin: e.end, ebit: e.val * fxSec }));
          if (ebit10.length) fuente('EBIT de hasta 10 años (para ver si es cíclica)', 'SEC EDGAR', ultimo(ebit10).fin);
          ventas10 = anuales(serieEdgar(facts, ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet'], divisaSec))
            .slice(-10)
            .map((e) => ({ fin: e.end, ventas: e.val * fxSec }));
          if (ventas10.length) fuente('Ventas de hasta 10 años (para ver si es cíclica)', 'SEC EDGAR', ultimo(ventas10).fin);
        }
      } catch (e) {
        avisos.push(`EDGAR no disponible (${e.message}): se usa Yahoo.`);
      }
    }
    if (accionesFuente.startsWith('Yahoo') && esNum(acciones)) fuente('Acciones', 'Yahoo Finance');
    // ADR: las cuentas anuales vienen en acciones ordinarias (TSM: 5 por ADR). Se pasan a
    // acciones equivalentes a las que cotizan para que el BPA histórico sea comparable.
    const accAnual = ultimo(anios.filter((a) => esNum(a.acciones)))?.acciones;
    if (esNum(accAnual) && esNum(acciones) && acciones > 0) {
      const k = accAnual / acciones;
      if (k > 1.5 || k < 0.67) {
        for (const a of anios) if (esNum(a.acciones)) a.acciones /= k;
        avisos.push(`Las acciones de las cuentas anuales (${Math.round(accAnual / 1e6)} M) no son las que cotizan (${Math.round(acciones / 1e6)} M; ADR u otra clase): se dividen entre ${Math.round(k * 100) / 100}.`);
      }
    }

    // --- Dividendos pagados por acción, por año natural del pago (10 años) ---
    const pagos = Object.values(chart?.events?.dividends || {})
      .map((d) => ({ fecha: new Date(d.date * 1000).toISOString().slice(0, 10), dpa: d.amount }))
      .sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const dividendosPagos = pagos;
    if (pagos.length) fuente('Dividendos pagados por acción', 'Yahoo Finance', ultimo(pagos).fecha);

    // --- Consenso, sorpresas y calendario ---
    const trend = resumen.earningsTrend?.trend || [];
    const periodo = (p) => {
      const t = trend.find((x) => x.period === p);
      if (!t) return null;
      return {
        fin: t.endDate || null,
        bpa: conv(raw(t.earningsEstimate?.avg)), // en la divisa de los informes, como las ventas
        ventas: conv(raw(t.revenueEstimate?.avg)),
        crecimiento: raw(t.growth),
        analistas: raw(t.earningsEstimate?.numberOfAnalysts),
        // BPA real del ejercicio anterior en la base del consenso (normalmente «ajustado»)
        bpaAnterior: conv(raw(t.earningsEstimate?.yearAgoEps)),
      };
    };
    const consenso = { anioActual: periodo('0y'), siguiente: periodo('+1y'), crec5: periodo('+5y')?.crecimiento ?? null };
    if (consenso.anioActual) fuente('Consenso de analistas (año en curso y siguiente)', 'Yahoo Finance');
    const sorpresas = (resumen.earningsHistory?.history || [])
      .map((h) => ({
        trimestre: h.quarter?.fmt || null,
        real: raw(h.epsActual),
        estimado: raw(h.epsEstimate),
        sorpresa: esNum(raw(h.surprisePercent)) ? raw(h.surprisePercent) * 100 : null,
      }))
      .filter((s) => s.trimestre && esNum(s.real) && esNum(s.estimado));
    if (sorpresas.length) fuente(`Sorpresas del BPA (${sorpresas.length} trimestres)`, 'Yahoo Finance', ultimo(sorpresas).trimestre);
    const cal = resumen.calendarEvents || {};
    const proximos = cal.earnings?.earningsDate?.[0]?.fmt || null;

    const salida = {
      symbol,
      moneda,
      monedaInformes,
      fx,
      fecha: hoy,
      nombre: resumen.price?.longName || resumen.price?.shortName || symbol,
      precio: raw(resumen.price?.regularMarketPrice),
      sector: resumen.assetProfile?.sector || null,
      industria: resumen.assetProfile?.industry || null,
      acciones,
      accionesFuente,
      ttm,
      balance,
      anios,
      ebit10,
      ventas10,
      dividendo: {
        anual: raw(resumen.summaryDetail?.dividendRate),
        fechaEx: cal.exDividendDate?.fmt || resumen.summaryDetail?.exDividendDate?.fmt || null,
        pagos: dividendosPagos,
      },
      consenso,
      sorpresas,
      ultimoEjercicio: resumen.defaultKeyStatistics?.lastFiscalYearEnd?.fmt || null,
      ultimoTrimestre: resumen.defaultKeyStatistics?.mostRecentQuarter?.fmt || null,
      proximosResultados: proximos,
      splits,
      fuentes,
      avisos,
    };
    if (debug === '1') salida.debug = { yahooSymbol: sym, tipos: Object.keys(series) };
    res.setHeader('Cache-Control', debug === '1' ? 'no-store' : 's-maxage=21600');
    return res.status(200).json(salida);
  } catch (e) {
    return res.status(200).json({ symbol, error: e.message, avisos });
  }
}
