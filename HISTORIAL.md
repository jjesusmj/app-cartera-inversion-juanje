# Historial de Cartera

Bloque de traspaso entre sesiones. Lo más reciente arriba.

## JJ Valoraciones — barra precio/valor, «Resumen final» y origen del método — 7 dic 2026

### Hecho
- **Barra «precio / valor»**, en la tabla (120 px), en la tarjeta del iPhone y grande en el Resumen y en el Resumen final.
  - Escala fija de 0,5 a 1,5 veces el valor intrínseco, medida sobre la referencia.
  - Cuatro tramos: verde oscuro hasta tu precio máximo; verde claro hasta VI × 0,9; amarillo hasta VI × 1,1; rojo después.
  - Raya negra en el valor y punto negro con anillo blanco en la cotización.
  - Si la cotización se sale de la escala, el punto se queda en el borde y lo dicen el texto emergente y una nota bajo la barra grande.
- **«Resumen final»:**
  - Cuatro tarjetas: cotización con «en vivo», «mercado cerrado» o «sin conexión»; valor y precio máximo; margen frente al que pides; CAGR hasta el último cierre, con años, tramo del semáforo y puntos por dividendos.
  - Banda del veredicto.
  - «¿Cómo de barata está hoy?» con la barra grande.
  - Tabla horizontal por ejercicio fiscal real, con el ejercicio en curso resaltado y la primera columna fija en el iPhone.
  - «Por qué sale este resultado», con el múltiplo justo paso a paso.
- La ventana **Resumen** usa las mismas tarjetas, la banda y la barra grande.
- **«Origen del método»:** botón «i Origen» junto al título y enlace al pie de la ficha.
  - Resumen con palabras propias del artículo de Ale Inversor (6 dic 2026) y en qué se diferencia JJ Valoraciones.
  - Enlaces al artículo y a la herramienta.
  - No se copia el texto ni las imágenes del artículo: son de su autor y el repositorio es público.
- Ficha más ancha (1040 px). La tabla sigue cabiendo a 1440 px con el menú lateral: celdas con 3 px de margen lateral.
- Probado en local con la app real y Firestore simulado: 1440 px sin desplazamiento; 390 px sin desplazamiento horizontal de página.
- Pruebas: 243, todas pasan; build correcto.

## JJ Valoraciones — cierre de pendientes (reglas v6) — 7 dic 2026

### Hecho
- **Regla 18** (`valor.js`): un múltiplo con valor negativo o nulo (hoy o algún año) queda fuera de la mediana de la regla del 40 % y del cálculo. Un múltiplo sobre una magnitud negativa no da precio. El respaldo del 40 % también mide su mediana solo con valores positivos.
- **Regla 19** (`automatica.js`): utilities reguladas = sector Utilities salvo los productores independientes (venden a precio de mercado; por eso VST no cambia).
  - Pesos PER 60 / EV-EBIT 40 / EV-FCF 0. El EV/FCF no se calcula, así tampoco entra en la mediana: es una exclusión de raíz, no a mano.
  - El −2 por deuda solo pasa de 6 veces el EBITDA (en vez de 3).
  - Clase «utility» en la ficha.
- `REGLAS_VERSION` = 6: las valoraciones guardadas se recalculan solas.
- Antes → después (escenario base):
  - IBE.MC: 3,94 € (−510 %, solo EV/EBIT) → 9,39 € (−156 %, PER + EV/EBIT). PER justo 10,5x → 12,5x. El mercado paga 26x.
  - ELE.MC: 22,19 € → 22,89 €.
  - NEE: sin valorar → 63,60 $ (−37,5 %, solo PER; su EV/EBIT sale negativo).
  - RDDT (regla 18): 44,39 $ con baja confianza → 88,13 $ (−10,5 %).
  - TEF.MC: mismo valor, pero ahora marcada «baja confianza».
