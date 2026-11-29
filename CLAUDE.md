# Cartera — instrucciones para Claude

Lee este archivo y `HISTORIAL.md` antes de tocar nada.

## Qué es
App personal de Juanje para seguir sus inversiones: cartera y seguimiento, resumen (hoy, evolución, dividendos, índice, metas), ficha de valor, valoración (FCF, DCF, histórico PER), mercado, búsqueda de ideas, dinero inteligente y declaración IRPF con FIFO.
Se usa en ordenador y en iPhone. Todo cambio debe verse bien en los dos.

## Dónde vive
- **Carpeta de trabajo (única):** `/Volumes/WD_Black/_2_Repositorios GitHub/app-cartera-inversion-juanje` en el Mac.
- **Código e historial:** GitHub `jjesusmj/app-cartera-inversion-juanje`. Rama `main` = producción. El repositorio es **público**.
- **Publicación:** Vercel, proyecto `app-cartera-inversion-juanje` → https://cartera-inversion-puce.vercel.app. Cada subida a `main` se publica sola.
- **Datos del usuario:** Firebase Firestore.
- Nombre único en todas partes: `app-cartera-inversion-juanje` (carpeta, GitHub y Vercel). La dirección pública se mantiene.
- Copias antiguas de septiembre archivadas en `_2_Repositorios GitHub/_archivo/app-cartera-inversion-juanje_copias_sep2026`. No se usan.

## Documentación
- `docs/plan-ficha-valor.md`: plan de la ficha de valor (referencia AITerminal), con lo hecho del 19 al 21 nov.
- `docs/aleinversor/`: estudio de la web de AleInversor (investmentapp-six.vercel.app). Tiene su propio `CLAUDE.md`. Para dudas sobre esa web, abrir una sesión en esa carpeta; desde ahí no se toca el código de la app.

## Cómo está hecha
- React 18 + Vite 5. Sin framework de servidor.
- `api/[ruta].js` es la **única** función de Vercel; las rutas están en `api/_rutas/`. El plan Hobby de Vercel admite 12 funciones por despliegue: no crear ficheros nuevos de función en `api/`, añadir rutas dentro de `api/_rutas/`.
- Lógica y cálculos en `src/lib/`, interfaz en `src/components/`, pruebas en `tests/` (`node --test`).
- Fuentes de datos: Yahoo Finance (no oficial), SEC EDGAR, BCE vía Frankfurter, FRED, Dataroma.
- Variables de entorno: ver `.env.example`. Los valores reales solo en Vercel y en `.env.local`.

## Reglas de trabajo
1. **Al empezar:** `git pull` en `main` y leer `HISTORIAL.md`.
2. **Trabajar solo desde la carpeta del Mac.** No abrir sesiones en la nube para esta app: crean una copia aparte y el Mac se queda desfasado.
3. **Cambios pequeños:** directos en `main`. **Cambios grandes o de prueba:** en una rama propia; se unen a `main` cuando Juanje lo apruebe.
4. **Preguntar antes de:** cambiar el enfoque, borrar o reescribir partes que ya funcionan, o añadir funciones no pedidas. Si falta información, preguntar; no inventar datos.
5. **Antes de subir:** `npm test` y `npm run build` sin errores.
6. **Nunca subir claves ni datos personales.** El repositorio es público.
7. **Commits en español**, uno por cambio, con un título que diga qué cambia.
8. **Al terminar la sesión:** actualizar `HISTORIAL.md` (hecho, pendiente, fallos conocidos, siguiente paso) e incluirlo en el último commit.
