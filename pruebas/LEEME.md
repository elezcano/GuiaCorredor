# Pruebas de navegador

Abren la web en Chromium, como lo haría un usuario, y comprueban que lo que ya funcionaba sigue funcionando. GitHub las ejecuta en cada cambio (trabajo `pruebas` de `.github/workflows/publicar.yml`). **Si alguna falla, la web no se publica.**

| Archivo | Qué comprueba |
|---|---|
| `funcional.cjs` | Portada, mapa, planificador, fichas de paso y de tramo, sin errores de JavaScript ni recursos rotos |
| `informe.cjs` | Informe de viaje (HU-45): puente no habilitado, festivos, alternativa por Sico, resumen de WhatsApp, PDF, móvil claro y oscuro |
| `informe-resumen.cjs` | Informe resumido (HU-80): el PDF ocupa una sola hoja A4 por Jama y por Sico, bloques, enlace al completo, móvil claro y oscuro |
| `fiabilidad.cjs` | Disponibilidad del paso (HU-97; antes «Fiabilidad»): cálculo de días (cierre, solo carga, sin datos, pendientes) y bloque en la ficha y el informe |
| `cruces.cjs` | Tiempos de cruce (decisión 41): países de cada paso, filtros, uno por navegador y día, mediana, mínimo de 3 y volumen alto |
| `vigia.cjs` | Vigía (decisión 42): fuente atrasada como aviso, fuente caída como fallo y sin comentarios repetidos |
| `servicio.cjs` | Cómo de fiables somos (decisión 39): cobertura, retraso, registro, bitácora y la página `/fiabilidad/` |
| `sentido.cjs` | Sentido del cruce (HU-105): botón «⇄», orden de controles y partes, sentido en la URL y enlaces del planificador |
| `fichas-paso.cjs` | Fichas de paso (HU-65 a HU-68): hora local, «abierto ahora», controles, botón Llamar y novedades |
| `parte-chile.cjs` | Parte de Chile (decisión 47): el lector saca Jama y Sico del mensaje real del 28/11, no mezcla otros complejos, no duplica, no inventa y no carga partes de más de 7 días |
| `partes.cjs` | Partes por organismo (HU-73): fecha, hora, antigüedad, «sin parte cargado» y aviso a partir de 48 h |

## Por qué no fallan solas con el paso del tiempo

- **Datos fijos:** se construye una copia de la web con `pruebas/datos/` en lugar de `data/`. Editar los datos reales no rompe las pruebas; los datos reales los revisa `npm run check`.
- **Fecha y reloj fijos:** la web de pruebas se construye con `FECHA_HOY=2026-11-15` y el navegador ve siempre el 15/11/2026 a las 20:30 (Madrid).

## Ejecutarlas en local

```bash
npm install
npm install --no-save playwright@1.63.0 && npx playwright install chromium
npm run pruebas
```

El resultado es una línea por prueba (✓ o ✗ con los fallos). Las capturas quedan en la carpeta temporal (`SALIDA` para cambiarla). En GitHub, si algo falla, las capturas se guardan 7 días como artefacto `capturas-pruebas`.

## Al añadir una historia

1. Escribe `pruebas/<nombre>.cjs` con `require('./comun.cjs')` (`B`, `lanzar`, `captura`, `fin`).
2. Si la historia añade campos a los datos, actualiza `pruebas/datos/` con un ejemplo de esos campos.
3. `npm run pruebas` debe terminar con «Las N pruebas pasan».


## Solo algunas pruebas

`npm run pruebas -- diseno portugues` ejecuta solo las que empiezan por esos nombres.

## diseno.cjs (V2)

En móvil (390), tablet (820) y escritorio (1440): sin scroll lateral, filas de botones en una línea, menú lateral (escritorio y tablet) o inferior (móvil), iconos de Tabler (24, trazo 2, `currentColor`), botones de al menos 44 px, señal de carril en cada paso del tablero, modo noche y vistas de consulta en una pantalla. Deja capturas `diseno-*.png` en la carpeta de capturas.

## documentacion.cjs (25/11/2026)

Sin navegador. Comprueba que la documentación es confiable: cada enlace relativo de los `.md` lleva a un archivo que existe, cada ancla (`#…`) es un título real del documento y las decisiones de `docs/decisiones.md` van numeradas sin huecos. Si se mueve o se renombra un documento, esta prueba dice qué enlaces hay que cambiar.

## integridad.cjs (auditoría del 25/11/2026, decisión 34)

Prueba de construcción, sin navegador: copia los datos de prueba, los modifica y construye la web aparte. Comprueba que un aviso oficial de cierre de Chile cierra el cruce (Jama), que un aviso oficial leído automáticamente en la carretera de acceso lo deja «Con restricciones» (Sico) y que, con la web oficial caída, un paso cerrado por el vigilante mantiene su estado y dice que la fuente no responde (Pozo Hondo). Con `GUARDAR=1` deja la copia construida para revisarla.

## lados.cjs (decisión 31)

Estado por lado del paso: Sico abierto con parte argentino y Chile «sin avisos» (Chile informa por aviso); Jama, con estado de prensa, sigue «Sin confirmar». Horario aparte del estado («cierra en…», «Fuera de horario · abre…»). Cotizar envía a su formulario de Google (se intercepta el envío: no llega nada a la hoja real), confirma «Solicitud enviada» y cuenta el evento en GoatCounter sin nada de lo escrito. Anunciarme también envía a su formulario. Sin script de estadísticas fuera de la web publicada.

## Decisión 45 (en funcional.cjs, fiabilidad.cjs, partes.cjs y lados.cjs)

La ficha tiene dos plegables y los partes de cada país y la disponibilidad están dentro de «Historial y fuentes»; cada lado dice quién y cuándo («parte del 12 nov · comprobado hoy»). «Fuentes que vigilamos» es una fila por país. El calendario no muestra «Qué falta por verificar». `/operacion/` es `noindex`, tiene sus tablas y los pendientes, y no sale en el menú ni en el pie.

## Tres niveles de comprobación

| Nivel | Qué | Cuándo |
|---|---|---|
| `npm run check` | Datos reales: esquemas, fuentes, fechas, enlaces internos | En cada PR y publicación |
| `npm run pruebas` | Código, en navegador, con datos fijos (estas pruebas) | En cada PR y publicación: si fallan, no se publica |
| `scripts/humo.mjs` (Vigía) | La web publicada de verdad: páginas, tablero, formularios de Google que aceptan respuestas, GoatCounter, vigilante y publicación al día | Tras cada publicación y cada 6 h. Si falla, abre el issue «Vigía: la web publicada tiene fallos»; si se arregla, lo cierra |

En local: `HUMO_URL=http://localhost:4321 node scripts/humo.mjs --sin-externos` (sin Google ni GitHub).
