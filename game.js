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
// Récords
const startOverlay = document.getElementById('start-overlay');
const playBtn = document.getElementById('play-btn');
const startRecordsEl = document.getElementById('start-records');
const startRecordsExtraEl = document.getElementById('start-records-extra');
const gameoverRecordsEl = document.getElementById('gameover-records');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
const overRecordsEl = document.getElementById('over-records');
const overRecordsExtraEl = document.getElementById('over-records-extra');
const startClearBtn = document.getElementById('start-clear-btn');
const overClearBtn = document.getElementById('over-clear-btn');

const RECORDS_KEY = 'tetris-records';      // JSON { top, mejorCombo, maxLineas }
const LAST_NAME_KEY = 'tetris-last-name';  // último nombre usado al guardar
const RECORDS_MAX = 5;                     // tamaño del top
const NAME_MAX = 12;                       // longitud máxima del nombre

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
// Combo: fijados consecutivos que limpian ≥1 línea, y su máximo en la partida
let combo, maxCombo;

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
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    if (cleared >= 4) singlePending = true;
    while (lines >= nextSpecialAt) {
      specialPending = true;
      nextSpecialAt += SPECIAL_EVERY;
    }
    updateHUD();
  }
  return cleared;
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
  if (clearLines()) {
    combo++;
    maxCombo = Math.max(maxCombo, combo);
  } else {
    combo = 0;
  }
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
  showGameOverRecords();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    gameoverRecordsEl.classList.add('hidden');
    overlay.classList.remove('hidden');
  }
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
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  nextSpecialAt = SPECIAL_EVERY;
  specialPending = false;
  singlePending = false;
  freezeLeft = 0;
  flash = { cells: [], until: 0 };
  combo = 0;
  maxCombo = 0;
  current = null;
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  startOverlay.classList.add('hidden');
  gameoverRecordsEl.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  // Mientras se escribe el nombre del récord, las teclas no van al juego
  if (e.target instanceof HTMLInputElement) return;
  // Pantalla de inicio: solo Enter (arranca la partida); aún no hay pieza actual
  if (!startOverlay.classList.contains('hidden')) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); startGame(); }
    return;
  }
  if (!current) return;
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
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

themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(theme);
  try { localStorage.setItem('theme', theme); } catch (e) { /* almacenamiento no disponible */ }
  themeToggle.blur(); // evita que Space (caída) vuelva a activar el botón
  // Redibuja aunque el rAF esté cancelado (pausa / game over); antes de la primera partida no hay nada que dibujar
  if (!current) return;
  draw();
  drawNext();
});

// ---- Récords locales (localStorage) ----

function emptyRecords() {
  return { top: [], mejorCombo: 0, maxLineas: 0 };
}

function toCount(v) {
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}

// Lee y valida los récords; cualquier dato corrupto o inaccesible se trata como vacío
function loadRecords() {
  let data;
  try {
    data = JSON.parse(localStorage.getItem(RECORDS_KEY));
  } catch (e) {
    return emptyRecords();
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyRecords();
  const top = (Array.isArray(data.top) ? data.top : [])
    .filter(r => r && typeof r === 'object' && typeof r.nombre === 'string' && Number.isFinite(r.puntos))
    .map(r => ({
      nombre: r.nombre.slice(0, NAME_MAX),
      puntos: toCount(r.puntos),
      lineas: toCount(r.lineas),
      combo: toCount(r.combo),
      nivel: Math.max(1, toCount(r.nivel)),
      fecha: typeof r.fecha === 'string' ? r.fecha : '',
    }))
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, RECORDS_MAX);
  return { top, mejorCombo: toCount(data.mejorCombo), maxLineas: toCount(data.maxLineas) };
}

function saveRecords(records) {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* almacenamiento no disponible */ }
}

function qualifiesForTop(records, points) {
  return points > 0 && (records.top.length < RECORDS_MAX || points > records.top[records.top.length - 1].puntos);
}

// Pinta el top en un <tbody>; highlight = índice de la fila a resaltar (o -1). Solo textContent: el nombre es dato del usuario
function renderRecords(tbody, extraEl, records, highlight) {
  tbody.replaceChildren();
  if (!records.top.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'records-vacio';
    td.textContent = 'Sin récords todavía';
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
  records.top.forEach((r, i) => {
    const tr = document.createElement('tr');
    if (i === highlight) tr.className = 'record-actual';
    for (const value of [i + 1, r.nombre, r.puntos.toLocaleString(), r.lineas, r.nivel]) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  extraEl.textContent = `Mejor combo: ${records.mejorCombo} · Líneas máx.: ${records.maxLineas}`;
}

function showStartScreen() {
  renderRecords(startRecordsEl, startRecordsExtraEl, loadRecords(), -1);
  startOverlay.classList.remove('hidden');
}

function startGame() {
  playBtn.blur(); // evita que Space/Enter vuelvan a pulsar el botón
  init();
}

// Al game over: actualiza mejor combo / líneas máximas y, si entra en el top, pide el nombre
function showGameOverRecords() {
  const records = loadRecords();
  records.mejorCombo = Math.max(records.mejorCombo, maxCombo);
  records.maxLineas = Math.max(records.maxLineas, lines);
  saveRecords(records);
  renderRecords(overRecordsEl, overRecordsExtraEl, records, -1);
  gameoverRecordsEl.classList.remove('hidden');
  if (qualifiesForTop(records, score)) {
    let lastName = '';
    try { lastName = localStorage.getItem(LAST_NAME_KEY) || ''; } catch (e) { /* almacenamiento no disponible */ }
    nameInput.value = lastName.slice(0, NAME_MAX);
    nameForm.classList.remove('hidden');
    nameInput.focus();
    nameInput.select();
  } else {
    nameForm.classList.add('hidden');
  }
}

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!gameOver || nameForm.classList.contains('hidden')) return;
  const nombre = nameInput.value.trim().slice(0, NAME_MAX) || 'Anónimo';
  try { localStorage.setItem(LAST_NAME_KEY, nombre); } catch (err) { /* almacenamiento no disponible */ }
  const records = loadRecords();
  const entry = { nombre, puntos: score, lineas: lines, combo: maxCombo, nivel: level, fecha: new Date().toISOString() };
  records.top.push(entry);
  // Orden estable: ante empate, la partida nueva queda por debajo de las anteriores
  records.top.sort((a, b) => b.puntos - a.puntos);
  records.top = records.top.slice(0, RECORDS_MAX);
  saveRecords(records);
  nameForm.classList.add('hidden');
  nameInput.blur();
  renderRecords(overRecordsEl, overRecordsExtraEl, records, records.top.indexOf(entry));
});

function clearRecords() {
  if (!confirm('¿Borrar todos los récords?')) return;
  try { localStorage.removeItem(RECORDS_KEY); } catch (e) { /* almacenamiento no disponible */ }
  const records = loadRecords();
  renderRecords(startRecordsEl, startRecordsExtraEl, records, -1);
  renderRecords(overRecordsEl, overRecordsExtraEl, records, -1);
}

playBtn.addEventListener('click', startGame);
startClearBtn.addEventListener('click', e => { clearRecords(); e.currentTarget.blur(); });
overClearBtn.addEventListener('click', e => { clearRecords(); e.currentTarget.blur(); });

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

// La partida no arranca al cargar: primero la pantalla de inicio (Jugar / Enter → init())
showStartScreen();