- **C14:** pestaña «Resumen final» en la ficha: cotización y de cuándo es, valor, margen, precio máximo, CAGR, dividendo y rentabilidad, valor de cada año y «por qué sale este resultado».
- **C7:** la pantalla Valoraciones dice a qué hora se actualizaron las cotizaciones.
- **C8:** si falla la descarga de precios, se queda el último precio y la pantalla lo avisa (también por valor, si solo falla alguno). Probado en local forzando un error 500 en `/api/prices`.
- **C16:** medido con la app real (menú lateral de 220 px) y Firestore simulado.
  - A 1440 px la tabla se pasaba 45 px. Arreglado: «automática · no revisada» va en dos líneas y ahora cabe justa.
  - Por debajo (1280 px) la tabla se desplaza dentro de su marco, no la página.
- La columna «¿Cuenta?» de la ficha distingue entre «no se calcula», «negativo o cero», «marcado» y «se aleja >40 %».
- Pruebas: 243, todas pasan; build correcto.

### Fallos conocidos
- ENEL.MI no se valora: el BPA del consenso (0,7) no cuadra con el de 12 meses (0,1).
- Sin tema oscuro (C17): lo decide Juanje.

## JJ Valoraciones — fase 4: buscador doble — 7 dic 2026

### Hecho
- Buscador en la pantalla Valoraciones (`src/components/BuscadorValoraciones.jsx`; funciones puras en `src/lib/buscarValores.js`).
  - Desde 2 letras muestra dos grupos.
  - **Tu universo:** al momento (1-2 ms); busca por ticker, empresa (sin acentos) e industria o sector.
  - **Mercado:** buscador de Yahoo (`/api/search-symbol`, la misma ruta que `SymbolSearch`).
    - Solo bolsas de la app y sin lo que ya está en tu universo.
    - Guarda en memoria cada respuesta.
    - Probado en local: 330-420 ms.
- `/api/search-symbol`: si Yahoo solo da bolsas que la app no maneja, repite con las dos primeras palabras del nombre legal. Así «Inditex» encuentra ITX.MC (Yahoo daba solo Fráncfort, Toronto…). También mejora el buscador global.
- C10 comprobado en local: encuentra NVDA, Inditex (ITX.MC), ITX.MC, Iberdrola (IBE.MC), LVMH (MC.PA), ASML y Ferrari (RACE y RACE.MI).
- **Empresa de fuera del universo:**
  - Se valora al momento (0,4-0,6 s en local) y sale marcada «valoración rápida automática · no revisada».
  - Abre Resumen y Ficha. No se guarda en Firestore.
  - «Añadir a seguimiento» abre el formulario de Seguimiento ya relleno (flujo existente). Al guardarla pasa al universo, se valora y se guarda como las demás.
- Probado en local con una página de prueba (Firestore simulado, rutas reales):
  - 390 px: sin desplazamiento horizontal; opciones y botones de 44 px.
  - 1440 px: sin desplazamiento.
- Pruebas: 241, todas pasan; build correcto.

### Fallos conocidos
- **Iberdrola** sale con valor 3,94 € (−510 %), con dos causas:
  - Las eléctricas muy endeudadas salen castigadas por EV/EBIT.
  - La mediana de la regla del 40 % cuenta también valores negativos (su EV/FCF da −0,25). Hay que decidir si se excluyen.
- Sin tema oscuro (C17).
- Sin pestaña «Resumen final» en la ficha (C14). El Resumen es una ventana aparte.

## JJ Valoraciones — revisión de la regla del 40 % con AMD — 7 dic 2026
- No es un error. Cada comprobación tiene su propia mediana:
  - Hoy: PER 158,9 · EV/EBIT 97,9 · EV/FCF 53,1. La mediana es EV/EBIT y pasa solo él (EV/FCF −46 %, PER +62 %).
  - Suma de 5 años: PER 3.559 · EV/EBIT 1.696 · EV/FCF 3.422. La mediana es EV/FCF y pasan PER y EV/FCF.
