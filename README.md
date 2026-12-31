# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Piezas especiales](#piezas-especiales)
  - [Piezas no estándar](#piezas-no-estándar)
  - [Récords](#récords)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Piezas especiales** cada 5 líneas: Bomba, Rayo, Tinte, Gravedad y Congelar.
- **Piezas no estándar**: pentominós (+, U, Y) ocasionales, un bloque 1×1 de recompensa tras un Tetris y una pieza 3×3 hueca como reto.
- **Pausa** y **Game Over** con opción de reinicio.
- **Pantalla de inicio** y **tabla de récords local** (top 5 con nombre, mejor combo y líneas máximas) guardada en `localStorage`.
- **Tema oscuro / claro**: botón en la esquina superior derecha (por defecto oscuro); la preferencia se guarda en `localStorage`.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P`       | Pausar / reanudar                 |
| `Enter`   | Empezar partida (pantalla de inicio) / guardar nombre del récord |

---

## Piezas especiales

Cada **5 líneas** acumuladas aparece en `NEXT` una pieza especial: un bloque **1×1** blanco con un icono. Se mueve, rota y cae como cualquier pieza, pero al fijarse **no se queda en el tablero**: aplica su efecto (elegido al azar) en la celda donde aterriza.

| Pieza       | Efecto                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| 💣 Bomba    | Destruye el área 3×3 centrada en la celda donde cae.                                                     |
| ⚡ Rayo     | Limpia la fila y la columna completas de esa celda (cruz).                                               |
| 🎨 Tinte    | Elimina todos los bloques del color sobre el que cae (si cae al suelo, el color más abundante).          |
| ⬇ Gravedad | Compacta cada columna hacia abajo eliminando los huecos.                                                 |
| ❄ Congelar | Detiene la caída automática durante 5 s (el soft/hard drop siguen funcionando; la pausa detiene el reloj). |

Cada bloque destruido por una especial suma **10 × nivel** puntos. Los bloques destruidos no cuentan como líneas, pero si el efecto deja filas completas (p. ej. tras Gravedad) se limpian y puntúan de forma normal (si son más de 4 a la vez, se puntúan en bloques de 4: p. ej. 6 líneas = 800 + 300). El panel `ESPECIAL` indica cuántas líneas faltan, qué especial viene o el tiempo de congelación restante.

---

## Piezas no estándar

Además de las 7 piezas clásicas, pueden aparecer piezas fuera de lo habitual. Se mueven, rotan y se fijan igual que el resto, y sus bloques se quedan en el tablero.

| Pieza                 | Forma                    | Cuándo aparece                                                        |
| --------------------- | ------------------------ | --------------------------------------------------------------------- |
| Pentominó **+**       | Cruz de 5 bloques        | 10 % de probabilidad por pieza, repartido entre +, U e Y.            |
| Pentominó **U**       | U de 5 bloques           | Ídem.                                                                 |
| Pentominó **Y**       | Barra de 4 con un saliente | Ídem.                                                               |
| **Single** 1×1        | Un único bloque          | Siempre como siguiente pieza tras limpiar 4 o más líneas de una vez.  |
| **3×3 hueca**         | Anillo de 8 bloques      | 3 % de probabilidad por pieza, solo a partir del nivel 2.             |

La pieza hueca es un **reto**: su agujero central queda cerrado, así que esa fila no se puede completar hasta que se limpie la de encima o una especial lo abra. No da puntos extra. Si coinciden una especial y un single pendientes, sale primero la especial y el single en la pieza siguiente.

---

## Récords

Al cargar la página se muestra una **pantalla de inicio** con la tabla de récords; la partida empieza al pulsar **Jugar** o `Enter`.

- Se guardan las **5 mejores puntuaciones** (nombre, puntos, líneas, nivel, combo y fecha) en `localStorage` bajo la clave `tetris-records`.
- Al terminar una partida, si la puntuación es mayor que 0 y entra en el top 5, aparece un campo para escribir el nombre (máx. 12 caracteres; se recuerda el último usado en `tetris-last-name`). Al guardar (botón o `Enter`) la fila de esa partida se resalta en la tabla. Si no entra, la tabla se muestra igualmente.
- **Combo**: número de piezas fijadas seguidas que limpian al menos una línea (una pieza que no limpia ninguna lo reinicia a 0). Se registra el **mejor combo** y las **líneas máximas** de una partida; ambos se actualizan en cada game over, entre o no la puntuación en el top.
- El botón **Borrar récords** (pantalla de inicio y game over) pide confirmación y vacía la tabla, el mejor combo y las líneas máximas.
- Si los datos guardados están corruptos o `localStorage` no está disponible, la tabla se trata como vacía.

---

## Cómo funciona

El juego se compone de tres archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Un overlay de inicio (`#start-overlay`) con la tabla de récords y el botón **Jugar**.
- Un overlay para los estados **PAUSA** y **GAME OVER** (este último incluye el campo de nombre y la tabla de récords).

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color que identifica la pieza: 1–7 las estándar y 9–13 las no estándar (el 8 es el bloque de las especiales, que nunca se queda en el tablero).
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: el nivel sube cada 10 líneas; la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Piezas especiales** (`specialPiece`, `activateSpecial`): bloque 1×1 con valor de celda `8`; `lockPiece()` aplica su efecto en lugar de `merge()` y después sigue el flujo normal (`clearLines` → `spawn`).
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja con `globalAlpha = 0.2`.

### Flujo del juego

```
showStartScreen()                   → pantalla de inicio con récords
  └─ Jugar / Enter → init()

init()
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over**, que actualiza los récords (`showGameOverRecords()`).

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (dark theme)
├── game.js         # Toda la lógica del Tetris (~300 líneas)
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `COLORS`       | Paleta de colores por tipo de pieza      | 13 colores            |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropInterval` | Velocidad inicial de caída en ms         | `1000`                |
| `SPECIAL_EVERY` | Líneas entre piezas especiales          | `5`                   |
| `FREEZE_MS`    | Duración de Congelar en ms               | `5000`                |
| `SPECIAL_BLOCK_SCORE` | Puntos por bloque destruido (× nivel) | `10`             |
| `PENTOMINO_CHANCE` | Probabilidad de que una pieza sea pentominó | `0.10`        |
| `HOLLOW_CHANCE` | Probabilidad de la pieza 3×3 hueca       | `0.03`                |
| `HOLLOW_MIN_LEVEL` | Nivel desde el que aparece la pieza hueca | `2`              |
| `RECORDS_MAX`  | Tamaño de la tabla de récords            | `5`                   |
| `NAME_MAX`     | Longitud máxima del nombre del récord    | `12`                  |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
