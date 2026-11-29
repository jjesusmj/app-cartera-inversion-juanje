# Plan: menú Empresa y ficha de valor en tu app Cartera

Referencia: AITerminal (terminalinvest.netlify.app), revisada con tu cuenta el 2026-11-19.
Se copia la **estructura y la forma de uso**. No se copia su código, sus textos ni sus datos.

## 1. Lo que hace AITerminal

### Menú lateral (7 grupos)

| grupo | entradas |
| --- | --- |
| Mercado | Panel de mercado · Índices y sectores · Miedo y codicia · Universos · Calendario · Resultados · Macro |
| Mi espacio | Consultas recientes · Seguimiento · Carteras · Rentas por dividendo · Correlación · Simulador de operaciones · Avisos · Marcadores |
| **Empresa** | **Ficha de valor** · Gráfico avanzado · Informe en una página · Conference calls · Registros SEC · Explorador de métricas |
| Otros activos | ETFs y fondos · Criptomonedas · Materias primas · Apuestas en futuros |
| Búsqueda de ideas | Screener · Radar de ideas · Radar técnico · Notas de calidad |
| Dinero inteligente | Analistas · Insiders · Superinversores 13F · Congreso EE. UU. |
| Sistema | Novedades · Guía · Configuración |

### Buscador

- Una caja, "Cambiar de valor…". Se abre también con la tecla `/`.
- Escribes "santander" y salen ticker, nombre y bolsa: SAN.MC BME, SAN NYSE, SANB.L LSE…
- Encima, una fila de **chips con los últimos valores consultados** (MSFT, NFLX, TEF…).
- La dirección incluye el valor y la pestaña: `insight.html?t=MSFT&tab=estados`. Se puede enlazar y el botón Atrás funciona.

### Cabecera de la ficha

Logo, nombre y ticker. Botones: **En lista** (seguimiento), **+ Cartera**, **Nota** y **Alerta**.

### Las 22 pestañas y sus apartados

| pestaña | apartados |
| --- | --- |
| Vistazo | Cotización (1D, 5D, 1M, 3M, YTD, 1A, 5A + rango del día y de 52 semanas) · Diagnóstico rápido (notas por aspecto) · Frente a su sector y al mercado · Analistas · Dividendos · Valoración frente a competidores · Rentabilidad del negocio · Crecimiento · Salud financiera · Análisis técnico · La empresa |
| Notas | editor de nota + Guardar |
| Consenso | Precio objetivo · Consenso de recomendaciones · Resumen de objetivos · Objetivos publicados frente al precio · Estimaciones · Últimas calificaciones · Rating histórico |
| Noticias | Noticias · Comunicados de prensa |
| Dividendos | Dividendo anual por acción · Rentabilidad por dividendo histórica · Resumen por año · Historial de pagos |
| Rentabilidad mensual | Mapa mensual de la acción (%) · El mismo mapa del SPY · Estadísticas mensuales |
| Resultados | BPA real frente a estimado · Ingresos y beneficio trimestral · Historial · Crecimiento interanual |
| Estados financieros | Selectores: estado (Resultados / Balance / Flujo de caja), periodo (Anual / Trimestral / TTM), años (5–20), ver (Importes / % interanual / % frente al periodo anterior) · Gráfico · Descargas |
| Op. directivos | Resumen de las últimas 100 · Estadísticas trimestrales |
| Fondos | Resumen de posiciones · Acumulación/distribución · Top 10 · Principales 100 |
| Accionistas | Quién posee las acciones · 10 mayores institucionales · ETFs que la tienen · Propietarios > 5 % · Directivos · Actividad de insiders |
| Sector | Valoración frente al sector · Acción frente al ETF del sector frente al SPY · PER histórico del sector · Rentabilidad relativa |
| Evolución | Valor de empresa anual · Owner earnings |
| Técnico | RSI 14 · Volumen · Indicadores · Soportes y resistencias |
| Competidores | Rentabilidad 1 año en base 100 · PER frente a crecimiento + Comparar |
| Segmentos | Ingresos por producto · Ingresos por geografía |
| Valor justo | Hipótesis · Resultado · Proyección año a año · Sensibilidad (WACC × crecimiento) + Recalcular |
| Directiva | Remuneración · Equipo · Plantilla histórica · Capitalización histórica |
| Congreso | Resumen · Compras frente a ventas · Operaciones |
| ASG | Puntuación · Evolución · Rating de riesgo · Comparación con el sector |
| Conferencias | Resumen · Apariciones · Transcripción + Buscar |
| SEC | Presentaciones · Perfil SEC |

## 2. Lo que puedes llenar con tus fuentes (Yahoo + SEC EDGAR)

AITerminal paga Financial Modeling Prep. Tú usas Yahoo y EDGAR, que ya usas en Valoración. Esto cambia qué pestañas son viables.