- Ningún múltiplo pasa las dos. Entra el respaldo con el de menor desvío máximo (EV/FCF) y AMD sale marcada «baja confianza».
- Margen −750 %: a 451 $, AMD cotiza a 64 veces el BPA ajustado de 12 meses (7,06) y a unas 200 veces el FCF* (3.531 M tras restar 1.500 M de SBC). El consenso espera que el BPA se duplique el año 2.
- El valor de hoy solo mira los 12 meses. El valor a 5 años es de 1.473 $ por acción, de ahí la CAGR del 33,7 %.
- Prueba nueva con los números de AMD. Total: 239 pruebas.

## JJ Valoraciones — EBITA y crecimiento por ejercicios (reglas versión 5) — 7 dic 2026
- **Regla 16:** el EV/EBIT usa el EBITA, es decir, el EBIT sin extraordinarios más la amortización de intangibles de compras. Se aplica al EBIT de hoy, al margen de proyección y al ROIC.
- **Regla 17:** el crecimiento g del múltiplo justo (y el del consenso en la fiabilidad) va desde el BPA del último ejercicio cerrado, en la base del consenso, hasta el año 5. Los 12 meses solo cuentan para el valor de hoy.
- Pruebas: 238, todas pasan; build correcto.
- Antes del BPA ajustado → v4 → v5 (valor · margen · CAGR):
  - AMD: 71,09 · −535 % · 32,2 % → 53,07 · −750 % · 33,7 % → igual. Solo cuenta el EV/FCF por la regla del 40 %.
  - AVGO: 160,05 · −98 % · 48,9 % → 121,56 · −161 % · 53,1 % → 156,00 · −103 % · 41,5 %.
  - JNJ: 187,31 · −43 % · 7,1 % → 165,13 · −62 % · 3,1 % → 179,74 · −49 % · 5,0 %.
  - PEP: 80,14 · −72 % · −5,1 % → 56,05 · −147 % · −11,6 % → 77,79 · −78 % · −6,2 %.
- Valoradas: 33 de 38.

## JJ Valoraciones — BPA en la base del consenso (reglas versión 4) — 7 dic 2026

### Hecho
- **BPA ajustado:** beneficio sin extraordinarios + amortización de intangibles de compras × (1 − impuestos), entre las acciones. Se usa en el BPA de hoy y en el histórico.
- **Contraste** del BPA del último ejercicio con el BPA real que da el consenso (`yearAgoEps` de Yahoo):
  - Diferencia ≤ 5 %: misma base, no se cambia nada.
  - Entre 5 % y 50 %: aviso en la ficha. Manda el del consenso: el BPA de hoy y el histórico se pasan a su base y se les aplica el crecimiento del consenso (como hace la referencia).
  - Más del 50 %: el dato del consenso no es creíble (HPE: ×2,9) y se usa el propio.
- Pruebas: 236, todas pasan; build correcto.
- Resultado antes → después (valor · margen · CAGR):
  - AMD: 71,09 · −535 % · 32,2 % → 53,07 · −750 % · 33,7 %.
  - AVGO: 160,05 · −98 % · 48,9 % → 121,56 · −161 % · 53,1 %.
  - JNJ: 187,31 · −43 % · 7,1 % → 165,13 · −62 % · 3,1 %.
  - Ninguna de las tres sube. El PER de hoy sí sube, pero:
    - En AMD y AVGO la regla del 40 % deja solo EV/FCF.
    - En JNJ, partir de un BPA más alto baja el crecimiento y el PER justo (de 22,5x a 19x).
  - PEP y ENI.MI también bajan: el BPA de 12 meses en la base del consenso supera al consenso del año 1 recortado por fiabilidad, y el crecimiento sale cercano a 0 o negativo.
- Pendiente: decidir si el EBIT del EV/EBIT también se ajusta (sin amortización de compras) y si g se mide desde el último ejercicio en vez de los 12 meses.

## JJ Valoraciones — casos raros (reglas versión 3) — 7 dic 2026
Rama `jj-valoraciones`. Decididas como lo haría un analista; cada regla está en `automatica.js` / `valor.js` y se ve en la ficha (Supuestos).

