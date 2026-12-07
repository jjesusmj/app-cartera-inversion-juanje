import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filtrarUniverso, filtrarMercado } from '../src/lib/buscarValores.js';

const UNIVERSO = [
  { symbol: 'ITX.MC', nombre: 'Industria de Diseño Textil (Inditex)', perfil: { industry: 'Apparel Retail', sector: 'Consumer Cyclical' } },
  { symbol: 'NVDA', nombre: 'NVIDIA Corporation', perfil: { industry: 'Semiconductors', sector: 'Technology' } },
  { symbol: 'AMD', nombre: 'Advanced Micro Devices', perfil: { industry: 'Semiconductors', sector: 'Technology' } },
  { symbol: 'MC.PA', nombre: 'LVMH', perfil: null },
];

test('universo: desde 2 letras, por ticker, empresa e industria, sin acentos', () => {
  assert.deepEqual(filtrarUniverso(UNIVERSO, 'n'), []);
  assert.equal(filtrarUniverso(UNIVERSO, 'nvda')[0].symbol, 'NVDA');
  assert.equal(filtrarUniverso(UNIVERSO, 'itx')[0].symbol, 'ITX.MC');
  assert.equal(filtrarUniverso(UNIVERSO, 'inditex')[0].symbol, 'ITX.MC');
  assert.equal(filtrarUniverso(UNIVERSO, 'diseno')[0].symbol, 'ITX.MC');
  const semis = filtrarUniverso(UNIVERSO, 'semicond');
  assert.deepEqual(semis.map((x) => x.symbol), ['AMD', 'NVDA']);
  assert.ok(semis.every((x) => x.porIndustria));
  // El ticker exacto va antes que un nombre que lo contiene
  assert.equal(filtrarUniverso(UNIVERSO, 'mc')[0].symbol, 'MC.PA');
});

test('mercado: solo bolsas de la app, sin repetir y sin lo que ya está en tu universo', () => {
  const yahoo = [
    { symbol: 'IXD1.DE', name: 'Industria de Diseño Textil', exchangeCode: 'GER', type: 'EQUITY' },
    { symbol: 'ITX.MC', name: 'Industria de Diseño Textil', exchangeCode: 'MCE', type: 'EQUITY' },
    { symbol: 'RACE', name: 'Ferrari N.V.', exchangeCode: 'NYQ', type: 'EQUITY' },
    { symbol: 'RACE.MI', name: 'Ferrari N.V.', exchangeCode: 'MIL', type: 'EQUITY' },
    { symbol: 'RACE', name: 'Ferrari N.V.', exchangeCode: 'NYQ', type: 'EQUITY' },
    { symbol: 'SPY', name: 'SPDR S&P 500', exchangeCode: 'PCX', type: 'ETF' },
  ];
  const r = filtrarMercado(yahoo, UNIVERSO);
  assert.deepEqual(r.map((x) => x.symbol), ['RACE', 'RACE.MI']);
  assert.deepEqual(r.map((x) => x.exchangeId), ['us', 'it']);
});
