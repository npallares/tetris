# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Idioma

En este repositorio todo va en español: respuestas al usuario, comentarios de código, textos de la UI, documentación y mensajes de commit.

## Proyecto

Tetris en JavaScript vanilla + HTML5 Canvas. Sin dependencias, sin `package.json`, sin build, sin tests ni linter. La UI y los textos están en español.

## Ejecutar

```bash
python3 -m http.server 8000   # luego abrir http://localhost:8000
# o simplemente: xdg-open index.html
```

No hay suite de tests: los cambios se verifican abriendo el juego en el navegador.

## Arquitectura

Tres archivos: `index.html` (DOM: canvas del tablero, panel HUD, overlay), `style.css` (tema oscuro) y `game.js` (toda la lógica, script clásico sin módulos, en `'use strict'`).

Puntos de `game.js` que conviene conocer antes de tocarlo:

- **Estado global mutable**: `board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId` se declaran con `let` a nivel de archivo y `init()` los reinicia todos (también lo usa el botón Reiniciar). Cualquier estado nuevo debe resetearse en `init()`.
- **Celdas = índice de color**: tanto `board` como las matrices de `PIECES` guardan `0` (vacío) o el tipo de pieza 1–7, que es a la vez el índice en `COLORS`. `PIECES[0]` y `COLORS[0]` son `null` a propósito; `randomPiece()` asume exactamente 7 tipos.
- **Piezas como matrices cuadradas**: la rotación es `rotateCW` (transponer + invertir) y `tryRotate` aplica *wall kicks* simples probando desplazamientos `[0, -1, 1, -2, 2]` en X. No es SRS.
- **`collide(shape, ox, oy)`** es la única comprobación de colisión; permite `y < 0` (filas por encima del tablero) y se usa para movimiento, rotación, ghost y detección de game over.
- **Flujo de fijado**: `lockPiece()` → `merge()` → `clearLines()` (actualiza líneas, puntuación, nivel y `dropInterval`) → `spawn()` (si la nueva pieza colisiona al aparecer → `endGame()`).
- **Game loop**: `loop(ts)` con `requestAnimationFrame` acumula `dt` en `dropAccum` y baja una fila al superar `dropInterval`; redibuja todo el tablero en cada frame (`draw()`). La pausa cancela el rAF y la reanudación reinicia `lastTime`.
- **Render**: `drawBlock(context, x, y, colorIndex, size, alpha)` sirve tanto para el tablero como para la vista previa (`drawNext`, cuadrícula fija de 4×4 de 30 px en un canvas de 120×120).
- **HUD**: `updateHUD()` escribe en los elementos del DOM; hay que llamarlo tras cambiar `score/lines/level`.

## Acoplamientos a tener en cuenta

- Las dimensiones del `<canvas id="board">` en `index.html` (300×600) deben coincidir con `COLS × BLOCK` y `ROWS × BLOCK` de `game.js`.
- Los IDs del DOM (`board`, `next-canvas`, `score`, `lines`, `level`, `overlay`, `overlay-title`, `overlay-score`, `restart-btn`) se buscan al cargar `game.js`; renombrarlos exige cambiar ambos archivos.
- La lista de controles del panel en `index.html` y la tabla de controles del `README.md` deben mantenerse sincronizadas con el `keydown` de `game.js`.
- Fórmulas documentadas en el README (puntuación `[0,100,300,500,800] × nivel`, +2/celda en hard drop, +1/fila en soft drop, nivel cada 10 líneas, `dropInterval = max(100, 1000 − (level−1)·90)`): si se cambian, actualizar también el README.

## Comportamientos actuales a tener presentes

- Al reanudar desde la pausa (`togglePause`) no se vuelve a ocultar el overlay.
- `endGame()` se llama desde dentro de `loop` (vía `lockPiece` → `spawn`) y cancela el rAF, pero `loop` vuelve a pedir otro frame justo después, así que el bucle sigue corriendo tras el Game Over.
