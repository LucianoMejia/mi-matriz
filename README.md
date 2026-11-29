# Mi Matriz

Calculadora de matrices en un lienzo infinito, con el estilo de Mi Group.

- Tarjetas de matrices que se mueven libremente; los resultados quedan **conectados** y se recalculan al instante.
- Arrastra el punto azul de una matriz: suéltalo en el vacío para elegir una operación o sobre otra matriz para sumar, multiplicar o resolver.
- **Fracciones exactas** (o decimales con un toque).
- Determinante, inversa, transpuesta, Gauss-Jordan, rango, traza, potencias, sistemas `A·X = B` (incluye infinitas soluciones) y valores propios.
- **Paso a paso** con cada operación entre filas.
- Escribe operaciones como `A*B + 2C`, `det(A)`, `A^-1`, `C = [1,2;3,4]`.
- Pega tablas desde Excel o Sheets; copia resultados como texto o LaTeX.
- Modo oscuro, funciona sin internet y se instala como app.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Estructura de la página |
| `styles.css` | Estilo (tokens de mi-qr) |
| `engine.js` | Motor matemático: racionales exactos, parser y operaciones con pasos. No toca el DOM |
| `script.js` | Lienzo, tarjetas, cables, menús, historial y guardado |
| `sw.js`, `manifest.webmanifest` | App instalable y sin conexión |

Versión 1.0.0
