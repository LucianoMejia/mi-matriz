# Guía de diseño

Este proyecto sigue el estilo de Mi Group (tokens de mi-qr, skill `estilo-mi-pizarra`) y las reglas de las skills de Emil Kowalski.

- Antes de tocar la interfaz, usa `apple-design` y `emil-design-eng`.
- Para animaciones nuevas usa `animate`; para probar en móvil, `mobile-native`; para datos extremos, `break-ui`.

Reglas rápidas:
- Tipografía del sistema (`--font-ui`, `--font-display`, `--font-mono`); tracking negativo en títulos grandes.
- Colores solo desde los tokens de `body` y `body.dark` en `styles.css`.
- Curvas `--ease-out`, `--ease-in-out` y `--ease-drawer`; animaciones de UI por debajo de 300 ms.
- `:active { transform: scale(0.97) }` en todo lo que se presiona; hover solo dentro de `@media (hover: hover) and (pointer: fine)`.
- No pongas texto del usuario en `innerHTML`; usa `textContent`.
- El cálculo vive en `engine.js` (sin DOM, se prueba con Node). La interfaz en `script.js`.
- Versión en los `?v=` de `index.html` y en `sw.js`; las novedades en el modal `#newsModal`.

Sitio publicado: https://lucianomejia.github.io/mi-matriz/ (repo `LucianoMejia/mi-matriz`; la carpeta local se llama `mi-matrix-calculator`).

Flujo de cambios (Mi Group):
- Tras cada cambio de interfaz, republicar la vista previa privada en el mismo artifact: https://claude.ai/artifact/BMfnWB4zmB4dYM4afSsqao (slug `53de29f0-0151-4d40-917a-a6bb323ce648`).
- Al terminar, ofrecer: commit · commit y publicar (push a main) · publicar pieza en redes (skill `publicar-proyecto`).