| pestaña | ¿con Yahoo / EDGAR? | nota |
| --- | --- | --- |
| Vistazo, Rentabilidad mensual, Técnico, Sector | sí | precios y cálculos propios; ya tienes `niveles.js` |
| Notas | sí | ya tienes el Cuaderno en Firebase |
| Consenso, Noticias, Dividendos | sí, en parte | Yahoo da objetivo, recomendaciones y estimaciones; no hay comunicados de prensa |
| Resultados | en parte | Yahoo da unos 4 trimestres |
| Estados financieros, Evolución | en parte | EEUU con EDGAR, 10 años o más; Europa con Yahoo, unos 4 años |
| Valor justo | sí | ya tienes la sección Valoración (FCF): se mueve a la ficha |
| Accionistas, Fondos, Op. directivos, Directiva | en parte | Yahoo da resúmenes y los 10 primeros; lo de directivos solo en EEUU |
| SEC | sí, solo EEUU | API pública de EDGAR |
| Segmentos, Congreso, ASG, Conferencias | **no** | sin fuente gratuita fiable; fuera |

## 3. Propuesta para tu app

Menos pestañas planas y más **secciones con subsecciones**. 22 pestañas en fila no caben bien en el iPhone.

| sección | subsecciones |
| --- | --- |
| **Resumen** | Vistazo · Diagnóstico · La empresa |
| **Mi posición** (no lo tiene AITerminal) | Lotes y P/L · Stop y objetivo · Calculadora de tamaño, ya rellena · Cuaderno |
| **Precio** | Gráfico · Técnico y niveles · Rentabilidad mensual · Frente al sector |
| **Finanzas** | Estados financieros · Resultados · Evolución · Dividendos |
| **Valoración** | Valor justo (tu FCF) · Competidores |
| **Analistas y noticias** | Consenso · Noticias |
| **Propiedad** | Accionistas · Fondos · Directivos |
| **Documentos** | SEC (solo EEUU) |

- Menú lateral: un grupo nuevo **Empresa** con "Ficha de valor".
- La ficha se abre desde el buscador, desde una fila de Cartera o Seguimiento y desde los chips de recientes.
- Dirección del tipo `?t=MSFT&s=finanzas&sub=estados`.

## 4. Antes de empezar

1. **Tu copia local va 23 cambios por detrás de GitHub** (Tamaño posición, Valoración, etc.). Hay que actualizarla (`git pull`). No tiene cambios sin guardar.
2. **Tu app está abierta a cualquiera.** Sin iniciar sesión se ven tus posiciones, brókeres y notas. El cambio "Desactivar el modo solo lectura para producción" indica que además se puede escribir. Conviene poner inicio de sesión con Firebase antes de añadir más.

## 5. Guía de métricas de AITerminal (su Biblioteca) y fórmula del diagnóstico

Texto que da AITerminal en "Biblioteca — guía de métricas" (copiado por el usuario el 2026-11-20). Sirve de referencia para los paneles de la ficha.

**Múltiplos de valoración**
- PER: precio / BPA de 12 meses. PER futuro: BPA estimado del próximo ejercicio. Compararlo con su histórico y con competidores.
- PEG: PER / crecimiento esperado del BPA. Por debajo de 1, atractivo si el crecimiento es fiable.
- EV/EBITDA: (capitalización + deuda neta) / EBITDA. No depende de la deuda ni de los impuestos.
- Precio/FCF y rentabilidad por FCF (FCF / capitalización): por encima del 5 %, atractiva en empresas maduras.
- Precio/ventas (útil con pérdidas) y precio/valor contable (sectores con muchos activos y financieros).

**Rentabilidad y calidad**
- Márgenes: bruto = (ventas − coste de ventas) / ventas; operativo = EBIT / ventas; neto = beneficio / ventas; FCF = FCF / ventas.
- ROE, ROA, ROIC, ROCE. ROIC por encima del coste de capital (≈ 8-10 %) de forma sostenida = ventaja competitiva. ROE muy alto con poco patrimonio: contrastar con el ROIC.
- Piotroski F: 9 señales; 8-9 fuerte, 0-2 débil.
- Altman Z: > 2,99 seguro; 1,81-2,99 zona gris; < 1,81 peligro. No aplica bien a bancos.

**Salud financiera**
- Ratio corriente = activo corriente / pasivo corriente (≥ 1,5 cómodo). Ratio rápido: sin existencias.
- Deuda neta / EBITDA: por encima de 3-4 es exigente salvo negocios muy estables.
- Cobertura de intereses = EBIT / gastos financieros; por debajo de 3, alarma.
- Caja neta por acción = (caja − deuda) / acciones; positiva = sin deuda neta.

**Dividendos**
- Rentabilidad = dividendo anual / precio. Payout = dividendos / beneficio; por encima del 80 % deja poco margen (salvo SOCIMI).
- Rentabilidad sobre coste = ingreso anual / precio pagado. Crecimiento del dividendo a 1 y 5 años (CAGR).
- En Carteras, "Ingresos futuros" proyecta los dividendos de 12 meses sobre las acciones actuales, por mes de pago.

**Técnico**
- RSI (14): > 70 sobrecompra, < 30 sobreventa.
- Medias 20/50/200: precio sobre la de 200 = tendencia alcista de fondo; 50 cruza por encima de 200 = cruce dorado.
- Bandas de Bollinger (20, 2σ) y % Bollinger. Soportes y resistencias: pivotes de máximos y mínimos de 120 días. ATR.

**Rentabilidad frente a referencias**
- Se compara con el ETF de su sector (XLK, XLV, XLF, XLY, XLP, XLI, XLE, XLU, XLRE, XLB, XLC) y con el índice (SPY por defecto). Rentabilidades de precio, sin dividendos.

