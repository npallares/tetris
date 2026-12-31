'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
  '#ffffff', // 8 - bloque especial (nunca queda en el tablero)
  '#f06292', // 9 - pentominó + (rosa)
  '#a1887f', // 10 - pentominó U (marrón)
  '#aed581', // 11 - pentominó Y (lima)
  '#b0bec5', // 12 - single 1×1, recompensa por Tetris (gris azulado)
  '#7986cb', // 13 - 3×3 hueca, reto (índigo)
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  null,                                        // 8 - especial (sin forma fija)
  [[0,9,0],[9,9,9],[0,9,0]],                  // + (pentominó)
  [[10,0,10],[10,10,10],[0,0,0]],             // U (pentominó)
  [[0,0,0,0],[11,11,11,11],[0,11,0,0],[0,0,0,0]], // Y (pentominó)
  [[12]],                                      // single 1×1
  [[13,13,13],[13,0,13],[13,13,13]],          // 3×3 hueca
];

// Piezas no estándar
const STANDARD_TYPES = [1, 2, 3, 4, 5, 6, 7];
const PENTOMINO_TYPES = [9, 10, 11];
const SINGLE = 12;               // recompensa tras limpiar 4+ líneas a la vez
const HOLLOW = 13;               // pieza reto
const PENTOMINO_CHANCE = 0.10;   // probabilidad de que una pieza sea pentominó
const HOLLOW_CHANCE = 0.03;      // probabilidad de la pieza hueca...
const HOLLOW_MIN_LEVEL = 2;      // ...a partir de este nivel

const LINE_SCORES = [0, 100, 300, 500, 800];

// Piezas especiales: bloque 1×1 que aplica un efecto al fijarse y se consume
const SPECIAL = 8;               // valor de celda / índice en COLORS
const SPECIAL_EVERY = 5;         // aparece una especial cada N líneas
const FREEZE_MS = 5000;          // duración de Congelar
const SPECIAL_BLOCK_SCORE = 10;  // puntos por bloque destruido (× nivel)
const FLASH_MS = 200;            // duración del destello de celdas destruidas
const SPECIALS = {
  bomba:    { nombre: 'Bomba',    icono: '💣' },
  rayo:     { nombre: 'Rayo',     icono: '⚡' },
  tinte:    { nombre: 'Tinte',    icono: '🎨' },
  gravedad: { nombre: 'Gravedad', icono: '⬇' },
  congelar: { nombre: 'Congelar', icono: '❄' },
};
const SPECIAL_KEYS = Object.keys(SPECIALS);

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');
const specialStatusEl = document.getElementById('special-status');
const pauseMenu = document.getElementById('pause-menu');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const controlsToggleBtn = document.getElementById('controls-toggle-btn');
const pauseControls = document.getElementById('pause-controls');
const startLevelSelect = document.getElementById('start-level');

// Nivel inicial de la próxima partida (1–10); preferencia guardada en localStorage,
// no se resetea en init()
const START_LEVEL_KEY = 'startLevel';
const MAX_START_LEVEL = 10;
const RESUME_INPUT_DELAY = 150;  // ms en los que se ignoran teclas de juego tras reanudar
let startLevel = 1;

// Color de la cuadrícula, cacheado desde la variable CSS --grid
let gridColor;

// Aplica el tema ('dark' | 'light'); es una preferencia de UI, no se resetea en init()
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === 'light' ? '🌙' : '☀️';
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim();
}

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
// Estado de piezas especiales
let nextSpecialAt, specialPending, freezeLeft, flash;
// Recompensa pendiente por Tetris
let singlePending;
// Nivel con el que empezó la partida actual y bloqueo de teclas tras reanudar la pausa
let gameStartLevel, inputBlockedUntil;

function loadStartLevel() {
  let value = 1;
  try { value = parseInt(localStorage.getItem(START_LEVEL_KEY), 10); } catch (e) { /* almacenamiento no disponible */ }
  return value >= 1 && value <= MAX_START_LEVEL ? value : 1;
}

