import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listarValoraciones, guardarValoracion, obtenerDatosValoracion, obtenerHistoricoMultiplo } from '../lib/api';
import { useSort } from '../lib/useSort';
import { fmtCotizacion, fmtNumber, fmtDate, fmtHora } from '../lib/format';
import { exchangeIdOf, exchangeById } from '../lib/exchanges';
import BuscadorValoraciones from './BuscadorValoraciones';
import { serieMultiplo, estadisticas } from '../lib/historicoMultiplo';
import { SOLO_LECTURA } from '../lib/modo';
import {
  filaValoracion, calcularEscenarios, valoracionCompleta, ESCENARIOS, factorFiabilidad,
  valoracionAutomatica, hayQueRecalcular, REGLAS_VERSION, medianaPERAnual,
} from '../lib/valoraciones';
import FichaHistoricoMultiplo from './FichaHistoricoMultiplo';
import { FichaResultados } from './FichaFinanzas';

// JJ Valoraciones: valor intrínseco por múltiplos de las empresas de Cartera y
// Seguimiento. Los cálculos están en src/lib/valoraciones/; aquí solo se pintan.
// La valoración automática se calcula en el navegador con /api/valoracion-datos y
// la mediana del PER de /api/historico-multiplo, y se guarda en Firestore
// (valoraciones/{titular}/tickers/{ticker}). La cotización nunca se guarda.
// Si faltan datos, la empresa sale «sin valorar» con el motivo: nunca se inventan cifras.

const mercadoDe = (exchangeId) => (exchangeId === 'us' ? 'us' : exchangeId || 'otro');

// Mediana del PER de 5 años (o null si no hay historial suficiente)
// Sin BPA en el histórico (Europa): precios diarios / BPA anual de los ejercicios de `datos`.
async function medianaPER5(symbol, moneda, mercado, datosPromesa, hoy) {
  try {
    const h = await obtenerHistoricoMultiplo(symbol, moneda, mercado);
    const st = estadisticas(serieMultiplo(h.precios, h.bpa));
    if (st?.mediana5 != null) return { mediana: st.mediana5, fuente: null };
    const datos = await datosPromesa;
    const r = medianaPERAnual(h.precios, datos?.anios, hoy);
    return r ? { mediana: r.mediana, fuente: `precios diarios / BPA anual desde ${r.desde}` } : { mediana: null, fuente: null };
  } catch {
    return { mediana: null, fuente: null };
  }
}

// Descarga los datos, calcula y devuelve el documento que se guarda
// (con la cotización de esos datos, para las empresas de fuera del universo)
async function valorarConDatos(u, hoy) {
  const mercado = mercadoDe(u.exchangeId);
  const datosPromesa = obtenerDatosValoracion(u.symbol, u.moneda, mercado);
  const [datos, med] = await Promise.all([datosPromesa, medianaPER5(u.symbol, u.moneda, mercado, datosPromesa, hoy)]);
  const r = valoracionAutomatica(datos, { medianaPER5: med.mediana, medianaFuente: med.fuente, hoy });
  const doc = r.valorada
    ? r.valoracion
    : { symbol: u.symbol, automatica: true, version: REGLAS_VERSION, fecha: hoy, sinValorar: r.motivo, avisos: r.avisos || [] };
  return { doc, precio: datos?.precio ?? null };
}
const valorarAhora = (u, hoy) => valorarConDatos(u, hoy).then((r) => r.doc);

const NOMBRE_ESC = { base: 'Base', pesimista: 'Pesimista', optimista: 'Optimista', ponderado: 'Ponderado' };
const VEREDICTO = { INF: 'Infravalorada', JUS: 'Justa', SOB: 'Sobrevalorada' };
const MARGEN_KEY = 'jjv_margen';

const hoyISO = () => new Date().toISOString().slice(0, 10);
const pct = (x, d = 1) => (x == null || isNaN(x) ? '—' : `${fmtNumber(x * 100, d)} %`);
const veces = (x) => (x == null || isNaN(x) ? '—' : `${fmtNumber(x, 1)}x`);
const claseCagr = (c) => (c == null ? '' : c > 0.15 ? 'jjv-bien' : c >= 0.07 ? 'jjv-medio' : 'jjv-mal');
const claseMargen = (m) => (m == null ? '' : m >= 0.1 ? 'jjv-bien' : m <= -0.1 ? 'jjv-mal' : '');

// Capitalización: las cifras de empresa se guardan en millones
function fmtCap(m, moneda) {
  if (m == null) return '—';
  const tam = m >= 200000 ? 'Mega' : m >= 10000 ? 'Large' : m >= 2000 ? 'Mid' : m >= 300 ? 'Small' : 'Micro';
  const cifra = m >= 1e6 ? `${fmtNumber(m / 1e6, 2)} B` : m >= 1000 ? `${fmtNumber(m / 1000, 1)} mil M` : `${fmtNumber(m, 0)} M`;
  return `${cifra} ${moneda || ''} · ${tam}`.trim();
}

function Veredicto({ f }) {
  if (!f.veredicto) return <span className="jjv-tenue">—</span>;
  return (
    <span className={`jjv-veredicto jjv-v-${f.veredicto}`}>
      {VEREDICTO[f.veredicto]}
      {f.conTuMargen && <span className="jjv-check" title="Cumple el margen que pides"> ✓</span>}
    </span>
  );
}

// Barra: dónde está la cotización frente al valor intrínseco. Escala de 0,5 a 1,5 veces el
// valor, con cuatro zonas: verde oscuro hasta tu precio máximo de compra, verde claro hasta
// un 10 % por debajo del valor, amarillo (precio justo, ±10 %) y rojo (más de un 10 % por
// encima). La raya es el valor intrínseco y el punto, la cotización.
const ESCALA_MIN = 0.5;
const ESCALA_MAX = 1.5;
function Barra({ precio, f, moneda, grande = false }) {
  if (precio == null || !(f.vi > 0)) return <span className="jjv-tenue">—</span>;
  const pos = (valor) => Math.max(0, Math.min(100, ((valor / f.vi - ESCALA_MIN) / (ESCALA_MAX - ESCALA_MIN)) * 100));
  const zonas = [
    ['jjv-z1', 0, pos(f.precioMax)],
    ['jjv-z2', pos(f.precioMax), pos(f.vi * 0.9)],
    ['jjv-z3', pos(f.vi * 0.9), pos(f.vi * 1.1)],
    ['jjv-z4', pos(f.vi * 1.1), 100],
  ];
  const fuera = precio < f.vi * ESCALA_MIN ? ' (fuera de escala, por debajo)' : precio > f.vi * ESCALA_MAX ? ' (fuera de escala, por encima)' : '';
  return (
    <div className={`jjv-barra${grande ? ' jjv-barra-grande' : ''}`} role="img"
      aria-label={`Cotización ${fmtCotizacion(precio, moneda)}${fuera}; precio máximo ${fmtCotizacion(f.precioMax, moneda)}; valor ${fmtCotizacion(f.vi, moneda)}`}
      title={`Cotización ${fmtCotizacion(precio, moneda)}${fuera} · precio máximo ${fmtCotizacion(f.precioMax, moneda)} · valor ${fmtCotizacion(f.vi, moneda)}`}>
      <div className="jjv-barra-pista">
        {zonas.map(([c, a, b]) => b > a && <div key={c} className={`jjv-barra-zona ${c}`} style={{ left: `${a}%`, width: `${b - a}%` }} />)}
        <div className="jjv-barra-vi" style={{ left: `${pos(f.vi)}%` }} />
        <div className="jjv-barra-precio" style={{ left: `${pos(precio)}%` }} />
      </div>
      {grande && (
        <div className={`jjv-barra-etiquetas${pos(f.vi) - pos(f.precioMax) < 35 ? ' jjv-cerca' : ''}`}>
          {pos(f.precioMax) > 0 && <span className="jjv-et-max" style={{ left: `${pos(f.precioMax)}%` }}>Precio máx. de compra<b>{fmtCotizacion(f.precioMax, moneda)}</b></span>}
          <span style={{ left: `${pos(f.vi)}%` }}>Valor intrínseco<b>{fmtCotizacion(f.vi, moneda)}</b></span>
        </div>
      )}
      {grande && fuera && <p className="hint">La cotización ({fmtCotizacion(precio, moneda)}) se sale de la escala, que va de 0,5 a 1,5 veces el valor intrínseco.</p>}
    </div>
  );
}