**Fuente de datos:** todo de FMP (`/stable`). En la ficha usan: quote, profile, ratios-ttm, key-metrics-ttm, key-metrics, ratios, financial-growth, income-statement, balance-sheet-statement, cash-flow-statement, earnings, dividends, shares-float, discounted-cash-flow, financial-scores, ratings-snapshot, price-target-consensus, price-target-summary, price-target-news, grades, grades-consensus, analyst-estimates, stock-peers, insider-trading, revenue-product/geographic-segmentation, historical-sector-pe, industry-pe-snapshot. El plan gratis de FMP solo cubre unas 87 acciones de muestra: no sirve para la app.

**Fórmula del diagnóstico rápido** (sacada de su `insight.html`, ya aplicada en `src/lib/diagnostico.js`): cada nota es la media de partes en escala lineal 0-100; lectura alta desde 67, media desde 34.
- Valoración: PER (40 → 0, 10 → 100), EV/EBITDA (25, 6), P/FCF (40, 10), P/ventas (10, 1).
- Crecimiento: ventas media 3 años (0 %, 20 %), BPA media 3 años (−5 %, 25 %), ventas último año (0 %, 20 %).
- Calidad: ROIC (0 %, 25 %), margen bruto (15 %, 60 %), margen neto (0 %, 20 %), deuda neta/EBITDA (4, 0).
- Salud: Altman Z (1,8, 3), deuda neta/EBITDA (4, 0), ratio corriente (0,8, 1,5), cobertura (2, 10). Piotroski no puntúa.
- Sentimiento: nota de FMP / 5 (en la app, consenso de Yahoo). Dividendo: rentabilidad (0 %, 4 %), payout (90 %, 30 %).

## 6. Valor justo con DCF como AITerminal (HECHO 2026-11-20, commit a05ddc6; Yahoo solo da 4 años reales)

Decidido el 2026-11-20, sin código todavía:
- Modelo: el mismo que AITerminal, el "DCF estándar (FCF no apalancado)" de FMP. Ventas a 5 años con crecimiento fijo; flujo = EBIT × (1 − impuestos) + amortizaciones − capex − aumento del circulante (clientes, inventario, proveedores, todo en % de ventas); WACC con CAPM (tipo libre de riesgo + beta × prima) y coste de la deuda neto de impuestos; valor terminal con Gordon (crecimiento a perpetuidad 4 %); valor de empresa − deuda neta = valor del capital; entre acciones diluidas = valor por acción; margen de seguridad frente al precio.
- Resultado a mostrar (como su captura): valor por acción, precio, margen de seguridad, valor de empresa, deuda neta, valor del capital, WACC, coste del capital / de la deuda, beta / tipo libre / prima, crecimiento a perpetuidad, valor terminal (VP y % del valor de empresa), suma VP de flujos, acciones diluidas.
- Hipótesis editables en pantalla, pero NO se guardan en Firestore.
- Gráfico de barras ingresos y FCF: 5 años reales + 5 proyectados.
- Datos: cuentas anuales de Yahoo (ventas, EBITDA, EBIT, amortizaciones, capex, clientes, inventario, proveedores, tipo impositivo), beta de Yahoo, tipo libre ^TNX (falta decidir el bono para valores europeos), coste de la deuda = gastos financieros / deuda. Prima de riesgo y crecimiento a perpetuidad: supuestos fijos editables.
- Mi propuesta: hipótesis por defecto con la media de varios años y aviso cuando salgan anómalas (FMP daba capex negativo y amortizaciones del 41 % en su ejemplo).
- Por aclarar: "aplicamos el mismo" puede querer decir que sustituye a la valoración FCF actual de la app o que se añade al lado con el modelo de FMP. Confirmar antes de empezar.

## 7. Consenso de analistas como AITerminal (HECHO 2026-11-20, commit 19c6f41; también Finanzas › Resultados y Dividendos)

Decidido el 2026-11-20, sin código todavía. Paneles, todos con datos de Yahoo (quoteSummary):
- **Precio objetivo:** precio actual, objetivo consenso (targetMeanPrice), potencial, máximo, mediano y mínimo (targetHigh/Median/LowPrice) y gráfico de barras Mín. / Consenso / Mediana / Máx. / Actual. Hay datos en EE. UU. y Europa.
- **Consenso de recomendaciones:** compra fuerte… venta fuerte (recommendationTrend 0m) y consenso (recommendationKey), con gráfico de barras. Hay datos en EE. UU. y Europa. Los recuentos difieren de los de AITerminal (FMP).
- **Resumen de objetivos:** nº y media de objetivos del último mes, trimestre, año e histórico; lista de últimos objetivos publicados (fecha, firma, objetivo y precio al publicar) y gráfico de puntos objetivo frente a precio al publicar. Del módulo upgradeDowngradeHistory (epochGradeDate, firm, currentPriceTarget, priorPriceTarget, priceTargetAction). El precio al publicar sale del cierre de ese día en el histórico.
- **Últimas calificaciones:** fecha, firma, anterior (fromGrade), nueva (toGrade) y acción (main/up/down/init/reit), del mismo módulo.
- El historial solo existe de verdad en EE. UU. (META: 526 entradas desde 2021; SAN.MC: 1 de 2023). Decisión: **ocultar los paneles sin datos y poner una nota que lo explique**.
- Fuera de alcance: la tabla de estimaciones 2023-2030 (Yahoo solo da este año y el siguiente).