function speedForLevel(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function makePiece(type) {
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function randomPiece() {
  if (level >= HOLLOW_MIN_LEVEL && Math.random() < HOLLOW_CHANCE) return makePiece(HOLLOW);
  if (Math.random() < PENTOMINO_CHANCE) return makePiece(pick(PENTOMINO_TYPES));
  return makePiece(pick(STANDARD_TYPES));
}

function specialPiece() {
  const special = SPECIAL_KEYS[Math.floor(Math.random() * SPECIAL_KEYS.length)];
  return { type: SPECIAL, shape: [[SPECIAL]], special, x: Math.floor(COLS / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    // Una especial (p. ej. Gravedad) puede completar más de 4 filas: se puntúan en bloques de 4
    score += (Math.floor(cleared / 4) * LINE_SCORES[4] + LINE_SCORES[cleared % 4]) * level;
    // El nivel nunca baja del nivel inicial elegido para la partida
    level = Math.max(gameStartLevel, Math.floor(lines / 10) + 1);
    dropInterval = speedForLevel(level);
    if (cleared >= 4) singlePending = true;
    while (lines >= nextSpecialAt) {
      specialPending = true;
      nextSpecialAt += SPECIAL_EVERY;
    }
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  if (current.special) activateSpecial();
  else merge();
  clearLines();
  spawn();
}

// Borra las celdas ocupadas de la lista; devuelve las que realmente se borraron
function destroyCells(cells) {
  const destroyed = [];
  for (const [x, y] of cells) {
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS || !board[y][x]) continue;
    board[y][x] = 0;
    destroyed.push([x, y]);
  }
  return destroyed;
}

function mostFrequentColor() {
  const counts = new Array(COLORS.length).fill(0);
  for (const row of board) for (const v of row) if (v) counts[v]++;
  let best = 0;
  for (let i = 1; i < counts.length; i++) if (counts[i] > counts[best]) best = i;
  return best;
}

function compactColumns() {
  for (let c = 0; c < COLS; c++) {
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r][c]) {
        const v = board[r][c];
        board[r][c] = 0;
        board[write][c] = v;
        write--;
      }
    }
  }
}

function activateSpecial() {
  const cx = current.x, cy = current.y;
  let targets = [];
  switch (current.special) {
    case 'bomba':
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          targets.push([cx + dx, cy + dy]);
      break;
    case 'rayo':
      for (let c = 0; c < COLS; c++) targets.push([c, cy]);
      for (let r = 0; r < ROWS; r++) if (r !== cy) targets.push([cx, r]);
      break;
    case 'tinte': {
      // Color objetivo: el bloque sobre el que cae, o el más frecuente si cae al suelo
      let color = cy + 1 < ROWS ? board[cy + 1][cx] : 0;
      if (!color) color = mostFrequentColor();
      if (color)
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++)
            if (board[r][c] === color) targets.push([c, r]);
      break;
    }
    case 'gravedad':
      compactColumns();
      break;
    case 'congelar':
      freezeLeft = FREEZE_MS;
      break;
  }
  const destroyed = destroyCells(targets);
  if (destroyed.length) {
    score += destroyed.length * SPECIAL_BLOCK_SCORE * level;
    flash = { cells: destroyed, until: performance.now() + FLASH_MS };
  }
}

function spawn() {
  current = next;
  if (specialPending) {
    specialPending = false;
    next = specialPiece();
  } else if (singlePending) {
    singlePending = false;
    next = makePiece(SINGLE);
  } else {
    next = randomPiece();
  }
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  if (freezeLeft > 0) specialStatusEl.textContent = `❄ ${(freezeLeft / 1000).toFixed(1)}s`;
  else if (current && current.special) specialStatusEl.textContent = `${SPECIALS[current.special].icono} ${SPECIALS[current.special].nombre}`;
  else if (next && next.special) specialStatusEl.textContent = `Next: ${SPECIALS[next.special].nombre}`;
  else specialStatusEl.textContent = `en ${nextSpecialAt - lines} líneas`;
}