function Rango52({ q, moneda }) {
  if (q?.week52Low == null || q?.week52High == null) return <span className="jjv-tenue">—</span>;
  return (
    <span className="jjv-52">
      {fmtCotizacion(q.week52Low, moneda)} –<br />{fmtCotizacion(q.week52High, moneda)}
    </span>
  );
}

function Fiabilidad({ f }) {
  if (f.fiabilidad == null) return <span className="jjv-tenue">sin datos</span>;
  return <span className={`jjv-fiab jjv-fiab-${f.nivelFiabilidad}`}>{fmtNumber(f.fiabilidad, 0)} · {f.nivelFiabilidad}</span>;
}

// ---------- Tarjetas comunes del Resumen y del Resumen final ----------
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaUTC = (iso) => new Date(`${iso}T00:00:00Z`);
const mesAnio = (d) => `${MES[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
// Etiqueta del ejercicio fiscal: «2026» si es año natural; si no, «feb 26 – ene 27»
function etiquetaEjercicio(cierres, i) {
  const fin = fechaUTC(cierres[i]);
  const ini = i > 0 ? fechaUTC(cierres[i - 1]) : new Date(Date.UTC(fin.getUTCFullYear() - 1, fin.getUTCMonth(), fin.getUTCDate()));
  ini.setUTCDate(ini.getUTCDate() + 1);
  if (ini.getUTCMonth() === 0 && fin.getUTCMonth() === 11 && ini.getUTCFullYear() === fin.getUTCFullYear()) return String(fin.getUTCFullYear());
  return `${mesAnio(ini)} – ${mesAnio(fin)}`;
}
const zonaCagr = (c) => (c > 0.15 ? 'más del 15 % anual' : c >= 0.07 ? 'entre el 7 y el 15 % anual' : 'menos del 7 % anual');
const FRASE_VEREDICTO = {
  INF: ['INFRAVALORADA', 'cotiza más de un 10 % por debajo de su valor intrínseco'],
  JUS: ['PRECIO JUSTO', 'cotiza a menos de un 10 % de su valor intrínseco'],
  SOB: ['SOBREVALORADA', 'cotiza más de un 10 % por encima de su valor intrínseco'],
};

function TarjetasResumen({ v, f, precio, moneda, margenExigido, estadoPrecio }) {
  const ultimo = v.cierres[v.cierres.length - 1];
  const anios = (fechaUTC(ultimo) - fechaUTC(hoyISO())) / (365.25 * 86400000);
  const ppDiv = f.cagr != null && f.cagrSinDiv != null ? (f.cagr - f.cagrSinDiv) * 100 : null;
  return (
    <>
      <div className="jjv-kpis">
        <div className="jjv-kpi">
          <span>Cotización hoy ({moneda})</span>
          <b>{fmtCotizacion(precio, moneda)}</b>
          <small>{estadoPrecio || '—'}</small>
        </div>
        <div className="jjv-kpi">
          <span>Valor intrínseco hoy ({moneda})</span>
          <b>{fmtCotizacion(f.vi, moneda)}</b>
          <small>precio máx. de compra: {fmtCotizacion(f.precioMax, moneda)}</small>
        </div>
        <div className="jjv-kpi">
          <span>Margen de seguridad</span>
          <b className={claseMargen(f.margen)}>{pct(f.margen)}</b>
          <small>pides {pct(margenExigido, 0)}</small>
        </div>
        <div className="jjv-kpi">
          <span>Rentabilidad esperada (CAGR) hasta {mesAnio(fechaUTC(ultimo))}</span>
          <b className={claseCagr(f.cagr)}>{pct(f.cagr)}</b>
          <small>{f.cagr != null ? `${fmtNumber(anios, 1)} años · ${zonaCagr(f.cagr)}${ppDiv != null ? ` · ${fmtNumber(ppDiv, 1)} p.p. por dividendos` : ''}` : 'sin cotización'}</small>
        </div>
      </div>
      {f.veredicto && (
        <div className={`jjv-banda jjv-banda-${f.veredicto}`} role="status">
          <b>{FRASE_VEREDICTO[f.veredicto][0]}:</b> {FRASE_VEREDICTO[f.veredicto][1]}
        </div>
      )}
    </>
  );
}

// ---------- Resumen ----------
function Resumen({ fila, escenario, margenExigido, estadoPrecio, onCerrar }) {
  const { v, f, moneda } = fila;
  const historia = escenario === 'ponderado' ? null : v.historia?.[escenario];
  return (
    <div className="modal-backdrop" onClick={onCerrar}>
      <div className="modal jjv-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Resumen de ${fila.symbol}`}>
        <h3>{fila.symbol} · resumen {NOMBRE_ESC[escenario].toLowerCase()}</h3>
        {historia && <p className="jjv-historia">{historia}</p>}
        <TarjetasResumen v={v} f={f} precio={fila.precio} moneda={moneda} margenExigido={margenExigido} estadoPrecio={estadoPrecio} />
        <div className="jjv-bloque">
          <h4>¿Dónde está el precio?</h4>
          <Barra precio={fila.precio} f={f} moneda={moneda} grande />
        </div>
        <div className="jjv-datos">
          <div><span>PER de salida</span><b>{veces(f.multiplo)}</b></div>
          <div><span>Múltiplos que cuentan</span><b>{f.usados.map((k) => NOMBRE_MULT[k]).join(', ') || '—'}</b></div>
        </div>
        <ModeloAnual v={v} f={f} moneda={moneda} />
        <div className="modal-actions"><button className="btn jjv-boton" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </div>
  );
}