## 8. Rentabilidad mensual como AITerminal (HECHO 2026-11-20, commit f7dd972; en Precio › Rentabilidad mensual)

Decidido el 2026-11-20, sin código todavía. Va en la sección Rentabilidad de la ficha.
- **Tabla del valor:** filas por año (de más reciente a 2014) y columnas Ene…Dic + Año. Mes = cierre del mes / cierre del mes anterior − 1. Año = cierre de diciembre / diciembre anterior − 1 (el año en curso, hasta el último cierre). Celdas coloreadas de rojo a verde según el valor.
- **Tabla del índice de referencia**, con el mismo formato: SPY para valores de EE. UU. y el índice de su bolsa para el resto (^IBEX para el mercado continuo).
- **Estadísticas mensuales del valor:** meses analizados, meses positivos (nº y %), media, mediana, mejor mes, peor mes y desviación típica mensual.
- **Solo precio**, sin dividendos (campo close, no adjclose).
- **Desde 2014** (como AITerminal).
- **Mes en curso marcado como provisional.**
- Datos: chart de Yahoo con interval=1mo.

## 9. Sección Técnico como AITerminal (HECHO 2026-11-20, commits 0c488be y 7e21f1c; señales del apartado 11 ya en la ficha)

Decidido el 2026-11-20, sin código todavía.
- **Dónde:** sección «Técnico» propia en la ficha. El panel técnico del Vistazo se queda como resumen.
- **Gráficos:** ampliando el PeriodChart propio de la app (sin instalar librerías).
- **Gráfico de precio:** periodos 3M, 6M, 1A, 2A y 5A; casillas para activar y desactivar SMA 20, SMA 50, SMA 200 y Bollinger (líneas superior e inferior). Series calculadas día a día; para 5A con SMA 200 hacen falta unos 6 años de datos diarios (ahora la API baja 2).
- **RSI (14):** gráfico con líneas de 30 y 70.
- **Volumen:** barras diarias, verdes si el día sube y rojas si baja.
- **Indicadores:** precio, RSI, SMA 20/50/200, tendencia (precio frente a SMA 200), máx./mín. 52 semanas, distancias a ambos, rentabilidad 1M/3M/6M/1A, volumen medio 20 días y ATR (14). Faltan por calcular: tendencia frente a SMA 200, 6M y 1A, y volumen medio 20 d.
- **Soportes y resistencias:** pivotes de 120 días, 3 por lado, con fecha y distancia al precio. Agrupar niveles casi iguales (p. ej. dentro de un 1 %).
- **Móvil (lo decido yo):** bloques uno debajo de otro; botones de periodo y casillas en una fila que se ajusta al ancho; gráficos al 100 % del ancho; en el iPhone, menos marcas en los ejes.

## 10. Gráfico de cotización más real (HECHO 2026-11-20, commit 139fa66)

Decidido el 2026-11-20, sin código todavía. Afecta a PeriodChart y api/chart.js.
- **Problema:** en 5D (15 min) y 1M (60 min) el eje X es tiempo real, así que las horas con la bolsa cerrada (noches y fines de semana) salen como rectas largas. En 3M se pintan ~63 cierres diarios unidos con rectas y se ve en zigzag. El 1D se ve bien.
- **A. Quitar los huecos con la bolsa cerrada** en 5D y 1M: eje X por orden de sesión (cada sesión del mismo ancho y pegada a la siguiente), con las fechas en el inicio de cada sesión, como Yahoo o TradingView.
- **B. 3M con un punto por hora** (interval 60m, ~450 puntos), también sin huecos de bolsa cerrada.
- **C. Curva monótona** (no se sale de los puntos reales, sin máximos ni mínimos inventados) solo en 1A y 5A.
- Comprobar en 1D, 5D, 1M, 3M, ACU, 1A y 5A, en ordenador y en iPhone, que los niveles, las compras y el tooltip siguen cayendo en su sitio.

## 11. Radar técnico como el de AITerminal — HECHO (bloque 10a, a03721a)

