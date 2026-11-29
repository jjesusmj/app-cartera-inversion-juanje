# Recon: Inversor Íbex

URL: https://investmentapp-six.vercel.app (web, SPA con rutas `#hash`)
Fecha del recon: 2026-11-15. Fuente: navegación pública, sin login (la web no tiene cuentas).

## Qué es

Terminal de bolsa en español "para el particular". Datos diferidos de Yahoo, SEC, CNN y Google News.
Nada se recomienda: cada pantalla lleva su aviso legal.
Lo que la diferencia: una **cartera modelo de papel** (100.000 €, 10 valores) que gestiona el propio programa con reglas fijas y publicadas, y una **nota de calidad 0–100** propia.

**Núcleo (core loop):** Hoy → Calidad / Screener → ficha de empresa → Cartera modelo.

## Fuentes

| fuente | qué aporta | URL |
| --- | --- | --- |
| web pública | todas las pantallas, reglas y fórmulas explicadas en texto | https://investmentapp-six.vercel.app |
| Yahoo Finance (inferido) | cotizaciones, ratios, screener, consenso, calendario de resultados | citado en #screener, #ficha, #resultados |
| SEC 10-K (inferido) | ingresos de 5+ ejercicios en EEUU | citado en #gangas |
| CNN Fear & Greed | índice de miedo y codicia | citado en #termometro, #sentimiento |
| Google News | titulares en español | citado en #noticias |

No hay centro de ayuda, precios, changelog ni app en tiendas.

## Pantallas

| ID | pantalla | ruta | propósito | componentes clave | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S00 | Shell | todas | navegación lateral + buscador + fecha/hora | sidebar, search, reloj, aviso legal pie | escritorio; móvil (nav horizontal arriba) |
| S01 | Hoy | `#hoy` | resumen del mercado en una página | gauge termómetro, relojes de 5 plazas, 6 tarjetas de índice, titulares, mini cartera, próximos resultados | lleno; mercados cerrados |
| S02 | Índices | `#indices` | ~33 índices y referencias por región | tablas por región (América, Europa, Asia-Pacífico, Referencias), estado de plazas | lleno |
| S03 | Screener | `#screener` | filtrar cotizadas EEUU/Canadá/Europa | formulario (mercado, sector, capital, PER, dividendo, ROE, ingresos, rango 12m, orden, dirección, filas), tabla de resultados con nota | lleno (40 filas) |
| S04 | Gangas | `#gangas` | empresas que crecen en ingresos pero caen en bolsa | 2 tablas: EEUU (SEC, 5+ años) y Canadá/Europa (3 años) | lleno |
| S05 | Calidad | `#calidad` | ranking por nota de calidad 0–100 | lista de reglas de puntuación, tabla con nota y deuda | lleno |
| S06 | Dividendos | `#dividendos` | reyes, aristócratas, rachas por región | pestañas/chips (Reyes, Aristócratas S&P, Racha USA 25, Canadá 5, Europa 10), tabla, insignias Rey/Aristócrata | lleno (solo 2 filas en Reyes: posible fallo) |
| S07 | Termómetro | `#termometro` | temperatura compuesta 0–100 | número grande, VIX, amplitud, curva 10a−3m, desglose con pesos, sectores EEUU hoy | lleno |
| S08 | Noticias | `#noticias` | titulares en español por bloque | listas Mercado, EEUU… con fuente y hora, enlace a origen | lleno |
| S09 | Resultados | `#resultados` | calendario de presentaciones 3 semanas | tablas por día: plaza, hora, BPA est., BPA real, sorpresa | lleno (futuros con —) |
| S10 | Sentimiento | `#sentimiento` | CNN ahora / semana / mes / año + VIX 6 meses | 4 tarjetas, gráfico de línea | lleno |
| S11 | Cartera modelo | `#cartera` | cartera de papel gestionada por reglas | diario de eventos, 4 KPIs, gráfico base 100 vs referencia, tabla de operaciones, tabla de posiciones, reglas, índices de referencia | lleno (día 1) |
| S12 | Ficha de empresa | `#ficha/{TICKER}` | detalle de un valor | cabecera (bolsa · sector · industria), precio, gráfico, 8 KPIs, "Qué hace", rango 52s, consenso, tabla de estimaciones, noticias | lleno; noticias vacías ("Sin titulares recientes") |
| S13 | Buscador | desplegable en S00 | buscar por nombre o ticker | dropdown con ticker, nombre, bolsa | resultados |