function drawSpecialIcon(context, x, y, key, size) {
  context.font = `${Math.floor(size * 0.6)}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#222';
  context.fillText(SPECIALS[key].icono, x * size + size / 2, y * size + size / 2 + 1);
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.special) drawSpecialIcon(ctx, current.x, current.y, current.special, BLOCK);

  // destello de celdas destruidas por una especial
  const now = performance.now();
  if (now < flash.until) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * (flash.until - now) / FLASH_MS})`;
    for (const [x, y] of flash.cells) ctx.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
  }

  // congelado: tinte azulado + cuenta atrás
  if (freezeLeft > 0) {
    ctx.fillStyle = 'rgba(100,180,255,0.12)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#90caf9';
    ctx.fillText(`❄ ${(freezeLeft / 1000).toFixed(1)}s`, canvas.width / 2, 8);
  }
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  if (next.special) drawSpecialIcon(nextCtx, offX, offY, next.special, NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

// Quita el foco del botón/selector del menú para que Space/Enter no lo vuelvan a activar
function blurMenuFocus() {
  if (pauseMenu.contains(document.activeElement)) document.activeElement.blur();
}

function openPauseMenu() {
  if (gameOver || paused) return;
  paused = true;
  cancelAnimationFrame(animId);
  pauseControls.classList.add('hidden');
  controlsToggleBtn.setAttribute('aria-expanded', 'false');
  startLevelSelect.value = String(startLevel);
  pauseMenu.classList.remove('hidden');
}

function resumeGame() {
  if (!paused || gameOver) return;
  paused = false;
  blurMenuFocus();
  pauseMenu.classList.add('hidden');
  inputBlockedUntil = performance.now() + RESUME_INPUT_DELAY;
  lastTime = performance.now();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

function togglePause() {
  if (paused) resumeGame();
  else openPauseMenu();
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  if (freezeLeft > 0) {
    // Congelar: la caída automática se detiene (el temporizador no corre en pausa)
    freezeLeft = Math.max(0, freezeLeft - dt);
    updateHUD();
  } else {
    dropAccum += dt;
  }
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  // endGame() no puede cancelar el frame en curso: hay que cortar el bucle aquí
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  gameStartLevel = startLevel;
  level = gameStartLevel;
  paused = false;
  gameOver = false;
  inputBlockedUntil = 0;
  dropInterval = speedForLevel(level);
  dropAccum = 0;
  lastTime = performance.now();
  nextSpecialAt = SPECIAL_EVERY;
  specialPending = false;
  singlePending = false;
  freezeLeft = 0;
  flash = { cells: [], until: 0 };
  current = null;
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  blurMenuFocus();
  pauseMenu.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    e.preventDefault();
    return;
  }
  // Con el menú abierto las teclas no mueven la pieza (Space/Enter/Tab actúan sobre el menú)
  if (paused || gameOver) return;
  if (performance.now() < inputBlockedUntil) {
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);
resumeBtn.addEventListener('click', resumeGame);
pauseRestartBtn.addEventListener('click', init);

controlsToggleBtn.addEventListener('click', () => {
  const hidden = pauseControls.classList.toggle('hidden');
  controlsToggleBtn.setAttribute('aria-expanded', String(!hidden));
});

startLevelSelect.addEventListener('change', () => {
  const value = parseInt(startLevelSelect.value, 10);
  if (!(value >= 1 && value <= MAX_START_LEVEL)) return;
  startLevel = value;
  try { localStorage.setItem(START_LEVEL_KEY, String(value)); } catch (e) { /* almacenamiento no disponible */ }
});

themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(theme);
  try { localStorage.setItem('theme', theme); } catch (e) { /* almacenamiento no disponible */ }
  themeToggle.blur(); // evita que Space (caída) vuelva a activar el botón
  // Redibuja aunque el rAF esté cancelado (pausa / game over)
  draw();
  drawNext();
});

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

startLevel = loadStartLevel();
for (let i = 1; i <= MAX_START_LEVEL; i++) startLevelSelect.add(new Option(String(i), String(i)));
startLevelSelect.value = String(startLevel);

init();