Referencia: https://terminalinvest.netlify.app/tecnico.html (fórmula leída de su código). Decidido el 2026-11-20, sin código todavía.
- **Pantalla nueva** de la app (no va en la ficha).
- **Listas:** tu cartera y tu lista de seguimiento. Campo opcional para escribir tickers.
- **Marcos:** diario y semanal (semanal = velas semanales sacadas de los datos diarios). Sin 4 h, 1 h ni 15 min por ahora.
- **Tabla por valor:** ticker, precio, % día, señales (etiquetas de colores), puntuación 0-100, RSI 14, % frente a SMA 20/50/200 y EMA 21, ADX 14, Williams %R 14, desviación típica 20 d (% del precio), ancho de Bollinger (4·σ/SMA 20), % del máximo y del mínimo de 52 s, volumen frente a la media. Ordenable por columnas. Al pulsar una fila, detalle con gráficos de RSI, ADX y Williams %R.
- **Datos:** Yahoo (OHLCV diario, ya se descarga). Por calcular: EMA 21, ADX 14 (Wilder), Williams %R 14 y desviación típica 20.
- **Su fórmula** (base 50, límite 0-100): RSI <30 +10 / >70 −10; precio vs SMA 200 ±15; precio vs SMA 50 ±10; SMA 50 vs SMA 200 ±10; W%R <−80 +5 / >−20 −5. Etiquetas sin puntos: ADX >25 tendencia fuerte; a ≤3 % del máx./mín. 52 s; estocástico; bandas estrechas (<4 %); volumen alto (≥3×) y muy alto (≥6×).
- **Decisión: usar una fórmula corregida.** Fallos detectados: (1) mezcla una lógica de rebote (sobreventa suma) con una de tendencia (estar bajo las medias resta), y un valor que se hunde puede quedar neutro en 50; (2) su «estocástico %K» es W%R + 100, el mismo dato repetido.
- **Propuesta de corrección (confirmar antes de programar):** quitar la etiqueta del estocástico; la puntuación es de tendencia (SMA 200 ±15, SMA 50 ±10, cruce ±10, ADX >25 refuerza en la dirección de la tendencia ±5); la sobreventa o sobrecompra (RSI y W%R) solo suma o resta cuando va a favor de la tendencia (p. ej. sobreventa con precio sobre la SMA 200 = retroceso en tendencia alcista +10) y en contra no puntúa, solo se muestra como etiqueta. Explicar la fórmula en la propia pantalla.
- **Señales (etiquetas de colores)**, en el radar y también en la ficha de cada valor (panel técnico del Vistazo y sección Técnico), con las mismas reglas: > / < SMA200; cruce dorado / de la muerte (SMA 50 vs 200); tendencia fuerte (ADX >25); sobrecompra / sobreventa (RSI >70 / <30); W%R sobrecompra / sobreventa (>−20 / <−80); máx. / mín. 52 s (a ≤3 %); bandas estrechas (ancho de Bollinger <4 %); volumen alto (≥3×) y muy alto (≥6×). Sin la etiqueta del estocástico. Una sola función compartida para el radar y la ficha.

## 12. Búsqueda de ideas — HECHO: fases 1 y 2 (bloque 10b, 9c2d01d) y fase 3 (aa4158d)

Referencia: https://terminalinvest.netlify.app/ideas.html (pestañas leídas de su código). Decidido el 2026-11-20, sin código todavía.
- **Sección nueva «Búsqueda de ideas»** en la app con dos pantallas: Radar técnico (apartado 11) e Ideas.
- **Ideas, por fases:**
  1. Mayores subidas, mayores bajadas y más activos; cerca de máximos y de mínimos de 52 semanas (a ≤3 %).
  2. Infravaloradas por DCF, después de hacer el DCF (apartado 6).
  3. Solo EE. UU., al final: subidas de rating del día y compras de insiders (Yahoo valor a valor o formularios 4 de la SEC; costoso).
- **Universo:** España, IBEX 35 y mercado continuo (lista fija de tickers; cotizaciones de Yahoo en lote, calculando nosotros subidas, bajadas, activos y 52 s). EE. UU.: listas hechas de Yahoo (screener day_gainers, day_losers y most_actives, comprobado que funcionan; solo dan EE. UU.) y Dow Jones + Nasdaq 100 para máximos y mínimos.
- **Filtros como AITerminal:** capitalización mínima y quitar ETF apalancados y valores por debajo de 1 $.
- **Columnas:** ticker, nombre, precio, variación y %, rango 52 s, volumen, capitalización y PER.
- **En cada fila:** botón «+ A seguimiento».
- Hecho (2026-11-21, 9c2d01d): universo de España de 94 tickers (6 de la lista inicial no existen en Yahoo: ECR, GCO, LRE, NHH, TL5, URB). DCF con **filtro de sensatez** decidido por el usuario: fuera si WACC < perpetuo + 3 puntos, valor terminal > 85 % o crecimiento de ventas > 25 %; la ficha no lo aplica. Con las hipótesis por defecto casi todo salía infravalorado (betas bajas de Yahoo → WACC 4-7 %). Listas en api/_listas.js (revisar cuando cambien los índices).
- Hecho fase 3 (2026-11-21, aa4158d), solo EE. UU.: pestaña «Subidas de rating» (subidas de recomendación de las últimas 7 sesiones en Dow + Nasdaq 100, Yahoo upgradeDowngradeHistory, caché 6 h; firma, recomendación, objetivo, potencial; «Hoy» = día natural UTC). «Compras de insiders»: **por decisión del usuario, botón** a Dinero inteligente › Insiders › Mayores compras en vez de repetir la tabla. Cuadrado con Ficha › Analistas (UNH TD Cowen 402→455, +33,9 %; CSCO HSBC 120→133, +46,7 %).

## 13. Dinero inteligente — HECHO: Insiders (bloque 11a, 6683a0d) y Superinversores (bloque 11b, c5e2608)

