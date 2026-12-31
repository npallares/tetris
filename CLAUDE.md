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

- **Estado global mutable**: `board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId` (más el estado de especiales `nextSpecialAt, specialPending, freezeLeft, flash` la recompensa `singlePending` y el combo `combo, maxCombo`) se declaran con `let` a nivel de archivo y `init()` los reinicia todos (también lo usa el botón Reiniciar). Cualquier estado nuevo debe resetearse en `init()`.
- **Celdas = índice de color**: tanto `board` como las matrices de `PIECES` guardan `0` (vacío) o el tipo de pieza, que es a la vez el índice en `COLORS`: 1–7 las estándar, 9–11 los pentominós (+, U, Y), 12 el single (`SINGLE`) y 13 la 3×3 hueca (`HOLLOW`). `PIECES[0]` y `COLORS[0]` son `null` a propósito. El valor `8` (`SPECIAL`, `COLORS[8]` blanco) es el bloque de las piezas especiales y nunca llega a `board` (`PIECES[8]` es `null`). `makePiece(type)` crea cualquier pieza; `randomPiece()` sortea con las listas `STANDARD_TYPES`/`PENTOMINO_TYPES`.
- **Piezas como matrices cuadradas**: la rotación es `rotateCW` (transponer + invertir) y `tryRotate` aplica *wall kicks* simples probando desplazamientos `[0, -1, 1, -2, 2]` en X. No es SRS.
- **`collide(shape, ox, oy)`** es la única comprobación de colisión; permite `y < 0` (filas por encima del tablero) y se usa para movimiento, rotación, ghost y detección de game over.
- **Flujo de fijado**: `lockPiece()` → `merge()` → `clearLines()` (actualiza líneas, puntuación, nivel y `dropInterval`) → `spawn()` (si la nueva pieza colisiona al aparecer → `endGame()`).
- **Piezas especiales**: cada `SPECIAL_EVERY` líneas `clearLines()` marca `specialPending` y `spawn()` genera `specialPiece()` (1×1 con campo `special`). En `lockPiece()` se llama a `activateSpecial()` en lugar de `merge()`. Congelar usa `freezeLeft`, descontado con `dt` en `loop()` (así se detiene en pausa).
- **Piezas no estándar**: `randomPiece()` da la hueca con `HOLLOW_CHANCE` si `level >= HOLLOW_MIN_LEVEL`, si no un pentominó con `PENTOMINO_CHANCE`, si no una estándar. `clearLines()` marca `singlePending` al limpiar 4+ líneas. En `spawn()` la prioridad para `next` es especial > single > aleatoria.
- **Game loop**: `loop(ts)` con `requestAnimationFrame` acumula `dt` en `dropAccum` y baja una fila al superar `dropInterval`; redibuja todo el tablero en cada frame (`draw()`). La pausa cancela el rAF y la reanudación reinicia `lastTime`.
- **Render**: `drawBlock(context, x, y, colorIndex, size, alpha)` sirve tanto para el tablero como para la vista previa (`drawNext`, cuadrícula fija de 4×4 de 30 px en un canvas de 120×120).
- **Inicio y récords**: al cargar no se llama a `init()` sino a `showStartScreen()` (overlay `#start-overlay`); Jugar/Enter → `startGame()` → `init()`, que oculta el overlay de inicio. Antes de la primera partida `current` es `undefined`: el `keydown` (solo atiende Enter mientras se ve el inicio, y nada si `!current`) y el toggle de tema (no llama a `draw()`) lo comprueban. El `keydown` ignora eventos cuyo destino es un `<input>` (campo de nombre). Los récords viven en `localStorage['tetris-records']` (`{ top: [{nombre, puntos, lineas, combo, nivel, fecha}], mejorCombo, maxLineas }`, validados en `loadRecords()`; datos corruptos → vacío) y el último nombre en `tetris-last-name`. `lockPiece()` usa el valor devuelto por `clearLines()` (líneas limpiadas) para el combo. `endGame()` llama a `showGameOverRecords()`, que actualiza `mejorCombo`/`maxLineas` y muestra el formulario de nombre si la puntuación entra en el top. Los nombres se pintan siempre con `textContent`.
- **HUD**: `updateHUD()` escribe en los elementos del DOM; hay que llamarlo tras cambiar `score/lines/level`.

## Acoplamientos a tener en cuenta

- Las dimensiones del `<canvas id="board">` en `index.html` (300×600) deben coincidir con `COLS × BLOCK` y `ROWS × BLOCK` de `game.js`.
- Los IDs del DOM (`board`, `next-canvas`, `score`, `lines`, `level`, `overlay`, `overlay-title`, `overlay-score`, `restart-btn`, `special-status`, `start-overlay`, `play-btn`, `start-records`, `start-records-extra`, `start-clear-btn`, `gameover-records`, `name-form`, `name-input`, `over-records`, `over-records-extra`, `over-clear-btn`) se buscan al cargar `game.js`; renombrarlos exige cambiar ambos archivos.
- La lista de controles del panel en `index.html` y la tabla de controles del `README.md` deben mantenerse sincronizadas con el `keydown` de `game.js`.
- Fórmulas documentadas en el README (puntuación `[0,100,300,500,800] × nivel`, +2/celda en hard drop, +1/fila en soft drop, nivel cada 10 líneas, `dropInterval = max(100, 1000 − (level−1)·90)`, especial cada 5 líneas, +10 × nivel por bloque destruido por una especial, pentominó 10 %, hueca 3 % desde nivel 2, single tras 4+ líneas, top 5 de récords con nombre de hasta 12 caracteres, combo = fijados seguidos que limpian ≥1 línea): si se cambian, actualizar también el README.

## Comportamientos actuales a tener presentes

- Al reanudar desde la pausa (`togglePause`) no se vuelve a ocultar el overlay.