## Flujos

```
F01 Ver el mercado de un vistazo
    S01 Hoy   (0 clics)

F02 Encontrar una empresa por nombre y ver su ficha
    S00 buscador -> S13 resultados -> S12 ficha   (escribir + 1 clic)

F03 Filtrar empresas y abrir una
    S03 screener -> elegir filtros -> Filtrar -> S12 ficha   (~4-6 clics)

F04 Seguir la cartera modelo
    S01 "Ver las diez posiciones" -> S11 cartera   (1 clic)
    edge: primer día (gráfico de 1 punto), día sin cambios, festivo, miedo CNN < 25 bloquea ventas

F05 Buscar gangas / dividendos / calidad
    nav -> S04 | S05 | S06 -> (fila) -> S12   (2 clics)

F06 Leer una noticia
    S08 o S01 titular -> web de la fuente (sale de la app)

F07 Preparar resultados de la semana
    S09 -> fila -> S12
```

## Componentes

| componente | variantes / estados | pantallas |
| --- | --- | --- |
| Sidebar nav | activo, hover; en móvil pasa a barra horizontal con scroll | S00 |
| Buscador con autocompletar | vacío, escribiendo, resultados, botón limpiar (×) | S00, S13 |
| Eyebrow + titular serif + subtítulo | — | todas |
| Banner de aviso legal | beige | S11, S12 |
| Tarjeta KPI | número grande, etiqueta, subtexto, color +/− | S01, S07, S10, S11, S12 |
| Tarjeta de índice | valor, % hoy, % mes | S01 |
| Reloj de plaza | abierto / cerrado | S01, S02 |
| Gauge / número de temperatura | etiqueta (miedo, neutro, codicia) | S01, S07 |
| Tabla de valores | nombre + ticker·país, columnas numéricas, % coloreado, insignias Rey/Aristócrata, nota | S03, S04, S05, S06, S09, S11 |
| Formulario de filtros | selects + inputs numéricos + botón primario | S03 |
| Chips / pestañas | seleccionado | S06 |
| Gráfico de línea | serie única con área; serie + referencia discontinua | S10, S11, S12 |
| Lista de titulares | título, fuente, fecha | S01, S08, S12 |
| Entrada de diario | fecha · acción, texto | S11 |
| Barra de consenso | conteo compra fuerte…venta fuerte | S12 |

Estilo: fondo crema, sidebar casi negra, acento cobre/terracota, titulares en serif, cuerpo sans. Verde para subidas, rojo para bajadas.

## Modelo de datos inferido

```
Quote        ticker, name, exchange, country, currency, sector, industry,
             price, change_pct_day, change_pct_12m, high_52w, low_52w,
             market_cap, pe, pe_fwd, dividend_yield, roe, net_margin,
             revenue_growth, eps_growth, debt_to_equity, dividend_years
             evidencia: S03, S05, S12   confianza: alta (viene de Yahoo, no de BD propia)

QualityScore ticker, score (0-100), date, desglose: roe(20), margen(15), deuda(10),
             crec_ingresos(15), crec_bpa(10), per(15), recorrido_12m(10), dividendo(5)
             evidencia: S05 reglas   confianza: alta en pesos, media en fórmulas exactas

IndexQuote   symbol, name, region, last, change_day, change_month
             evidencia: S02   confianza: alta

Thermometer  date, value (0-100), label, cnn_fg (35%), breadth_us (25%),
             volatility (20%), day_bias (20%), vix, curve_10y_3m, sectors[]
             evidencia: S07   confianza: alta

SentimentHistory  date, cnn_fg, vix
             evidencia: S10   confianza: media

Headline     title, source, published_at, url, bucket (Mercado, EEUU…), ticker?
             evidencia: S08, S12   confianza: alta

Earnings     ticker, name, exchange, date, timing (antes/tras/sin hora),
             eps_est, eps_actual, surprise
             evidencia: S09   confianza: alta

Bargain      ticker, revenue_streak_years, source (SEC | Yahoo), change_12m,
             below_high, revenue_growth, pe, market_cap
             evidencia: S04   confianza: alta

DividendList list (rey | aristocrata | usa25 | ca5 | eu10), ticker, years
             evidencia: S06 (censos con fecha)   confianza: media

PortfolioDay date, value_eur, base100, benchmark_base100, change_day
             evidencia: S11 "cada día en que se abre Hoy o Cartera se añade un punto"
             confianza: alta. Nota: el punto se genera AL VISITAR, no por cron (supuesto)

Trade        date, side (compra | venta), ticker, shares, price, currency, amount_eur
             evidencia: S11 tabla   confianza: alta

Position     ticker, weight, entry_price, shares, score, value_eur
             evidencia: S11 tabla   confianza: alta

JournalEntry date, action (abrir | cambio | sin cambio), text
             evidencia: S11 diario   confianza: alta
```