### Hecho
1. **Regla del 40 % sin ningún múltiplo:** cuenta el que menos se aleja de la mediana (peor desvío entre hoy y la suma de 5 años). Si se alejan los tres, EV/EBIT. Marca «valoración de baja confianza» en tabla, tarjeta y ficha. **Bancos:** solo PER, sin la regla.
2. **Cíclicas:** hace falta una caída del EBIT > 40 % **y** de las ventas > 15 % (ventas de 10 años de EDGAR en EE. UU.). AMD, HPE y MRVL dejan de ser cíclicas.
3. **ROIC sin compras:** (EBIT + amortización de intangibles) × (1 − t) / (capital invertido − fondo de comercio − intangibles), con datos de Yahoo.
4. **Deuda con normas de EE. UU.:** deuda financiera sin arrendamientos, porque su alquiler ya resta en el EBITDA. Así no se cuentan dos veces. Con NIIF (Europa) sigue la deuda total.
   - MCD: la deuda neta baja de 53.342 M a unos 39.000 M y desaparece el −2 por deuda > 3× EBITDA.
   - El patrimonio negativo no rompe el ROIC, porque el capital invertido sigue siendo positivo (deuda > patrimonio negativo).
5. **Histórico del BPA negativo:** cuenta 0 % en los años 3-5 si el consenso del año 2 crece (MC.PA, NKE, TSLA).
6. **Mediana del PER en Europa:** precio diario de Yahoo / BPA del último ejercicio publicado, con los ejercicios disponibles (unos 4). Hace falta al menos un año de cotizaciones.
7. **Fiabilidad sin sorpresas:** «sin datos», sin recorte (antes ×0,88).
8. **ADR:** las acciones de las cuentas anuales se pasan a acciones equivalentes (TSM: ÷5).
9. `SEC_USER_AGENT` está en Vercel (producción y vista previa). No se tocó.
10. Pruebas: 234, todas pasan; build correcto. Valoradas con la cartera real: 33 de 38 de Juanje y 2 de 2 de Almudena.

### Sin valorar (correcto)
- ASTS, CLR.MC y CRWV: sin crecimiento.
- SPCX: pérdidas.
- ANT: múltiplo justo negativo.

### Fallos conocidos / pendiente de revisar
- **BPA de hoy frente a BPA del consenso:**
  - El BPA de hoy es el normalizado de Yahoo (resta la amortización de las compras); el del consenso suele ser «ajustado» (no la resta).
  - Por eso AMD, AVGO y JNJ salen bajas.
  - Arreglo posible: sumar la amortización de intangibles al BPA de hoy.
- **Calidad defensiva con poco crecimiento (MCD, PEP):**
  - La tabla da un PER justo de 12-17x con g del 3-5 %, y la mediana de 26x solo entra en el optimista.
  - Es la regla de la referencia.
- **TSLA, NKE y RDDT:** salen muy sobrevaloradas por múltiplos; es lo que dan las reglas.
- La mediana europea cubre unos 4 años, no 5.
- Seguimos sin poder ver la vista previa sin iniciar sesión en Vercel.

## JJ Valoraciones — fase 5 (datos reales gratis) — 7 dic 2026
Rama `jj-valoraciones` (sin unir a `main`).

### Hecho
- Ruta `api/_rutas/valoracion-datos.js` (dentro de la única función `api/[ruta].js`). Datos gratis:
  - Yahoo Finance: cuentas anuales y de 12 meses, balance, consenso del año en curso y el siguiente, +5 años, sorpresas del BPA, dividendos, próximos resultados.
  - SEC EDGAR (solo EE. UU., necesita `SEC_USER_AGENT`): acciones diluidas y EBIT de hasta 10 años.
  - Frankfurter para cambio de moneda.
