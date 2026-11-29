# Mi Matriz

https://lucianomejia.github.io/mi-matriz/

Calculadora de matrices en un lienzo infinito, con el estilo de Mi Group.

- Tarjetas de matrices que se mueven libremente; los resultados quedan **conectados** y se recalculan al instante.
- Arrastra el punto azul de una matriz: suéltalo en el vacío para elegir una operación o sobre otra matriz para sumar, multiplicar o resolver.
- **Fracciones exactas** (o decimales con un toque).
- Determinante, inversa, transpuesta, Gauss-Jordan, rango, traza, potencias, sistemas `A·X = B` (incluye infinitas soluciones) y valores propios.
- **Paso a paso** con cada operación entre filas, escrito en **LaTeX** (MathJax).
- **Métodos a elegir**: determinante (Gauss, cofactores, Sarrus, Montante), inversa (Gauss-Jordan, adjunta) y sistemas (Gauss-Jordan, Gauss, Cramer, inversa).
- **Gráficas conectadas**: transformación 2D y 3D animada, sistema de rectas (con solución, cruces y cortes con los ejes), vectores y mapa de calor. Zoom con rueda, pellizco o botones.
- **Compartir**: la app, el lienzo como enlace (`#lienzo=…`) o una gráfica como imagen.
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
| `vendor/mathjax/` | MathJax 3 (SVG) para las fórmulas, licencia Apache 2.0 |
| `sw.js`, `manifest.webmanifest` | App instalable y sin conexión |

Versión 1.2.0 · Hecho por José Luciano Mejía Arias