function ModeloAnual({ v, f, moneda }) {
  return (
    <div className="tabla-scroll">
      <table className="tabla-simple">
        <thead><tr><th>Cierre</th><th className="num">BPA</th><th className="num">Valor al cierre</th><th className="num">Dividendo</th></tr></thead>
        <tbody>
          {v.cierres.map((c, i) => (
            <tr key={c}>
              <td>{fmtDate(c)}</td>
              <td className="num">{fmtNumber(f.bpa[i], 2)}</td>
              <td className="num">{fmtCotizacion(f.po[i], moneda)}</td>
              <td className="num">{fmtNumber(f.dpa[i], 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Ficha completa ----------
const PESTANAS = ['Valoración', 'Escenarios', 'Supuestos', 'Estados financieros', 'Múltiplos históricos', 'Seguimiento', 'Fuentes', 'Resumen final'];
const NOMBRE_MULT = { per: 'PER', ev_ebit: 'EV/EBIT', ev_fcf: 'EV/FCF' };
const CLASE_TEXTO = {
  banco: 'Banco o aseguradora: solo cuenta el PER (EV/EBIT y EV/FCF no sirven con su balance).',
  utility: 'Utility regulada: PER 60 % y EV/EBIT 40 %; el EV/FCF no se usa porque la inversión en red hunde su caja, y su deuda alta es la normal del sector.',
  'cíclica': 'Cíclica: el PER se aplica al BPA medio de varios años, no al de un año bueno o malo.',
};

// Parte la regla del múltiplo justo en pasos: por «; » y antes de «Sin datos», sin cortar dentro de paréntesis.
function pasos(texto) {
  const out = [];
  let nivel = 0;
  let actual = '';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === '(') nivel++;
    if (c === ')') nivel--;
    const corte = nivel === 0 && ((c === ';' && texto[i + 1] === ' ') || (c === '.' && texto.startsWith(' Sin datos', i + 1)));
    if (corte) { out.push(actual.trim()); actual = ''; i++; continue; }
    actual += c;
  }
  if (actual.trim()) out.push(actual.trim());
  return out;
}

// Resumen final: lo que hay que saber para decidir, en una pantalla, y por qué sale así.
function ResumenFinal({ fila, escenario, precio, margenExigido, estadoPrecio }) {
  const { v, moneda } = fila;
  const hoy = hoyISO();
  const f = filaValoracion(v, { precio, hoy, margenExigido, escenario });
  const propio = escenario === 'ponderado' ? 'base' : escenario;
  const bpaHoy = v.escenarios[propio]?.hoy?.bpa;
  const perHoy = precio > 0 && bpaHoy > 0 ? precio / bpaHoy : null;
  const ultimo = v.cierres.length - 1;
  const enCurso = v.cierres.findIndex((c) => c >= hoy);
  const reglaMJ = v.reglas?.find((r) => /^Múltiplo justo/.test(r.texto))?.texto;
  const conPrecio = precio > 0;
  const filasAnio = [
    ['Valor intrínseco', (i) => fmtCotizacion(f.po[i], moneda)],
    ['Potencial frente a la cotización', (i) => (conPrecio && f.po[i] > 0 ? pct(f.po[i] / precio - 1) : '—'), (i) => (conPrecio && f.po[i] > 0 ? (f.po[i] >= precio ? 'jjv-bien' : 'jjv-mal') : '')],
    ['Margen de seguridad', (i) => (conPrecio && f.po[i] > 0 ? pct(1 - precio / f.po[i]) : '—'), (i) => (conPrecio && f.po[i] > 0 ? claseMargen(1 - precio / f.po[i]) : '')],
    ['Precio máximo de compra', (i) => fmtCotizacion(f.po[i] != null ? f.po[i] * (1 - margenExigido) : null, moneda)],
    ['BPA', (i) => fmtNumber(f.bpa[i], 2)],
    ['Dividendo', (i) => fmtNumber(f.dpa[i], 2)],
  ];
  const porque = [];
  porque.push(`Escenario ${NOMBRE_ESC[escenario].toLowerCase()}${escenario === 'ponderado' ? ' (50 % base, 25 % optimista, 25 % pesimista)' : ''}; valoración automática con datos a ${fmtDate(v.fecha)} y horizonte hasta ${fmtDate(v.cierres[ultimo])}.`);
  if (conPrecio && f.vi > 0) {
    const dif = precio / f.vi - 1;
    porque.push(`La cotización (${fmtCotizacion(precio, moneda)}) está un ${pct(Math.abs(dif))} ${dif > 0 ? 'por encima' : 'por debajo'} del valor intrínseco (${fmtCotizacion(f.vi, moneda)})${f.conTuMargen ? ' y cumple el margen que pides' : ''}.`);
  } else porque.push('Sin cotización no hay margen ni CAGR: solo el valor intrínseco.');
  porque.push(`El valor es la media ponderada de ${f.usados.map((k) => `${NOMBRE_MULT[k]} (${pct(v.pesos[k], 0)})`).join(', ') || '—'}${f.usados.length < 3 ? '; el resto no cuenta (marcado, negativo o a más del 40 % de la mediana)' : ''}.`);
  porque.push(`PER justo del escenario ${veces(f.multiplo)} frente a una mediana de 5 años de ${veces(v.medianaPER5)}${perHoy ? ` y al PER de ${veces(perHoy)} que paga hoy el mercado` : ''}.`);
  if (f.bpa?.[0] != null && f.bpa?.[ultimo] != null) porque.push(`BPA de ${fmtNumber(f.bpa[0], 2)} en ${etiquetaEjercicio(v.cierres, 0)} a ${fmtNumber(f.bpa[ultimo], 2)} en ${etiquetaEjercicio(v.cierres, ultimo)}.`);
  if (f.cagr != null) porque.push(`Comprando hoy, el valor al final (${fmtCotizacion(f.po[ultimo], moneda)}) más los dividendos dan un ${pct(f.cagr)} al año (${pct(f.cagrSinDiv)} sin dividendos).`);
  porque.push(f.fiabilidad != null ? `Fiabilidad del consenso: ${fmtNumber(f.fiabilidad, 0)} (${f.nivelFiabilidad}).` : 'Fiabilidad del consenso: sin datos (Yahoo no da sorpresas del BPA).');
  porque.push(CLASE_TEXTO[v.clase] || 'Empresa normal: múltiplos sobre el beneficio de los últimos 12 meses.');
  if (f.bajaConfianza) porque.push(`Baja confianza: ${f.bajaConfianza}`);
  const pasosMJ = reglaMJ ? pasos(reglaMJ.replace(/^Múltiplo justo:\s*/, '')) : [];
  return (
    <>
      <TarjetasResumen v={v} f={f} precio={precio} moneda={moneda} margenExigido={margenExigido} estadoPrecio={estadoPrecio} />
      <div className="jjv-bloque">
        <h4>¿Cómo de barata está hoy?</h4>
        <Barra precio={precio} f={f} moneda={moneda} grande />
      </div>
      <div className="jjv-bloque">
        <h4>Valor intrínseco al cierre de cada año</h4>
        <div className="tabla-scroll jjv-anios">
          <table className="tabla-simple">
            <thead>
              <tr>
                <th>Ejercicio</th>
                {v.cierres.map((c, i) => (
                  <th key={c} className={`num${i === enCurso ? ' jjv-en-curso' : ''}`}>{etiquetaEjercicio(v.cierres, i)}{i === enCurso ? ' · en curso' : ''}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filasAnio.map(([nombre, valor, clase]) => (
                <tr key={nombre}>
                  <th scope="row">{nombre}</th>
                  {v.cierres.map((c, i) => <td key={c} className={`num ${clase ? clase(i) : ''}`}>{valor(i)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="jjv-bloque">
        <h4>Por qué sale este resultado</h4>
        <ul className="jjv-porque">
          {porque.map((t, i) => <li key={i}>{t}</li>)}
          {pasosMJ.length > 0 && (
            <li>Múltiplo justo, paso a paso:
              <ol>{pasosMJ.map((t, i) => <li key={i}>{t}</li>)}</ol>
            </li>
          )}
        </ul>
      </div>
    </>
  );
}

// Origen del método: de dónde viene y en qué se diferencia (resumen con palabras propias)
const URL_ARTICULO = 'https://aleinversor.substack.com/p/valoraciones-en-tiempo-real';
const URL_HERRAMIENTA = 'https://aleinversor.com/valoraciones/';
function OrigenMetodo({ onCerrar }) {
  return (
    <div className="modal-backdrop" onClick={onCerrar}>
      <div className="modal jjv-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Origen del método">
        <h3>Origen del método</h3>
        <p className="jjv-nota">
          JJ Valoraciones se inspira en «Valoraciones en tiempo real», de Ale Inversor (publicado el 6 de diciembre de 2026).
          Esto es un resumen propio; el artículo y sus imágenes son de su autor.
        </p>
        <h4>La idea, en pocas líneas</h4>
        <ul className="jjv-porque">
          <li><b>Una fila por empresa</b> con veredicto, valor intrínseco, margen de seguridad y rentabilidad esperada, recalculados con la cotización del momento.</li>
          <li><b>Tres escenarios y uno ponderado</b> (base, pesimista, optimista y 50/25/25). El que manda es el base.</li>
          <li><b>Múltiplo justo</b> por empresa: PER, EV/EBIT y EV/FCF con pesos; el que se aleja mucho de los demás no cuenta.</li>
          <li><b>Valor intrínseco</b> = múltiplo justo × lo ganado en los últimos 12 meses, sin extraordinarios.</li>
          <li><b>Precio máximo de compra</b> = valor × (1 − el margen que pides); por defecto, 25 %.</li>
          <li><b>Fiabilidad del consenso</b>: una nota de 0 a 100 según lo que aciertan los analistas con esa empresa.</li>
          <li><b>CAGR a unos 5 años con dividendos</b>, con semáforo: verde por encima del 15 %, amarillo del 7 al 15 %, rojo por debajo.</li>
          <li><b>Tipo de empresa</b>: a una cíclica se le aplica el múltiplo sobre un beneficio normalizado.</li>
        </ul>
        <h4>En qué se diferencia JJ Valoraciones</h4>
        <ul className="jjv-porque">
          <li>Usa datos gratuitos (Yahoo Finance y SEC EDGAR), no las guías de cada empresa.</li>
          <li>La valoración es automática y sale marcada «no revisada»: nadie la ha repasado empresa a empresa.</li>
          <li>Valora tu universo (Cartera y Seguimiento) y, con el buscador, cualquier empresa del mercado.</li>
          <li>Las reglas que faltaban (bancos, utilities, cíclicas, casos raros) están escritas en la pestaña Supuestos de cada ficha.</li>
        </ul>
        <p className="jjv-nota">
          Artículo: <a href={URL_ARTICULO} target="_blank" rel="noopener noreferrer">Valoraciones en tiempo real (Substack)</a> ·
          Herramienta: <a href={URL_HERRAMIENTA} target="_blank" rel="noopener noreferrer">aleinversor.com/valoraciones</a>
        </p>
        <p className="hint">No es una recomendación de inversión: son estimaciones con datos públicos que pueden tener errores.</p>
        <div className="modal-actions"><button className="btn jjv-boton" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </div>
  );
}

function EstadosFinancieros({ v, moneda }) {
  const e = v.entradas;
  if (!e?.anios?.length) return <p className="hint">Sin estados financieros guardados.</p>;
  const n = (x, d = 0) => fmtNumber(x, d);
  const dpa = (fin) => e.dpa?.find((x) => x.fin === fin)?.dpa;
  return (
    <>
      <p className="hint">Millones de {moneda}, sin extraordinarios. Fuente: Yahoo Finance (acciones: {e.acciones?.fuente || '—'}).</p>
      <div className="tabla-scroll">
        <table className="tabla-simple">
          <thead><tr><th>Ejercicio</th><th className="num">Ventas</th><th className="num">EBIT</th><th className="num">Beneficio</th><th className="num">BPA</th><th className="num">FCF</th><th className="num">Deuda neta</th><th className="num">Dividendo</th></tr></thead>
          <tbody>
            {e.anios.map((a) => (
              <tr key={a.fin}>
                <td>{fmtDate(a.fin)}</td>
                <td className="num">{n(a.ventas)}</td>
                <td className="num">{n(a.ebitSin)}</td>
                <td className="num">{n(a.beneficioSin)}</td>
                <td className="num">{n(a.bpa, 2)}</td>
                <td className="num">{n(a.fcf)}</td>
                <td className="num">{n(a.deudaNeta)}</td>
                <td className="num">{dpa(a.fin) != null ? n(dpa(a.fin), 2) : '—'}</td>
              </tr>
            ))}
            {e.ttm && (
              <tr className="jjv-fila-activa">
                <td>12 meses a {fmtDate(e.ttm.fin)}</td>
                <td className="num">{n(e.ttm.ventas)}</td>
                <td className="num">{n(e.ttm.ebitSin)}</td>
                <td className="num">—</td>
                <td className="num">{n(e.ttm.bpa, 2)}</td>
                <td className="num" title="FCF* = media de 3 FCF + intereses tras impuestos − SBC">{n(e.ttm.fcfAjustado)}*</td>
                <td className="num">{n(e.balance?.deudaNeta)}</td>
                <td className="num">—</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {e.consenso?.anioActual && (
        <p className="jjv-nota">
          Consenso de Yahoo: BPA {n(e.consenso.anioActual.bpa, 2)} en {e.consenso.anioActual.fin?.slice(0, 4)} y {n(e.consenso.siguiente?.bpa, 2)} en {e.consenso.siguiente?.fin?.slice(0, 4)}
          {' '}(antes del recorte por fiabilidad).
        </p>
      )}
    </>
  );
}

function Ficha({ fila, escenario, precio, margenExigido, estadoPrecio, onCerrar, onActualizar, actualizando, onOrigen }) {
  const { v, moneda } = fila;
  const [pestana, setPestana] = useState(PESTANAS[0]);
  const escs = useMemo(() => calcularEscenarios(v), [v]);
  const propio = escenario === 'ponderado' ? 'base' : escenario;
  const e = escs[propio];
  const hoy = hoyISO();
  const nombres = { per: 'PER', ev_ebit: 'EV/EBIT', ev_fcf: 'EV/FCF' };
  const fiab = v.fiabilidad?.nota != null ? factorFiabilidad(v.fiabilidad.nota) : null;
  return (
    <div className="modal-backdrop" onClick={onCerrar}>
      <div className="modal jjv-modal jjv-ficha" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label={`Ficha de ${fila.symbol}`}>
        <h3>{fila.symbol} · {fila.nombre}</h3>
        {v.automatica && (
          <p className="jjv-aviso-auto">
            Automática · no revisada · calculada el {fmtDate(v.fecha)}.{' '}
            <button className="btn jjv-boton" onClick={onActualizar} disabled={actualizando || SOLO_LECTURA}>
              {actualizando ? 'Actualizando…' : 'Actualizar valoración'}
            </button>
          </p>
        )}
        {fila.f?.bajaConfianza && <p className="jjv-aviso-auto jjv-baja">Valoración de baja confianza. {fila.f.bajaConfianza}</p>}
        <div className="jjv-seg jjv-pestanas" role="tablist">
          {PESTANAS.map((p) => (
            <button key={p} role="tab" aria-selected={pestana === p} className={pestana === p ? 'active' : ''} onClick={() => setPestana(p)}>{p}</button>
          ))}
        </div>

        {pestana === 'Valoración' && (
          <>
            {escenario === 'ponderado' && <p className="hint">El detalle por múltiplo es el del escenario base.</p>}
            <div className="tabla-scroll">
              <table className="tabla-simple">
                <thead><tr><th>Múltiplo</th><th className="num">Veces</th><th className="num">Valor por acción</th><th className="num">Peso</th><th>¿Cuenta?</th></tr></thead>
                <tbody>
                  {['per', 'ev_ebit', 'ev_fcf'].map((k) => (
                    <tr key={k}>
                      <td>{nombres[k]}</td>
                      <td className="num">{veces(e.mult[k])}</td>
                      <td className="num">{fmtCotizacion(e.valoresHoy[k], moneda)}</td>
                      <td className="num">{pct(v.pesos[k], 0)}</td>
                      <td>{e.usados.includes(k) ? 'Sí' : e.valoresHoy[k] == null ? 'No (no se calcula)' : !(e.valoresHoy[k] > 0) ? 'No (negativo o cero)' : v.usar?.[k] === false ? 'No (marcado)' : 'No (se aleja >40 % o algún año negativo)'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="jjv-nota">Valor intrínseco hoy: <b>{fmtCotizacion(e.viHoy, moneda)}</b>. Media ponderada de los múltiplos que cuentan, sin descontar.</p>
            <ModeloAnual v={v} f={{ bpa: e.bpa, po: e.po, dpa: e.dpa }} moneda={moneda} />
          </>
        )}

        {pestana === 'Escenarios' && (
          <div className="tabla-scroll">
            <table className="tabla-simple">
              <thead><tr><th>Escenario</th><th className="num">PER</th><th className="num">Valor hoy</th><th className="num">Margen</th><th className="num">CAGR</th></tr></thead>
              <tbody>
                {ESCENARIOS.map((k) => {
                  const f = filaValoracion(v, { precio, hoy, margenExigido, escenario: k });
                  return (
                    <tr key={k} className={k === escenario ? 'jjv-fila-activa' : ''}>
                      <td>{NOMBRE_ESC[k]}{k === 'ponderado' ? ' (50/25/25)' : ''}</td>
                      <td className="num">{veces(f.multiplo)}</td>
                      <td className="num">{fmtCotizacion(f.vi, moneda)}</td>
                      <td className={`num ${claseMargen(f.margen)}`}>{pct(f.margen)}</td>
                      <td className={`num ${claseCagr(f.cagr)}`}>{pct(f.cagr)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pestana === 'Supuestos' && (
          <div className="jjv-datos">
            <div><span>Pesos PER / EV-EBIT / EV-FCF</span><b>{pct(v.pesos.per, 0)} / {pct(v.pesos.ev_ebit, 0)} / {pct(v.pesos.ev_fcf, 0)}</b></div>
            <div><span>Mediana del PER a 5 años</span><b>{veces(v.medianaPER5)}</b></div>
            <div><span>Fiabilidad del consenso</span><b>{fiab ? `${fmtNumber(v.fiabilidad.nota, 0)} · ${fiab.nivel} · recorte ${pct(1 - (v.fiabilidad.factor ?? fiab.factor), 0)}${v.fiabilidad.limitados ? ' · datos limitados' : ''}` : `sin datos (Yahoo no da sorpresas del BPA) · recorte ${pct(1 - (v.fiabilidad?.factor ?? 1), 0)}`}</b></div>
            <div><span>Datos a fecha</span><b>{fmtDate(v.fecha)}</b></div>
            {v.clase && <div><span>Clase</span><b>{v.clase}</b></div>}
            {v.reglas?.length > 0 && (
              <div className="jjv-reglas">
                <span>Reglas aplicadas</span>
                <ol>{v.reglas.map((r, i) => <li key={i}>{r.texto} <i className="jjv-tenue">({r.fuente})</i></li>)}</ol>
              </div>
            )}
            {v.avisos?.length > 0 && (
              <div className="jjv-reglas"><span>Avisos de los datos</span><ul>{v.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul></div>
            )}
          </div>
        )}

        {pestana === 'Estados financieros' && <EstadosFinancieros v={v} moneda={moneda} />}
        {pestana === 'Múltiplos históricos' && (
          <FichaHistoricoMultiplo symbol={fila.symbol} currency={moneda} exchangeId={fila.exchangeId} perfil={fila.perfil} objetivo={null} />
        )}
        {pestana === 'Seguimiento' && (
          <>
            <p className="hint">Resultados trimestrales frente a lo que esperaban los analistas (Yahoo Finance).</p>
            <FichaResultados symbol={fila.symbol} currency={moneda} />
          </>
        )}

        {pestana === 'Resumen final' && (
          <ResumenFinal fila={fila} escenario={escenario} precio={precio} margenExigido={margenExigido} estadoPrecio={estadoPrecio} />
        )}

        {pestana === 'Fuentes' && (
          v.fuentes?.length ? (
            <ul className="jjv-fuentes">
              {v.fuentes.map((x, i) => <li key={i}><b>{x.dato}</b>: {x.fuente} ({fmtDate(x.fecha)})</li>)}
            </ul>
          ) : <p className="hint">Sin fuentes guardadas.</p>
        )}

        <div className="modal-actions">
          {onOrigen && <button className="btn jjv-boton jjv-enlace" onClick={onOrigen}>Origen del método</button>}
          <button className="btn jjv-boton" onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Pantalla ----------
export default function JJValoraciones({ owner, openLots, watchlist, prices, perfiles = {}, onRefrescarPrecios, onAnadirSeguimiento, ultimaActualizacion = null, fallaPrecios = null }) {
  const [valoraciones, setValoraciones] = useState(null);
  const [error, setError] = useState(null);
  const [escenario, setEscenario] = useState('base');
  const [margenTexto, setMargenTexto] = useState(() => localStorage.getItem(MARGEN_KEY) || '25');
  const [abierto, setAbierto] = useState(null); // { tipo: 'resumen' | 'ficha', symbol }
  const [enCurso, setEnCurso] = useState({}); // { symbol: true } mientras se valora
  const [fallos, setFallos] = useState({}); // { symbol: mensaje } si falló la descarga
  const [progreso, setProgreso] = useState(null); // { hechas, total }
  // Empresa elegida en el buscador: { symbol } si es de tu universo; si es de fuera,
  // { symbol, externa: { u, doc, precio, cargando, error } } (valoración rápida que no se guarda)
  const [elegida, setElegida] = useState(null);
  const [origen, setOrigen] = useState(false); // ventana «Origen del método»

  useEffect(() => {
    setValoraciones(null);
    listarValoraciones(owner).then(setValoraciones).catch(() => {
      setError('No se pudieron leer las valoraciones guardadas.');
      setValoraciones({});
    });
  }, [owner]);

  const margenExigido = Math.min(Math.max(parseFloat(String(margenTexto).replace(',', '.')) || 0, 0), 90) / 100;
  function cambiarMargen(texto) {
    setMargenTexto(texto);
    localStorage.setItem(MARGEN_KEY, texto);
  }

  // Universo: acciones de Cartera y Seguimiento, una vez cada una
  const universo = useMemo(() => {
    const m = new Map();
    [...openLots, ...watchlist].forEach((x) => {
      if (!m.has(x.symbol)) {
        m.set(x.symbol, { symbol: x.symbol, nombre: x.name || x.symbol, moneda: x.currency || 'EUR', exchangeId: exchangeIdOf(x), perfil: perfiles[x.symbol] || null });
      }
    });
    return [...m.values()];
  }, [openLots, watchlist, perfiles]);

  // Valora una empresa y guarda el resultado (en la copia de solo lectura, solo en pantalla)
  const valorar = useCallback(async (u) => {
    setEnCurso((e) => ({ ...e, [u.symbol]: true }));
    try {
      const doc = await valorarAhora(u, hoyISO());
      setValoraciones((prev) => ({ ...prev, [u.symbol]: doc }));
      setFallos(({ [u.symbol]: _, ...resto }) => resto);
      if (!SOLO_LECTURA) await guardarValoracion(owner, u.symbol, doc).catch(() => setError('No se pudo guardar alguna valoración en Firestore.'));
    } catch (e) {
      setFallos((f) => ({ ...f, [u.symbol]: e.message }));
    } finally {
      setEnCurso(({ [u.symbol]: _, ...resto }) => resto);
    }
  }, [owner]);

  // Al abrir: valora las que faltan o están caducadas, de dos en dos.
  // La cola sigue aunque cambie la lista de valoraciones; se para al salir de la pantalla.
  const montado = useRef(true);
  useEffect(() => () => { montado.current = false; }, []);
  const lanzado = useRef('');
  useEffect(() => {
    if (!valoraciones || !universo.length) return;
    const clave = `${owner}|${universo.map((u) => u.symbol).join(',')}`;
    if (lanzado.current === clave) return;
    lanzado.current = clave;
    const pendientes = universo.filter((u) => hayQueRecalcular(valoraciones[u.symbol], hoyISO()));
    if (!pendientes.length) return;
    const vivo = () => montado.current && lanzado.current === clave;
    let hechas = 0;
    setProgreso({ hechas, total: pendientes.length });
    const cola = [...pendientes];
    const trabajador = async () => {
      while (vivo() && cola.length) {
        await valorar(cola.shift());
        hechas += 1;
        if (vivo()) setProgreso({ hechas, total: pendientes.length });
      }
    };
    Promise.all([trabajador(), trabajador()]).then(() => vivo() && setProgreso(null));
  }, [valoraciones, universo, owner, valorar]);

  // Cotización cada 60 s mientras alguna bolsa de la lista está abierta y la pantalla se ve
  useEffect(() => {
    if (!onRefrescarPrecios) return undefined;
    const id = setInterval(() => {
      const ahora = Date.now() / 1000;
      const abierta = Object.values(prices).some((q) => q?.spark && ahora >= q.spark.start && ahora <= q.spark.end + 60);
      if (abierta && document.visibilityState === 'visible') onRefrescarPrecios();
    }, 60000);
    return () => clearInterval(id);
  }, [prices, onRefrescarPrecios]);

  const hoy = hoyISO();
  const filas = useMemo(
    () => universo.map((u) => {
      const v = valoraciones?.[u.symbol];
      const q = prices[u.symbol];
      const precio = q?.price ?? null;
      const f = filaValoracion(v, { precio, hoy, margenExigido, escenario });
      return { ...u, v, q, precio, f, empresa: u.symbol, margen: f.margen, cagr: f.cagr, capitalizacion: f.capitalizacion };
    }),
    [universo, valoraciones, prices, hoy, margenExigido, escenario]
  );
  const { toggleSort, sortedRows, arrow } = useSort(filas, 'margen', 'desc');
  const valoradas = filas.filter((x) => x.f.valorada).length;
  const textoSinValorar = (x) =>
    enCurso[x.symbol] ? 'Valorando…'
      : fallos[x.symbol] ? `Sin valorar · no se pudieron descargar los datos (${fallos[x.symbol]})`
        : x.v?.sinValorar ? `Sin valorar · ${x.v.sinValorar}`
          : 'Sin valorar · pendiente';
  // Valoración rápida de una empresa de fuera del universo: no se guarda en Firestore
  async function valorarExterna(u) {
    setElegida({ symbol: u.symbol, externa: { u, cargando: true } });
    try {
      const { doc, precio } = await valorarConDatos(u, hoyISO());
      setElegida((e) => (e?.symbol === u.symbol ? { symbol: u.symbol, externa: { u, doc, precio, cargando: false } } : e));
    } catch (err) {
      setElegida((e) => (e?.symbol === u.symbol ? { symbol: u.symbol, externa: { u, cargando: false, error: err.message } } : e));
    }
  }
  const abrirMercado = (r) =>
    valorarExterna({ symbol: r.symbol, nombre: r.name || r.symbol, moneda: exchangeById(r.exchangeId).currency, exchangeId: r.exchangeId, perfil: null });
  // Si ya se añadió a Seguimiento, pasa a ser del universo (y se valora y guarda como las demás)
  const elegidaEnUniverso = elegida ? filas.find((x) => x.symbol === elegida.symbol) : null;
  const ext = elegidaEnUniverso ? null : elegida?.externa;
  const filaExterna = useMemo(() => {
    if (!ext?.doc) return null;
    const f = filaValoracion(ext.doc, { precio: ext.precio, hoy, margenExigido, escenario });
    return { ...ext.u, v: ext.doc, q: null, precio: ext.precio, f, empresa: ext.u.symbol, externa: true };
  }, [ext, hoy, margenExigido, escenario]);
  const filaElegida = elegidaEnUniverso || (ext ? filaExterna : null);
  // C7/C8: de cuándo es la cotización y si la última actualización falló (se queda el último precio)
  const horaPrecios = ultimaActualizacion ? `${fmtHora(ultimaActualizacion)} del ${fmtDate(ultimaActualizacion)}` : null;
  const sinActualizar = fallaPrecios?.todos ? universo.map((u) => u.symbol) : universo.map((u) => u.symbol).filter((s) => fallaPrecios?.simbolos?.includes(s));
  const avisoPrecios = !fallaPrecios || !sinActualizar.length ? null
    : fallaPrecios.todos
      ? horaPrecios
        ? `No se pudo actualizar la cotización: se muestra el último precio, de las ${horaPrecios}.`
        : 'No se pudo descargar la cotización: sin precio no hay margen ni CAGR.'
      : `Sin cotización nueva para ${sinActualizar.join(', ')}: se muestra la última que llegó${horaPrecios ? ` (antes de las ${fmtHora(ultimaActualizacion)})` : ''}.`;
  const estadoPrecio = (x) => {
    if (x.externa) return 'precio de la descarga de datos';
    if (x.precio == null) return 'sin cotización';
    const t = x.q?.marketTime ? new Date(x.q.marketTime * 1000) : ultimaActualizacion;
    if (sinActualizar.includes(x.symbol)) return `sin conexión: último precio${t ? ` del ${fmtDate(t)} a las ${fmtHora(t)}` : ''}`;
    const ahora = Date.now() / 1000;
    const abierta = !x.q?.spark || (ahora >= x.q.spark.start && ahora <= x.q.spark.end + 60);
    return abierta ? `en vivo${t ? ` · ${fmtHora(t)}` : ''}` : `mercado cerrado: cierre del ${fmtDate(t)}`;
  };
  const filaAbierta = abierto && (filas.find((x) => x.symbol === abierto.symbol) || (filaExterna?.symbol === abierto.symbol ? filaExterna : null));

  const Botones = ({ x }) => (
    <span className="jjv-botones">
      <button className="btn jjv-boton" disabled={!x.f.valorada} onClick={() => setAbierto({ tipo: 'resumen', symbol: x.symbol })}>Resumen</button>
      <button className="btn jjv-boton" disabled={!x.f.valorada} aria-label={`Ficha completa de ${x.symbol}`} onClick={() => setAbierto({ tipo: 'ficha', symbol: x.symbol })}>+</button>
    </span>
  );

  return (
    <div className="jjv">
      <div className="page-head">
        <div>
          <h1 className="page-title">JJ Valoraciones <button className="btn jjv-boton jjv-origen" onClick={() => setOrigen(true)} aria-label="Origen del método">i Origen</button></h1>
          <p className="page-sub">
            Valor intrínseco por múltiplos de tus acciones de Cartera y Seguimiento.
            {valoraciones && ` ${valoradas} de ${filas.length} valoradas.`}
            {progreso && ` Valorando ${progreso.hechas} de ${progreso.total}…`}
          </p>
          <p className="page-sub jjv-hora">Cotizaciones {horaPrecios ? <>actualizadas a las <b>{horaPrecios}</b>.</> : fallaPrecios?.todos ? 'sin descargar.' : 'cargando…'}</p>
        </div>
      </div>

      <BuscadorValoraciones universo={universo} onAbrirUniverso={(u) => setElegida({ symbol: u.symbol })} onAbrirMercado={abrirMercado} />

      {elegida && (
        <div className="card jjv-elegida" aria-live="polite">
          <div className="card-top">
            <div className="jjv-min0">
              <b>{elegida.symbol}</b>
              <span className="cell-sub jjv-nombre">{filaElegida?.nombre || ext?.u?.nombre}</span>
            </div>
            <div className="card-price">{filaElegida ? fmtCotizacion(filaElegida.precio, filaElegida.moneda) : ''}</div>
          </div>
          {ext && <p className="jjv-aviso-auto">Fuera de tu universo · valoración rápida automática · no revisada · no se guarda hasta que la añadas a Seguimiento.</p>}
          {ext?.cargando ? (
            <p className="jjv-sin">Valorando con datos de Yahoo y EDGAR…</p>
          ) : ext?.error ? (
            <p className="jjv-sin">Sin valorar · no se pudieron descargar los datos ({ext.error})</p>
          ) : filaElegida?.f?.valorada ? (
            <>
              <div className="jjv-tarjeta-linea"><Veredicto f={filaElegida.f} /><Fiabilidad f={filaElegida.f} /></div>
              <div className="jjv-tarjeta-datos">
                <div><span>Valor</span><b>{fmtCotizacion(filaElegida.f.vi, filaElegida.moneda)}</b></div>
                <div><span>Margen</span><b className={claseMargen(filaElegida.f.margen)}>{pct(filaElegida.f.margen)}</b></div>
                <div><span>CAGR</span><b className={claseCagr(filaElegida.f.cagr)}>{pct(filaElegida.f.cagr)}</b></div>
                <div><span>Precio máx.</span><b>{fmtCotizacion(filaElegida.f.precioMax, filaElegida.moneda)}</b></div>
                {filaElegida.f.bajaConfianza && <div><span>Confianza</span><b className="jjv-baja">baja</b></div>}
              </div>
            </>
          ) : filaElegida ? (
            <p className="jjv-sin">{ext ? `Sin valorar · ${filaElegida.v?.sinValorar || 'sin datos'}` : textoSinValorar(filaElegida)}</p>
          ) : null}
          <div className="jjv-elegida-acciones">
            {filaElegida?.f?.valorada && <Botones x={filaElegida} />}
            {ext && !ext.cargando && onAnadirSeguimiento && (
              <button className="btn btn-primary jjv-boton" onClick={() => onAnadirSeguimiento({ symbol: ext.u.symbol, name: ext.u.nombre, exchangeId: ext.u.exchangeId, currency: ext.u.moneda })}>
                Añadir a seguimiento
              </button>
            )}
            <button className="btn jjv-boton" onClick={() => setElegida(null)}>Cerrar</button>
          </div>
        </div>
      )}

      <div className="jjv-controles">
        <div className="jjv-seg" role="group" aria-label="Escenario">
          {ESCENARIOS.map((k) => (
            <button key={k} className={escenario === k ? 'active' : ''} aria-pressed={escenario === k} onClick={() => setEscenario(k)}>{NOMBRE_ESC[k]}</button>
          ))}
        </div>
        <label className="jjv-margen">
          Margen que pides
          <input type="text" inputMode="decimal" value={margenTexto} onChange={(e) => cambiarMargen(e.target.value)} aria-label="Margen de seguridad que pides, en %" />
          %
        </label>
      </div>

      {error && <div className="error-box">{error}</div>}
      {avisoPrecios && <div className="jjv-aviso-auto jjv-baja" role="status">{avisoPrecios}</div>}
      {!valoraciones ? (
        <p className="page-sub">Cargando valoraciones…</p>
      ) : filas.length === 0 ? (
        <p className="page-sub">No hay acciones en Cartera ni en Seguimiento.</p>
      ) : (
        <>
          <div className="table-wrap table-scroll table-only-desktop">
            <table className="jjv-tabla">
              <thead>
                <tr>
                  <th>
                    <span className="jjv-ordenable" onClick={() => toggleSort('empresa')}>Empresa{arrow('empresa')}</span>
                    {' · '}
                    <span className="jjv-ordenable" onClick={() => toggleSort('capitalizacion')}>tamaño{arrow('capitalizacion')}</span>
                  </th>
                  <th>Veredicto</th>
                  <th title="Cotización frente al valor intrínseco y al precio máximo">Precio / valor</th>
                  <th className="num jjv-ordenable" onClick={() => toggleSort('margen')}>Margen{arrow('margen')}</th>
                  <th className="num jjv-ordenable" onClick={() => toggleSort('cagr')}>CAGR{arrow('cagr')}</th>
                  <th className="num" title="PER de salida del escenario">Múlt. salida</th>
                  <th className="num">PER fwd</th>
                  <th>Datos a</th>
                  <th className="num">Cotización</th>
                  <th>52 semanas</th>
                  <th>Fiabilidad</th>
                  <th><span className="sr-only">Detalle</span></th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((x) => (
                  <tr key={x.symbol}>
                    <td>
                      <b>{x.symbol}</b>
                      <span className="cell-sub jjv-nombre">{x.nombre}</span>
                      <span className="cell-sub">{fmtCap(x.f.capitalizacion, x.moneda)}</span>
                    </td>
                    {x.f.valorada ? (
                      <>
                        <td><Veredicto f={x.f} /></td>
                        <td><Barra precio={x.precio} f={x.f} moneda={x.moneda} /></td>
                        <td className={`num ${claseMargen(x.f.margen)}`}>{pct(x.f.margen)}<span className="cell-sub">máx. {fmtCotizacion(x.f.precioMax, x.moneda)}</span></td>
                        <td className={`num ${claseCagr(x.f.cagr)}`}>{pct(x.f.cagr)}<span className="cell-sub">sin div. {pct(x.f.cagrSinDiv)}</span></td>
                        <td className="num">{veces(x.f.multiplo)}</td>
                        <td className="num">{veces(x.f.perForward)}{x.v.medianaPER5 != null && <span className="cell-sub">mediana {veces(x.v.medianaPER5)}</span>}</td>
                        <td className="jjv-fecha">{fmtDate(x.f.fecha)}{x.v?.automatica && <span className="cell-sub">automática · no revisada</span>}{x.f.bajaConfianza && <span className="cell-sub jjv-baja" title={x.f.bajaConfianza}>baja confianza</span>}</td>
                      </>
                    ) : (
                      <td colSpan={7} className="jjv-sin">{textoSinValorar(x)}</td>
                    )}
                    <td className="num">{fmtCotizacion(x.precio, x.moneda)}</td>
                    <td><Rango52 q={x.q} moneda={x.moneda} /></td>
                    <td>{x.f.valorada ? <Fiabilidad f={x.f} /> : <span className="jjv-tenue">—</span>}</td>
                    <td><Botones x={x} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-list jjv-tarjetas">
            <div className="jjv-orden">
              Ordenar:
              {[['margen', 'Margen'], ['cagr', 'CAGR'], ['capitalizacion', 'Tamaño'], ['empresa', 'Empresa']].map(([k, t]) => (
                <button key={k} className="btn jjv-boton" onClick={() => toggleSort(k)}>{t}{arrow(k)}</button>
              ))}
            </div>
            {sortedRows.map((x) => (
              <div key={x.symbol} className="card">
                <div className="card-top">
                  <div className="jjv-min0">
                    <b>{x.symbol}</b>
                    <span className="cell-sub jjv-nombre">{x.nombre}</span>
                  </div>
                  <div className="card-price">{fmtCotizacion(x.precio, x.moneda)}</div>
                </div>
                {x.f.valorada ? (
                  <>
                    <div className="jjv-tarjeta-linea"><Veredicto f={x.f} /><Fiabilidad f={x.f} /></div>
                    <Barra precio={x.precio} f={x.f} moneda={x.moneda} />
                    <div className="jjv-tarjeta-datos">
                      <div><span>Valor</span><b>{fmtCotizacion(x.f.vi, x.moneda)}</b></div>
                      <div><span>Margen</span><b className={claseMargen(x.f.margen)}>{pct(x.f.margen)}</b></div>
                      <div><span>CAGR</span><b className={claseCagr(x.f.cagr)}>{pct(x.f.cagr)}</b></div>
                      <div><span>Precio máx.</span><b>{fmtCotizacion(x.f.precioMax, x.moneda)}</b></div>
                      <div><span>PER salida</span><b>{veces(x.f.multiplo)}</b></div>
                      <div><span>Datos a</span><b>{fmtDate(x.f.fecha)}</b></div>
                      {x.f.bajaConfianza && <div><span>Confianza</span><b className="jjv-baja">baja: {x.f.bajaConfianza}</b></div>}
                    </div>
                  </>
                ) : (
                  <p className="jjv-sin">{textoSinValorar(x)}</p>
                )}
                <div className="jjv-tarjeta-linea jjv-tenue">52 semanas: <Rango52 q={x.q} moneda={x.moneda} /></div>
                <div className="card-actions"><Botones x={x} /></div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="hint jjv-pie">
        Veredicto: infravalorada con margen ≥ 10 %, sobrevalorada con margen ≤ −10 %, precio justo entre medias. ✓ = cumple el margen que pides.
        CAGR: rentabilidad anual esperada comprando hoy, cobrando los dividendos y vendiendo al valor del último año (verde &gt; 15 %, ámbar 7-15 %, rojo &lt; 7 %).
      </p>

      {filaAbierta && valoracionCompleta(filaAbierta.v) && abierto.tipo === 'resumen' && (
        <Resumen fila={filaAbierta} escenario={escenario} margenExigido={margenExigido} estadoPrecio={estadoPrecio(filaAbierta)} onCerrar={() => setAbierto(null)} />
      )}
      {filaAbierta && valoracionCompleta(filaAbierta.v) && abierto.tipo === 'ficha' && (
        <Ficha
          fila={filaAbierta}
          escenario={escenario}
          precio={filaAbierta.precio}
          margenExigido={margenExigido}
          estadoPrecio={estadoPrecio(filaAbierta)}
          onOrigen={() => setOrigen(true)}
          onCerrar={() => setAbierto(null)}
          onActualizar={() => (filaAbierta.externa ? valorarExterna(ext.u) : valorar(filaAbierta))}
          actualizando={!!enCurso[filaAbierta.symbol]}
        />
      )}
      {origen && <OrigenMetodo onCerrar={() => setOrigen(false)} />}
    </div>
  );
}