- `src/lib/valoraciones/automatica.js` (función pura): convierte esos datos en una valoración con las reglas acordadas. Cada valoración guarda sus reglas, fuentes y avisos y sale marcada «automática · no revisada».
- Guardado en Firestore en `valoraciones/{titular}/tickers/{ticker}`. Se aparta del `valoraciones/{titular}/{ticker}` pedido porque Firestore no acepta esa ruta como documento.
- Se recalcula si falta, si tiene más de 7 días, si ya salieron resultados nuevos o si cambian las reglas (`REGLAS_VERSION`, ahora 2). Botón «Actualizar valoración» en la ficha. Cotización cada 60 s con el mercado abierto.
- Ficha con pestañas nuevas: Estados financieros, Múltiplos históricos y Seguimiento.
- Arreglos tras probar con la cartera real (versión 2 de las reglas):
  - Acciones de EDGAR por debajo de un millón (MCD las declara en millones): se usa Yahoo. Si no, manda EDGAR, porque suma todas las clases (Yahoo da una sola en GOOG y DELL).
  - Consenso del BPA que no cuadra con el de 12 meses (×0,25 a ×4):
    - Si lo explica la moneda (ADR como TSM), se deshace la conversión.
    - Si no, la empresa no se valora y se dice el motivo.
  - Sin +5 años ni histórico del BPA (pérdidas al inicio, como UBER): los años 3-5 usan el crecimiento del consenso del año 2.
  - No se valora, con el motivo, si el múltiplo justo sale ≤ 0, si no queda ningún múltiplo tras la regla del 40 % o si el valor sale ≤ 0.
- Pruebas: 228 en `npm test`, todas pasan; build correcto.
- Prueba con la cartera y el seguimiento reales, en local y sin escribir en Firestore:
  - Juanje: 26 de 38 valoradas.
  - Almudena: 2 de 2 (ORCL y FN).

### Sin valorar (motivo)
- Ningún múltiplo aprovechable tras la regla del 40 %: AMZN, ANT, NKE, NVDA, RDDT, SAN.MC, TSLA, VST.
- Sin crecimiento a 5 años, ni histórico, ni consenso positivo: ASTS, CLR.MC, CRWV.
- Beneficio y EBIT negativos: SPCX.

### Fallos conocidos
- Valores muy bajos que hay que revisar (margen muy negativo):
  - AMD, HPE y MRVL: salen cíclicas por el EBIT de 10 años de EDGAR.
  - AMD: el ROIC queda bajo por el fondo de comercio de Xilinx.
  - MCD y PEP: penalizan la mucha deuda y el ROIC.
  - MC.PA y JNJ: PER justo bajo.
- Europa: el histórico de Yahoo es corto, así que no hay mediana del PER de 5 años («—»). El múltiplo justo usa solo tabla y puntos.
- Fiabilidad: solo con unas 4 sorpresas del BPA (datos limitados). Sin sorpresas (MC.PA, TEP.PA) es baja por prudencia.
- La vista previa escribe en el Firestore real (colección nueva `valoraciones`).
- Ver la vista previa de Vercel pide iniciar sesión.

### Siguiente paso
- Revisión de Juanje de las valoraciones y de los casos raros.
- Después, fase 4: buscador doble.

## JJ Valoraciones — fase 2 (motor de cálculo) — 7 dic 2026
Rama `jj-valoraciones` (sin unir a `main`). Especificación y criterios C1-C19: Claude Doc «JJ Valoraciones · Fase 1».

### Hecho
- `src/lib/valoraciones/`: funciones puras, sin red ni interfaz.
  - `valor.js`: FCF*, valor por múltiplo (PER, EV/EBIT, EV/FCF), regla del 40 % sobre la suma de 5 años, media ponderada, valor hoy y al cierre de cada año, margen, precio máximo, veredicto INF/JUS/SOB, escenario ponderado 50/25/25.
  - `cagr.js`: XIRR por bisección (−99 % a 500 %), flujos con dividendo prorrateado, CAGR con y sin dividendos.
  - `multiploJusto.js`: PER tabla, f_ROIC, puntos (tope +3), base/optimista/pesimista, EV/EBIT, redondeo a 0,5; pesos por perfil.
  - `fiabilidad.js`: nota 0-100 y factor de recorte.
  - `dividendo.js`: dividendo estimado con topes.
