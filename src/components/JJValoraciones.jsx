import React, { useEffect, useMemo, useState } from 'react';
import { listarValoraciones } from '../lib/api';
import { useSort } from '../lib/useSort';
import { fmtCotizacion, fmtNumber, fmtDate } from '../lib/format';
import { filaValoracion, calcularEscenarios, valoracionCompleta, ESCENARIOS, factorFiabilidad } from '../lib/valoraciones';

// JJ Valoraciones: valor intrínseco por múltiplos de las empresas de Cartera y
// Seguimiento. Los cálculos están en src/lib/valoraciones/; aquí solo se pintan.
// Una empresa sin valoración guardada sale «sin valorar»: nunca se inventan cifras.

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

// Barra: dónde está la cotización frente al precio máximo y al valor intrínseco
function Barra({ precio, f, moneda }) {
  if (precio == null || f.vi == null) return <span className="jjv-tenue">—</span>;
  const tope = Math.max(precio, f.vi) * 1.15;
  const x = (v) => `${Math.max(0, Math.min(100, (v / tope) * 100))}%`;
  return (
    <div className="jjv-barra" title={`Cotización ${fmtCotizacion(precio, moneda)} · precio máximo ${fmtCotizacion(f.precioMax, moneda)} · valor ${fmtCotizacion(f.vi, moneda)}`}>
      <div className="jjv-barra-zona" style={{ width: x(f.precioMax) }} />
      <div className="jjv-barra-vi" style={{ left: x(f.vi) }} />
      <div className={`jjv-barra-precio ${precio <= f.vi ? 'jjv-bajo' : 'jjv-alto'}`} style={{ left: x(precio) }} />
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
  if (f.fiabilidad == null) return <span className="jjv-tenue">—</span>;
  return <span className={`jjv-fiab jjv-fiab-${f.nivelFiabilidad}`}>{fmtNumber(f.fiabilidad, 0)} · {f.nivelFiabilidad}</span>;
}

// ---------- Resumen ----------
function Resumen({ fila, escenario, onCerrar }) {
  const { v, f, moneda } = fila;
  const historia = escenario === 'ponderado' ? null : v.historia?.[escenario];
  return (
    <div className="modal-backdrop" onClick={onCerrar}>
      <div className="modal jjv-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Resumen de ${fila.symbol}`}>
        <h3>{fila.symbol} · resumen {NOMBRE_ESC[escenario].toLowerCase()}</h3>
        <p className="jjv-historia">{historia || 'Sin historia escrita para este escenario.'}</p>
        <div className="jjv-datos">
          <div><span>Valor intrínseco hoy</span><b>{fmtCotizacion(f.vi, moneda)}</b></div>
          <div><span>Precio máximo de compra</span><b>{fmtCotizacion(f.precioMax, moneda)}</b></div>
          <div><span>PER de salida</span><b>{veces(f.multiplo)}</b></div>
          <div><span>Múltiplos que cuentan</span><b>{f.usados.map((k) => ({ per: 'PER', ev_ebit: 'EV/EBIT', ev_fcf: 'EV/FCF' })[k]).join(', ') || '—'}</b></div>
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
const PESTANAS = ['Valoración', 'Escenarios', 'Supuestos', 'Fuentes'];

function Ficha({ fila, escenario, precio, margenExigido, onCerrar }) {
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
        <div className="jjv-seg" role="tablist">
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
                      <td>{e.usados.includes(k) ? 'Sí' : v.usar?.[k] === false ? 'No (marcado)' : 'No (se aleja >40 %)'}</td>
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
            <div><span>Fiabilidad del consenso</span><b>{fiab ? `${fmtNumber(v.fiabilidad.nota, 0)} · ${fiab.nivel} · recorte ${pct(1 - fiab.factor, 0)}` : '—'}</b></div>
            <div><span>Datos a fecha</span><b>{fmtDate(v.fecha)}</b></div>
          </div>
        )}

        {pestana === 'Fuentes' && (
          v.fuentes?.length ? (
            <ul className="jjv-fuentes">
              {v.fuentes.map((x, i) => <li key={i}><b>{x.dato}</b>: {x.fuente} ({fmtDate(x.fecha)})</li>)}
            </ul>
          ) : <p className="hint">Sin fuentes guardadas.</p>
        )}

        <div className="modal-actions"><button className="btn jjv-boton" onClick={onCerrar}>Cerrar</button></div>
      </div>
    </div>
  );
}

// ---------- Pantalla ----------
export default function JJValoraciones({ openLots, watchlist, prices }) {
  const [valoraciones, setValoraciones] = useState(null);
  const [error, setError] = useState(null);
  const [escenario, setEscenario] = useState('base');
  const [margenTexto, setMargenTexto] = useState(() => localStorage.getItem(MARGEN_KEY) || '25');
  const [abierto, setAbierto] = useState(null); // { tipo: 'resumen' | 'ficha', symbol }

  useEffect(() => {
    listarValoraciones().then(setValoraciones).catch(() => {
      setError('No se pudieron leer las valoraciones guardadas.');
      setValoraciones({});
    });
  }, []);

  const margenExigido = Math.min(Math.max(parseFloat(String(margenTexto).replace(',', '.')) || 0, 0), 90) / 100;
  function cambiarMargen(texto) {
    setMargenTexto(texto);
    localStorage.setItem(MARGEN_KEY, texto);
  }

  // Universo: acciones de Cartera y Seguimiento, una vez cada una
  const universo = useMemo(() => {
    const m = new Map();
    [...openLots, ...watchlist].forEach((x) => {
      if (!m.has(x.symbol)) m.set(x.symbol, { symbol: x.symbol, nombre: x.name || x.symbol, moneda: x.currency || 'EUR' });
    });
    return [...m.values()];
  }, [openLots, watchlist]);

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
  const filaAbierta = abierto && filas.find((x) => x.symbol === abierto.symbol);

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
          <h1 className="page-title">JJ Valoraciones</h1>
          <p className="page-sub">
            Valor intrínseco por múltiplos de tus acciones de Cartera y Seguimiento.
            {valoraciones && ` ${valoradas} de ${filas.length} valoradas.`}
          </p>
        </div>
      </div>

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
      {!valoraciones ? (
        <p className="page-sub">Cargando valoraciones…</p>
      ) : filas.length === 0 ? (
        <p className="page-sub">No hay acciones en Cartera ni en Seguimiento.</p>
      ) : (
        <>
          <div className="table-wrap table-only-desktop">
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
                        <td className="jjv-fecha">{fmtDate(x.f.fecha)}</td>
                      </>
                    ) : (
                      <td colSpan={7} className="jjv-sin">Sin valorar · faltan los datos de la valoración</td>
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
                    </div>
                  </>
                ) : (
                  <p className="jjv-sin">Sin valorar · faltan los datos de la valoración</p>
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
        <Resumen fila={filaAbierta} escenario={escenario} onCerrar={() => setAbierto(null)} />
      )}
      {filaAbierta && valoracionCompleta(filaAbierta.v) && abierto.tipo === 'ficha' && (
        <Ficha fila={filaAbierta} escenario={escenario} precio={filaAbierta.precio} margenExigido={margenExigido} onCerrar={() => setAbierto(null)} />
      )}
    </div>
  );
}
