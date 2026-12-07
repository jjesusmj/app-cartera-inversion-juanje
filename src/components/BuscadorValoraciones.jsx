import React, { useEffect, useMemo, useRef, useState } from 'react';
import { filtrarUniverso, filtrarMercado } from '../lib/buscarValores';
import { exchangeById } from '../lib/exchanges';

// Buscador doble de JJ Valoraciones. Desde 2 letras:
//   - «Tu universo» (Cartera y Seguimiento): al momento, por empresa, ticker e industria.
//   - «Mercado»: buscador de Yahoo (/api/search-symbol, el mismo que SymbolSearch),
//     sin las empresas que ya están en tu universo.
// Las respuestas de Yahoo se guardan en memoria para que repetir una búsqueda sea inmediato.
const cache = new Map();

export default function BuscadorValoraciones({ universo, onAbrirUniverso, onAbrirMercado }) {
  const [consulta, setConsulta] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [mercadoBruto, setMercadoBruto] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const cajaRef = useRef(null);
  const inputRef = useRef(null);

  const propios = useMemo(() => filtrarUniverso(universo, consulta), [universo, consulta]);
  const mercado = useMemo(() => filtrarMercado(mercadoBruto, universo), [mercadoBruto, universo]);

  useEffect(() => {
    const q = consulta.trim();
    if (q.length < 2) {
      setMercadoBruto([]);
      return undefined;
    }
    const clave = q.toLowerCase();
    if (cache.has(clave)) {
      setMercadoBruto(cache.get(clave));
      return undefined;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await fetch(`/api/search-symbol?query=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = await res.json();
        const lista = Array.isArray(data) ? data : [];
        cache.set(clave, lista);
        setMercadoBruto(lista);
      } catch {
        if (!ctrl.signal.aborted) setMercadoBruto([]);
      } finally {
        if (!ctrl.signal.aborted) setBuscando(false);
      }
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [consulta]);

  useEffect(() => {
    function fuera(e) {
      if (cajaRef.current && !cajaRef.current.contains(e.target)) setAbierto(false);
    }
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  function elegir(fn, x) {
    setConsulta('');
    setAbierto(false);
    inputRef.current?.blur();
    fn(x);
  }

  const hayTexto = consulta.trim().length >= 2;
  return (
    <div className="jjv-buscador" ref={cajaRef}>
      <input
        ref={inputRef}
        type="search"
        value={consulta}
        onChange={(e) => {
          setConsulta(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAbierto(false);
          if (e.key === 'Enter') {
            e.preventDefault();
            if (propios[0]) elegir(onAbrirUniverso, propios[0]);
            else if (mercado[0]) elegir(onAbrirMercado, mercado[0]);
          }
        }}
        placeholder="Buscar empresa, ticker o industria…"
        aria-label="Buscar empresa, ticker o industria"
        autoComplete="off"
      />
      {abierto && hayTexto && (
        <div className="jjv-buscador-lista" role="listbox">
          <div className="jjv-buscador-grupo">Tu universo</div>
          {propios.length === 0 && <div className="jjv-buscador-vacio">Nada en Cartera ni Seguimiento.</div>}
          {propios.map((u) => (
            <button key={`u-${u.symbol}`} className="jjv-buscador-item" role="option" onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(onAbrirUniverso, u)}>
              <b>{u.symbol}</b> <span>{u.nombre}</span>
              {u.porIndustria && u.perfil?.industry && <span className="jjv-tenue"> · {u.perfil.industry}</span>}
            </button>
          ))}
          <div className="jjv-buscador-grupo">Mercado{buscando && ' · buscando…'}</div>
          {!buscando && mercado.length === 0 && <div className="jjv-buscador-vacio">Nada más fuera de tu universo en las bolsas de la app (EE. UU., Madrid, Milán y París).</div>}
          {mercado.map((r) => (
            <button key={`m-${r.symbol}`} className="jjv-buscador-item" role="option" onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(onAbrirMercado, r)}>
              <b>{r.symbol}</b> <span>{r.name}</span>
              <span className="jjv-tenue"> · {r.exchange} ({exchangeById(r.exchangeId).currency})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