Almacenamiento: solo la cartera necesita persistencia (posiciones, operaciones, serie diaria). Lo demás se puede calcular al vuelo con caché.

## Reglas de la cartera (lógica de negocio, textual de la web)

1. 100.000 € de papel, 10 partes iguales, sin comisiones ni impuestos.
2. Universo = Calidad (ROE > 8 %, margen > 4 %, bolsa de origen).
3. 10 nombres por nota; máx. 2 por sector; mín. 4 EEUU, 3 Europa, 1 Canadá si pasan de 55 puntos.
4. Cada día laborable (hora de Madrid) como mucho 1 venta + 1 compra: se vende la peor si una de fuera la supera en ≥ 8 puntos y respeta el cupo de sector.
5. Si CNN miedo < 25, no se vende nada con nota ≥ 45.
6. Referencia: 50 % S&P 500 + 30 % Euro Stoxx 50 + 20 % TSX, en euros con cambio del día.

## Fallos observados en el original

- **Móvil:** la página mide 990 px en un viewport de 375 px. Hay scroll horizontal y titulares y tarjetas cortados.
- **Ficha (S12):** la columna "Analistas" muestra `[object Object]`.
- **Ficha (S12):** sector e industria en inglés ("Consumer Defensive · Packaged Foods"); el resto está en español.
- **Ficha (S12):** "Próximo trimestre" con ingresos "0 mill.".
- **Dividendos (S06):** la pestaña Reyes dice 60 empresas en el censo y muestra 2 filas.
- **Screener (S03):** salen ADR de no estadounidenses como "EEUU" (TSM, ASML, HSBC, SKHY) y duplicados de clase (GOOG/GOOGL, BRK-A/BRK-B).
- **Hoy (S01) / Noticias (S08):** titulares que no son de bolsa ("Bolsas de contratación temporal en el Servicio Madrileño de Salud"). El filtro por palabra "bolsa" es demasiado amplio.
- **Screener (S03):** "Space Exploration Technologies" con nota 15 y PER −250. Es correcto, pero conviene revisar los datos.

## Lo que no se puede clonar (o no tal cual)

- Los datos: Yahoo no tiene API oficial pública. Sus condiciones limitan el uso comercial. Para un producto en venta hace falta un proveedor con licencia (FMP, Polygon, EODHD, Twelve Data…).
- El índice de miedo y codicia de CNN es propiedad de CNN. No hay API oficial.
- Google News RSS: se puede enlazar, pero no republicar el contenido.
- Censos de reyes y aristócratas: son listas públicas, pero hay que mantenerlas a mano.
- Regulación: mientras sea información general con avisos claros, vale. Una cartera "a seguir" se acerca a la recomendación personalizada (CNMV). No hay que cruzar esa línea.

## Tamaño

- 14 pantallas (13 + shell), 7 flujos, ~12 entidades.
- Partes difíciles:
  1. **Fuente de datos** fiable y con licencia, y caché para no pasarse de límites.
  2. **Motor de la cartera**: reglas, cupos, conversión de divisa, días laborables y festivos. Además, la serie diaria se genera por visita: un día sin visitas se pierde. Conviene un cron.
  3. **Nota de calidad y gangas con SEC**: hay que parsear XBRL de 10-K y normalizar entre bolsas.
- Tamaño: **M** (unas semanas). Es una app de solo lectura, sin cuentas, sin pagos y sin tiempo real.