- `tests/valoraciones.test.js` (20 pruebas, en `npm test`). Resultados frente a la referencia:
  - META VI hoy 708,38 (esperado 708,38); V_PER 770,32; V_EBIT 665,03.
  - META CAGR 20,822 % (esperado 20,82 %). FICO CAGR 14,996 % (esperado 14,996 %).
  - Múltiplo justo META 23,5 / pesimista 20,0 / EV/EBIT 19,5; FICO 24,0 / 38,0 / 20,5 / 19,0. Todo cuadra.

### Reglas decididas el 7 dic 2026 (Juanje pidió decidirlas como un analista profesional)
1. **Sorpresa del BPA:** 50 + 50 × s / 7,5, entre 0 y 100. En el S&P 500 la sorpresa media de 5 años es +7,5 % (FactSet). Cumplir justo vale 50.
2. **Desvío de ventas en años cerrados (con signo):** si es ≥ 0, 100; si es negativo, 100 + 20 × d (−5 % da 0).
3. **Recortes de fiabilidad:** se suman (medio + exigente = −10 %).
4. **Primer dividendo:** solo cuentan los de fecha ex posterior a hoy. Sin calendario, por trimestres que faltan hasta el cierre.
5. **Caja hundida y deuda > 2× EBITDA a la vez:** PER 15 / EV/EBIT 70 / EV/FCF 15.
6. **f_ROIC:** 0 hasta el 8 %; recta hasta 0,25 al 10 %; recta hasta 1 al 30 %.
7. **Regla del 40 %:** mediana de los tres, también el marcado «no usar». Se aplica al valor de hoy y a la suma de 5 años.
- Caso MMM añadido: VI hoy 140,75 (esperado 140,75), CAGR 3,589 % (esperado 3,589 %).

### Fase 3 (en curso) — menú Valoraciones
- Nueva entrada «Valoraciones» en el menú (Mi cartera; en iPhone, dentro de «Más»). Componente `src/components/JJValoraciones.jsx`.
- Universo: acciones de Cartera y Seguimiento del titular activo.
- Lee la colección `valoraciones` de Firestore (un documento por ticker; formato descrito en `src/lib/valoraciones/modelo.js`). Solo lectura. Hoy no hay ninguna guardada: todas salen «sin valorar» hasta la fase 5.
- Tabla con 12 columnas (empresa y tamaño, veredicto, barra precio/valor, margen, CAGR, múltiplo de salida, PER fwd, datos a, cotización, 52 semanas, fiabilidad, Resumen y +). Escenarios Base/Pesimista/Optimista/Ponderado. Margen editable (25 % por defecto, guardado en el navegador). Orden por margen, CAGR, tamaño y empresa.
- Resumen (historia, múltiplos, valor, precio máximo, modelo año a año) y ficha con pestañas Valoración, Escenarios, Supuestos y Fuentes.
- iPhone: tarjetas en vez de tabla. Comprobado con datos de prueba (fuera del repo): 390 px sin desplazamiento horizontal y botones de 44 px; en ordenador a 1440 px la tabla cabe (1138 px de 1140).

### Pendiente
- Fase 3, lo que falta: pestañas de la ficha con Estados financieros, Múltiplos históricos y Seguimiento (necesitan los datos de la fase 5); tema oscuro (la app aún no tiene); cotización cada 60 s.
- Fase 4: buscador doble (tu universo + todo el mercado) y valoración rápida.
- Fase 5: datos reales gratis (Yahoo / SEC EDGAR) para la cartera y el seguimiento.
- Sin hacer: modelo de tres estados, BPA normalizado de cíclicas, «si un año está hundido usar el siguiente».

### Fallos conocidos
- Ninguno. El veredicto usa una tolerancia de 1e-9 para que un margen del 10 % exacto cuente como INF.

### Siguiente paso
- Revisión de Juanje de la vista previa en ordenador e iPhone. Después, fase 4 (buscador doble) o fase 5 (datos reales) para que dejen de salir «sin valorar».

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
