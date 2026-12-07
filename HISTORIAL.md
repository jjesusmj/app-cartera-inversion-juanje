# Historial de Cartera

Bloque de traspaso entre sesiones. Lo más reciente arriba.

## JJ Valoraciones — fase 2 (motor de cálculo) — 7 dic 2026
Rama `jj-valoraciones` (sin unir a `main`). Especificación y criterios C1-C19: Claude Doc «JJ Valoraciones · Fase 1».

### Hecho
- `src/lib/valoraciones/`: funciones puras, sin red ni interfaz.
  - `valor.js`: FCF*, valor por múltiplo (PER, EV/EBIT, EV/FCF), regla del 40 % sobre la suma de 5 años, media ponderada, valor hoy y al cierre de cada año, margen, precio máximo, veredicto INF/JUS/SOB, escenario ponderado 50/25/25.
  - `cagr.js`: XIRR por bisección (−99 % a 500 %), flujos con dividendo prorrateado, CAGR con y sin dividendos.
  - `multiploJusto.js`: PER tabla, f_ROIC, puntos (tope +3), base/optimista/pesimista, EV/EBIT, redondeo a 0,5; pesos por perfil.
  - `fiabilidad.js`: nota 0-100 y factor de recorte.
  - `dividendo.js`: dividendo estimado con topes.
- `tests/valoraciones.test.js` (17 pruebas, en `npm test`). Resultados frente a la referencia:
  - META VI hoy 708,38 (esperado 708,38); V_PER 770,32; V_EBIT 665,03.
  - META CAGR 20,822 % (esperado 20,82 %). FICO CAGR 14,996 % (esperado 14,996 %).
  - Múltiplo justo META 23,5 / pesimista 20,0 / EV/EBIT 19,5; FICO 24,0 / 38,0 / 20,5 / 19,0. Todo cuadra.

### Decisiones pendientes de Juanje (supuestos míos, documentados en el código)
1. **Escala de la sorpresa del BPA** (la referencia no la publica): sorpresa mediana ≥ 0 → 100 puntos; negativa → 100 + 20 × s (−2,5 % = 50; −5 % = 0).
2. **Escala del desvío de ventas en años cerrados** (tampoco publicada): 100 − 20 × desvío medio en % (2,5 % = 50; 5 % = 0).
3. **Recortes de fiabilidad**: se suman (nivel medio + consenso exigente = −10 %), no se multiplican.
4. **Prorrateo del primer dividendo**: por trimestres que quedan hasta el cierre (META: 1 de 4 = 25 %).
5. **Perfil de pesos** si se dan caja hundida y deuda >2× EBITDA a la vez: manda caja hundida.
6. **f_ROIC con ROIC < 10 %**: se queda en 0,25.
7. **Regla del 40 %**: la mediana usa los tres múltiplos calculables, también los marcados «no usar».

### Pendiente
- Fase 3: menú Valoraciones con tabla, escenarios, margen editable, resumen y ficha.
- Fase 4: buscador doble (tu universo + todo el mercado) y valoración rápida.
- Fase 5: datos reales gratis (Yahoo / SEC EDGAR) para la cartera y el seguimiento.
- C1 pide también MMM: no hay datos de entrada de MMM en el encargo; falta añadir su caso.
- Sin hacer: modelo de tres estados, BPA normalizado de cíclicas, «si un año está hundido usar el siguiente».

### Fallos conocidos
- Ninguno. El veredicto usa una tolerancia de 1e-9 para que un margen del 10 % exacto cuente como INF.

### Siguiente paso
- Juanje revisa las 7 decisiones pendientes y pasa los datos de entrada de MMM. Después, fase 3.

## Estado actual — 29 nov 2026
- `main` en `8f1b646` (25 nov). Mac, GitHub y Vercel tienen la misma versión.
- 103 commits desde el 11 de septiembre de 2026.
- Se decide trabajar solo desde la carpeta del Mac (ver `CLAUDE.md`).
- **Nombre unificado (29 nov):** `app-cartera-inversion-juanje` en carpeta del Mac, GitHub y Vercel. Antes: `cartera-app`, `Cartera-Inversion` y `cartera-inversion`.
- **Documentación traída de 4_Videos Claude (29 nov):** `docs/aleinversor/` (recon.md, features.csv: estudio de investmentapp-six.vercel.app) y `docs/plan-ficha-valor.md`. Sesión aparte para AleInversor en `docs/aleinversor/`. `mejoras-jjtrading.md` sigue en `4_Videos Claude/inversor-ibex` (es de JJTrading Informes).
- **Pattern Lab descartado (29 nov):** la rama `pattern-lab` (commit `038a6f4`, 26 oct) no se une a `main` y se borra de GitHub.

## Pendiente
- **Ramas ya unidas a `main`, se pueden borrar:** `ficha-valor`, `valoracion-fcf`, `irpf-por-tramos`, `euros-tr`, `prueba-ideas-visuales`.

## Fallos conocidos
- Ninguno conocido a 29 nov 2026.

## Siguiente paso
- Por decidir: borrar las 5 ramas ya unidas a `main`.

## Hecho
### Noviembre 2026
- **25 nov:** Ficha › Valoración › Histórico PER / P/FCF (EDGAR + Yahoo, cíclicas, ADR, splits, zoom por periodos, marcas de resultados, proyección). Leyenda común de la escala de 5 colores.
- **19–21 nov:** Ficha de valor completa (vistazo, diagnóstico, técnico, rentabilidad mensual, analistas, finanzas, directivos). Valor justo por DCF. Resumen › Hoy, Dividendos, Índice y Metas. Mercado › Mapa, Miedo y codicia, Sentimiento. Búsqueda de ideas (radar, ideas, listas, screener). Dinero inteligente (insiders, superinversores). Calificaciones. Cartera Sencilla. Nueva paleta azul, letra Inter. `/api` en una sola función.

### Octubre 2026
- **23 oct:** pestaña Tamaño posición y gestión de cartera, con calculadora de riesgo.
- **18 oct:** vista Objetivo con IRPF por tramos.
- **9–13 oct:** Valoración por FCF, vista Vs objetivo, Analistas, Evolución, ficha de posición desplegable.
- **4 oct:** coste real en € de Trade Republic y precio actual en €.

### Septiembre 2026
- **24–25 sep:** Yahoo como fuente única de precios, gráfico del día, rangos, sector, mejoras de iPhone.
- **13–14 sep:** icono de iPhone, filtro por bolsa, ordenar columnas en Seguimiento.
- **11 sep:** primera versión con buscador de símbolos.