Referencia: secciones Analistas, Insiders, Institucionales y Congreso de AITerminal (todas con FMP). Decidido el 2026-11-20, sin código todavía.
- **Sección nueva «Dinero inteligente»** en la app.
- **Insiders: sí.** Operaciones de directivos de Yahoo (módulo insiderTransactions), que también hay en España (META 150, SAN.MC 20). Pestañas: mis valores (cartera y seguimiento), mayores compras y buscador por ticker. «Últimas del mercado» solo para EE. UU., con los formularios 4 de la SEC.
- Hecho (2026-11-21, 6683a0d): Insiders con Mis valores (6 meses), Mayores compras (90 días; cartera, seguimiento, Dow, Nasdaq 100 y España; caché 24 h) y Buscar; Ficha › Directivos con resumen de 6 meses. «Últimas del mercado» (formularios 4 de la SEC) **fuera por decisión del usuario**: la SEC exige nombre y correo de contacto en cada petición; habrá que decidirlo de nuevo para los 13F (11b).
- **Analistas: no se hace** (los cambios de rating y precios objetivo de cada valor ya van en la ficha, apartado 7).
- **Superinversores (13F): sí, como Dataroma** (https://www.dataroma.com/m/holdings.php?m=BRK). Lista fija de sus 83 superinversores (nombre + CIK de la SEC), copiada una vez. Datos de los 13F de la SEC (data.sec.gov, gratis; comprobado con Berkshire, último 13F-HR del 16/11/2026), no de Dataroma. Pantallas: cartera (valor, % de la cartera, acciones, precio declarado, precio actual de Yahoo y diferencia), actividad (compras, aumentos, reducciones y ventas comparando con el trimestre anterior) e historial. CUSIP → ticker con OpenFIGI (gratis), guardando la conversión.
- Hecho (2026-11-21, c5e2608): Superinversores con lista (último 13F, valor, posiciones y 3 mayores; búsqueda y orden) y detalle (Cartera, Actividad e Historial de 8 trimestres). Los 83 de Dataroma tienen 13F; algunos presentan con otro nombre (Ackman: Pershing Square Inc.; Einhorn: DME Capital; Pabrai: Dalal Street; Cooperman a su nombre; Fundsmith LLP). Variable **SEC_USER_AGENT** (ya en Vercel y en .env.local). AKO, Baupost y Aquamarine declaran en miles pese a la norma de 2023: se corrige si la mediana del precio implícito es menor de 1 $ (marcado †). Tickers OpenFIGI: CUSIP y CINS (Chubb), como mucho 100 por gestor. Lista en frío: unos 32 s (maxDuration 60 en vercel.json). Berkshire cuadrado a mano con la SEC: 304.196.581.325 $, 30 posiciones, Apple 24,95 %, AmEx 15,16 %, Coca-Cola 11,32 %.
- **Congreso: aparcado (decisión 2026-11-20: dejarlo de momento).** Fuentes descartadas: Pelosi Tracker (app comercial con registro, sin API pública) y la web de Quiver (ToS). Quiver API Hobbyist: 30 $/mes o 300 $/año (oferta Black Friday hasta el 27/11/2026: 120 $ el primer año); solo si la vía gratuita falla. Vía gratuita: declaraciones oficiales de la Cámara (índice anual + PDF de cada operación); el Senado (eFD) exige aceptar condiciones y es más frágil.
- **Prueba del Congreso (2026-11-20):** índice 2026 de la Cámara (disclosures-clerk.house.gov/public_disc/financial-pdfs/2026FD.zip, 66 KB): 1.866 declaraciones, 477 de operaciones (tipo P). Octubre: 45 → 44 descargadas (ptr-pdfs/2026/{DocID}.pdf). 35 electrónicas (DocID empieza por 2): texto legible con pypdf, 217 operaciones con ticker; formato estable «Nombre (TICKER) [ST]», tipo P/S, fechas e importe en rango ($1,001 - $15,000). Las que no traen ticker son bonos y fondos. 9 en papel (DocID empieza por 9): escaneadas, sin texto (≈20 %; harían falta OCR o dejarlas fuera). Senado (efdsearch.senate.gov): responde 403 a descargas automáticas → descartado sin Quiver. La ley de EE. UU. prohíbe usar estas declaraciones con fines comerciales; para uso personal no hay problema.

## 14. Índice de miedo y codicia en Cartera — HECHO (bloque 9b, 14378c4)

Referencia: https://terminalinvest.netlify.app/miedo.html. Decidido el 2026-11-20: **en Cartera se usa su fórmula tal cual**, sin prueba previa.
- 5 indicadores del mercado de EE. UU., cada uno puntuado de 0 a 100 frente a lo que ha hecho en los dos últimos años (0 = el nivel de más miedo, 100 = el de más codicia); el índice es la media de los cinco:
  1. Impulso: S&P 500 frente a su media de 125 sesiones.
  2. Volatilidad: VIX frente a su media de 50 sesiones.
  3. Amplitud: % de los 11 ETF de sectores (XLK, XLV, XLF, XLY, XLP, XLI, XLE, XLU, XLRE, XLB, XLC) por encima de su media de 50 sesiones (este va directamente en %).
  4. Demanda de refugio: rentabilidad de SPY menos TLT en 20 sesiones.
  5. Bonos basura: diferencial high yield de FRED (BAMLH0A0HYM2).
- Tramos: miedo extremo 0-24, miedo 25-44, neutral 45-55, codicia 56-75, codicia extrema 76-100.
- Pantalla: valor de hoy con su tramo y frase, comparación con la sesión anterior, hace 1 semana, 1 mes y 1 año, gráfico histórico (3 m, 6 m, 1 a, 2 a) y tarjeta por indicador con su dato y explicación. Nota de que no es el índice de CNN.
- Datos: Yahoo (^GSPC o SPY, ^VIX, ETF de sectores, TLT) y FRED. Comprobar cuánta historia da FRED de la serie high yield; si falta para el percentil de 2 años, buscar sustituto (p. ej. HYG frente a IEF).
- Resultado (2026-11-20): FRED da BAMLH0A0HYM2 desde el 21-11-2023. Se mantiene FRED: hoy hay ventana completa de 2 años; en la parte antigua del gráfico de 2 años se usa la historia que haya (mínimo 1 año). Código: api/miedo.js, src/lib/miedo.js, MiedoCodicia.jsx.
- En JJTrading va el termómetro propio, con prueba pendiente: ver inversor-ibex/mejoras-jjtrading.md.

## 15. Mejoras de la pantalla Cartera (pendiente, sin empezar)

Referencia: Carteras de AITerminal (pestañas cartera, resumen, analítica, ingresos y rebalanceo). Comparado el 2026-11-20 con Cartera, Resumen y Posición de la app.
- Mantener lo que la app ya hace mejor: todo en €, ganancia separada en precio y divisa, coste al tipo BCE de cada compra y Declaración, XIRR, stop/objetivo/analistas por posición, avisos de concentración y filtro por bolsa.
- **Sí:**
  1. **Dividendos:** cobros de los próximos 12 meses (anunciados y estimados), media mensual, rentabilidad y rentabilidad sobre coste, calendario con fecha ex-dividendo y de pago, y tabla por posición (dividendo por acción, ingreso anual, % de los ingresos, pagos al año). Importes brutos. **HECHO (7c, commit d41017f).** Yahoo no da el importe del dividendo anunciado: se toma dividendo anual / pagos al año.
  2. **Comparación con un índice:** cartera frente al IBEX o el SPY a 1 m, 3 m, 6 m, 1 a y 2 a; volatilidad, peor caída, beta y contribución de cada posición. No copiar su «simulación» con las posiciones de hoy. **HECHO (7d, commit eaefffb).**
  3. **Movimientos de hoy en €:** cuánto ha ganado o perdido cada valor hoy, ordenado. **HECHO (7b, con mapa de la cartera; commit 17e70e7).**
  4. **Metas:** patrimonio objetivo o dividendos al mes, cuánto llevas y cuándo lo alcanzarías al ritmo actual. **HECHO (7d, commit eaefffb).**
- **No:** rebalanceo; importar/exportar CSV y aportaciones de liquidez.
- **Por decidir (cambios de experiencia de uso):** modo Sencilla/Avanzada; cabecera en una frase («Tu cartera vale… · ganados sobre… invertidos · Hoy…»); botones grandes de Comprar y Vender; lista simple de 4 columnas (valor, acciones, vale hoy, ganancia) que se despliega al tocar.
- Antes de cambiar la pantalla, revisar con capturas en ordenador e iPhone (la comparación se hizo leyendo el texto).
- **Ideas 5 y 6 (decididas 2026-11-21): HECHO (commit 0580ba3).** Detalle:
  5. **Selector Hoy / Total en la vista Sencilla.** Hoy por defecto: Valor · Vale hoy · Hoy € y %, de más ganancia a más pérdida. Total: Valor · Vale hoy · Ganancia total € y %, como ahora. «Acciones» pasa al desplegable para que quepa en el iPhone. Mismo selector que la vista Avanzada en el móvil (Hoy · Total · Objetivo · Analistas). Convive con Resumen › Hoy, no lo sustituye.
  6. **Quitar el Detalle de la posición y llevarlo a la Ficha (camino B).** Nueva pestaña de la Ficha «Mi posición», solo si tienes acciones de ese valor: lotes (editar y borrar), coste en € de los lotes en divisa, efecto precio y efecto divisa, sector manual y notas. Condiciones:
     - Desde la Cartera, «Detalle» abre la Ficha directamente en «Mi posición».
     - Lo de diario se queda en el desplegable de la Cartera: vender, notas (botón «Notas (N)» con la última), barras de rango del día y de 52 semanas con stop y objetivo, y **editar stop y objetivo ahí mismo**.
     - En la vista Avanzada del ordenador, el panel que se abre bajo la fila se reduce a lo del desplegable más un enlace a «Mi posición».
     - «Mi posición» enseña primero los datos propios (Firestore), sin esperar a Yahoo.

## 16. Colores y mapa de mercado (pendiente, sin empezar)

Referencia: «Mapa del mercado» de AITerminal. Decidido el 2026-11-20: toda la propuesta aceptada.
- **Una escala de color única para toda la app**, 5 tonos de −3 % a +3 % (rojo fuerte, rojo apagado, gris, verde apagado, verde fuerte), como variables CSS. Colores apagados salvo en los extremos. Usarla en: variación de hoy en Cartera, sectores y bolsas del Resumen, rentabilidad mensual (apartado 8), señales técnicas (apartado 11), movimientos de hoy (apartado 15) y el mapa. Mantener siempre el signo + / −.
- **Color de fondo** (casilla teñida con texto blanco en negrita) donde tenga sentido, no solo color de letra.
- **Mapa (treemap):** color según la variación de hoy. Tres pestañas (decidido 2026-11-20, sin Europa): **EE. UU.** (~50 mayores del S&P 500, tamaño por capitalización), **España** (IBEX 35, tamaño por capitalización) y **Mi cartera** (solo las posiciones compradas, no el seguimiento; tamaño por peso en la cartera). Una consulta a Yahoo en lote por pestaña. Al tocar una casilla, ir a la ficha del valor. En iPhone, las casillas pequeñas solo con el ticker y el % al tocar. **HECHO (9a, commit e98d949; menú Mercado › Mapa).**
- **Revisar la paleta general:** algo más de color en cabeceras y pestañas sin perder la limpieza actual. **HECHO:** paleta azul, letra Inter y escala de 5 tonos (c2ca768, 2026-11-20); restos del cobre antiguo quitados (190c6cf, 2026-11-21): avisos en un solo ámbar (--warn oscurecido a #855c00, 5:1 o más), bandas y objetivo destacado en azul; el cobre solo queda en la zona Europa.
- **Modo oscuro** (hoy no existe), aprovechando el cambio a variables de color.

## 17. Menús, decisiones cerradas y orden de trabajo (2026-11-20)

### Ficha de valor (sustituye a la estructura del apartado 3)
| Menú | Submenús |
| --- | --- |
| Resumen | Vistazo (con señales técnicas, apartado 11, y gráfico mejorado, apartado 10) · La empresa |
| Mi posición | Lotes y P/L · Stop y objetivo · Cuaderno |
| Precio | Técnico y niveles (apartado 9) · Rentabilidad mensual (apartado 8) |
| Finanzas | Resultados (BPA real frente al estimado y próxima fecha; datos que ya se descargan) · Dividendos (historial de pagos del valor; mismos datos que el apartado 15) |
| Valoración | Valor justo (FCF actual + DCF, apartado 6) |
| Analistas (antes «Analistas y noticias») | Consenso (apartado 7) |
| Directivos (antes «Propiedad»; sin submenús) | Operaciones de directivos del valor (apartado 13) |

Se borran: Mi posición › Calculadora (ya existe la pantalla Posición), Precio › Gráfico, Precio › Frente al sector, Finanzas › Estados financieros y Evolución, Valoración › Competidores, Noticias, Propiedad › Accionistas y Fondos, y el menú Documentos (SEC).

### Menú principal de la app
| Grupo | Pantallas |
| --- | --- |
| Mi cartera | Cartera · Posición · Seguimiento · Resumen (+ pestañas Rentabilidad frente al índice, Dividendos y Hoy con movimientos en € y mapa de tu cartera; Metas) · Valoración · Declaración |
| Mercado (nuevo) | Mapa (EE. UU. y España) · Miedo y codicia |
| Búsqueda de ideas (nuevo) | Radar técnico · Ideas |
| Dinero inteligente (nuevo) | Insiders · Superinversores |
| Empresa | Ficha de valor |

iPhone: 4 botones fijos abajo (Cartera, Resumen, Seguimiento, Ficha) y un botón «Más» con el resto.

### Decisiones cerradas
- Radar técnico: fórmula corregida del apartado 11, confirmada.
- Cartera: se hacen los 4 cambios de experiencia de uso (modo Sencilla/Avanzada, cabecera en una frase, botones grandes de Comprar y Vender, lista simple de 4 columnas desplegable). **HECHO (7a, commit c59b7fd).**
- DCF (el usuario lo deja a mi criterio): va **al lado** de la valoración FCF actual, con un selector «Modelo: Tu FCF / DCF estándar» como AITerminal. La FCF actual no se toca porque la usa la pantalla Valoración de la cartera. Tipo sin riesgo: bono de EE. UU. a 10 años (^TNX) para valores en USD; **Bund alemán a 10 años** para valores en euros (FRED, serie mensual de la OCDE). Todas las hipótesis son editables en pantalla.
- Bollinger, ATR y soportes/resistencias: commit 7d640da en la rama ficha-valor (sin subir).

### Orden de trabajo propuesto
1. Limpieza de menús de la ficha y del menú principal (con «Más» en iPhone).
2. Escala de color y paleta (apartado 16), porque la usan casi todos los bloques.
3. Gráfico de cotización (10).
4. Sección Técnico y señales en la ficha (9 y parte del 11).
5. Rentabilidad mensual (8).
6. Analistas (7) y Finanzas › Resultados y Dividendos.
7. Mejoras de Cartera y Resumen (15) y mapa de tu cartera.
8. DCF (6).
9. Mercado: mapa EE. UU. y España (16) y miedo y codicia (14). HECHO (9a e98d949, 9b 14378c4).
10. Búsqueda de ideas: radar (11) e ideas (12). HECHO: radar (10a a03721a), ideas fases 1 y 2 (10b 9c2d01d) y fase 3 (aa4158d).
11. Dinero inteligente: insiders y superinversores (13). HECHO: Insiders (11a 6683a0d) y Superinversores (11b c5e2608).
12. Modo oscuro (16). **Aplazado por el usuario (2026-11-21): no hacerlo de momento.**
13. Listas de valores: editor en Búsqueda de ideas › Listas de valores (Dow, Nasdaq 100, España, IBEX 35 del mapa; máx. 100 por lista; cambios en Firestore settings/listas, comunes a todos) y nota «Lista mantenida a mano · revisada en nov. 2026 · Editar» en Ideas, Insiders › Mayores compras y Mapa › España. Listas fijas ahora en src/lib/listasBase.js. HECHO (2026-11-21, b2edf27). Pendiente del usuario: probar Guardar.
Antes de empezar cada bloque: criterios de aceptación para confirmar.
