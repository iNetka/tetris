const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

const COLS = 8;
const TOTAL_ROWS = 14; 
const PLAY_ROWS = 12;  
const BLOCK = 40;      
const START_Y = TOTAL_ROWS - PLAY_ROWS; // Сдвиг вниз на 2 строки

let board, piece, pieceX, pieceY, pieceType, gameOver, dropInterval, dropCounter, lastTime, score, level;
let isPaused = false;
let highScore = localStorage.getItem('tetrisHighScore') || 0; 
let nextPieceType = null; // Следующая фигура

const SHAPES = {
  I: [[1,1,1,1]], O: [[1,1],[1,1]], T: [[0,1,0],[1,1,1]],
  S: [[0,1,1],[1,1,0]], Z: [[1,1,0],[0,1,1]], J: [[1,0,0],[1,1,1]], L: [[0,0,1],[1,1,1]]
};

const COLOR_BG = '#c8c8c8'; 
const COLOR_BLOCK = '#222222'; 
const COLOR_FLASH = '#ffffff';
const COLOR_GRID = 'rgba(0,0,0,0.15)';

const START_BLOCK = 'START_BLOCK';

function createBoard() {
  return Array.from({ length: PLAY_ROWS }, () => Array(COLS).fill(0));
}

function generateLevelBoard(lvl) {
  board = createBoard();

  // 1 уровень: только мигающий кубик по центру
  if (lvl === 1) {
    let cx = Math.floor(COLS / 2); // Всегда центр
    let cy = PLAY_ROWS - 1;        // Самый низ
    board[cy][cx] = START_BLOCK;
    return;
  }

  // Последующие уровни: добавляем мусор ПОСТЕПЕННО
  // На 2 уровне - 1 ряд мусора, на 3 - 2 ряда, и т.д.
  let rowsToFill = Math.min(lvl - 1, 6); // Максимум 6 рядов мусора (чтобы был шанс играть)
  
  for (let r = 1; r <= rowsToFill; r++) {
    let y = PLAY_ROWS - r - 1; // -1, чтобы не занять место под стартовый кубик
    if (y < 0) break;
    for (let x = 0; x < COLS; x++) {
      // Плотность 40% - не слишком много
      if (Math.random() > 0.4) {
        board[y][x] = COLOR_BLOCK;
      }
    }
  }

  // Мигающий кубик ВСЕГДА по центру внизу
  let cx = Math.floor(COLS / 2);
  let cy = PLAY_ROWS - 1;
  board[cy][cx] = START_BLOCK;
}

function drawGrid() {
  ctx.strokeStyle = COLOR_GRID;
  ctx.lineWidth = 1;
  
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath(); 
    ctx.moveTo(x * BLOCK, START_Y * BLOCK); 
    ctx.lineTo(x * BLOCK, canvas.height); 
    ctx.stroke();
  }
  
  for (let y = 0; y <= PLAY_ROWS; y++) {
    ctx.beginPath(); 
    ctx.moveTo(0, (START_Y + y) * BLOCK); 
    ctx.lineTo(canvas.width, (START_Y + y) * BLOCK); 
    ctx.stroke();
  }
}

function drawBlock(c, x, y, size, isFlashing = false) {
  let fill = isFlashing ? COLOR_FLASH : COLOR_BLOCK;
  
  c.fillStyle = fill;
  c.fillRect(x * size + 3, y * size + 3, size - 6, size - 6);
  
  if (!isFlashing) {
    c.fillStyle = COLOR_BG;
    c.fillRect(x * size + 10, y * size + 10, size - 20, size - 20);
  }
}

function drawHUD() {
  // Фон верхней панели
  ctx.fillStyle = '#b0b0b0';
  ctx.fillRect(0, 0, canvas.width, START_Y * BLOCK);

  ctx.fillStyle = '#333';
  
  // LEVEL (Слева)
  ctx.font = "bold 11px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("LEVEL", 10, 18);
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText(level.toString().padStart(2, '0'), 10, 38);

  // RECORD (По центру)
  ctx.font = "bold 11px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.fillText("RECORD", canvas.width/2 - 20, 18);
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText(highScore.toString().padStart(4, '0'), canvas.width/2 - 20, 38);

  // SCORE (Левее центра)
  ctx.font = "bold 11px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.fillText("SCORE", canvas.width/2 + 40, 18);
  ctx.font = "bold 16px 'Courier New', monospace";
  ctx.fillText(score.toString().padStart(4, '0'), canvas.width/2 + 40, 38);

  // NEXT (Справа)
  ctx.font = "bold 11px 'Courier New', monospace";
  ctx.textAlign = "right";
  ctx.fillText("NEXT", canvas.width - 10, 18);

  // Отрисовка следующей фигуры
  if (nextPieceType) {
    let shape = SHAPES[nextPieceType];
    let previewBlock = 8;
    let offsetX = canvas.width - 35;
    let offsetY = 25;
    
    ctx.fillStyle = COLOR_BLOCK;
    shape.forEach((row, dy) => {
      row.forEach((val, dx) => {
        if (val) {
           let bx = offsetX + dx * previewBlock;
           let by = offsetY + dy * previewBlock;
           ctx.fillRect(bx, by, previewBlock - 1, previewBlock - 1);
        }
      });
    });
  }

  // Разделительная линия
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, START_Y * BLOCK);
  ctx.lineTo(canvas.width, START_Y * BLOCK);
  ctx.stroke();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawGrid();
  drawHUD();

  // Таймер мигания
  let flashState = Math.floor(Date.now() / 400) % 2 === 0;

  // Отрисовка поля
  for (let y = 0; y < PLAY_ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (board[y][x]) {
        let isStartBlock = (board[y][x] === START_BLOCK);
        drawBlock(ctx, x, y + START_Y, BLOCK, isStartBlock && flashState);
      }
    }
  }

  // Отрисовка падающей фигуры
  if (piece && !gameOver && !isPaused) {
    piece.forEach((row, dy) => {
      row.forEach((val, dx) => {
        if (val) drawBlock(ctx, pieceX + dx, pieceY + dy + START_Y, BLOCK);
      });
    });
  }

  // Экран паузы
  if (isPaused) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, canvas.height/2 - 40, canvas.width, 80);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px Arial";
    ctx.textAlign = "center";
    ctx.fillText("PAUSE", canvas.width/2, canvas.height/2 + 10);
  }
}

function getRandomPiece() {
  const keys = Object.keys(SHAPES);
  return keys[Math.floor(Math.random() * keys.length)];
}

function newPiece() {
  // Если следующая фигура еще не задана, генерируем её
  if (!nextPieceType) {
    nextPieceType = getRandomPiece();
  }
  
  pieceType = nextPieceType;       // Текущая берется из "следующей"
  nextPieceType = getRandomPiece(); // Сразу генерируем новую "следующую"
  
  piece = SHAPES[pieceType].map(row => [...row]);
  pieceX = Math.floor((COLS - piece[0].length) / 2);
  pieceY = 0; 

  if (collide()) { 
    gameOver = true; 
    if (score > highScore) {
      highScore = score;
      localStorage.setItem('tetrisHighScore', highScore);
    }
    setTimeout(() => alert("GAME OVER. SCORE: " + score), 50); 
  }
}

function collide() {
  for (let y = 0; y < piece.length; y++) {
    for (let x = 0; x < piece[y].length; x++) {
      if (!piece[y][x]) continue;
      let nx = pieceX + x, ny = pieceY + y;
      if (nx < 0 || nx >= COLS || ny >= PLAY_ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function move(dir) { if(isPaused || gameOver) return; pieceX += dir; if (collide()) pieceX -= dir; draw(); }

function rotate() {
  if(isPaused || gameOver) return;
  const rotated = piece[0].map((_, i) => piece.map(row => row[i]).reverse());
  const old = piece; piece = rotated;
  if (collide()) { pieceX++; if (collide()) { pieceX -= 2; if (collide()) { pieceX++; piece = old; } } }
  draw();
}

function drop() {
  if(isPaused || gameOver) return;
  pieceY++;
  if (collide()) { 
    pieceY--; 
    merge(); 
    clearLines(); 
    if (!gameOver) newPiece(); 
  }
  dropCounter = 0;
  draw();
}

function merge() {
  piece.forEach((row, y) => { 
    row.forEach((val, x) => {
      if (val && pieceY + y >= 0) {
        board[pieceY + y][pieceX + x] = COLOR_BLOCK;
      }
    }); 
  });
}

function clearLines() {
  let cleared = 0;
  let isBottomCleared = false; 

  for (let y = PLAY_ROWS - 1; y >= 0; y--) {
    if (board[y].every(cell => cell)) {
      if (y === PLAY_ROWS - 1) isBottomCleared = true;

      board.splice(y, 1); 
      board.unshift(Array(COLS).fill(0));
      cleared++; 
      y++;
    }
  }
  
  if (cleared > 0) {
    score += [0, 100, 300, 500, 800][cleared]; 
    
    if (isBottomCleared) {
      level++; 
      // Плавное ускорение
      dropInterval = Math.max(200, 1000 - (level * 30));
      generateLevelBoard(level);
    }
  }
}

function update(time = 0) {
  if (gameOver) { draw(); return; }
  if (isPaused) { draw(); requestAnimationFrame(update); return; }
  
  const delta = time - lastTime; 
  lastTime = time; 
  dropCounter += delta;
  
  if (dropCounter > dropInterval) drop();
  
  draw(); 
  requestAnimationFrame(update);
}

document.addEventListener('keydown', e => {
  if (gameOver) return;
  if (e.key === 'ArrowLeft') move(-1);
  if (e.key === 'ArrowRight') move(1);
  if (e.key === 'ArrowDown') drop();
  if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); rotate(); }
});

document.getElementById('btn-left').addEventListener('click', () => move(-1));
document.getElementById('btn-right').addEventListener('click', () => move(1));
document.getElementById('btn-down').addEventListener('click', () => drop());
document.getElementById('btn-rotate').addEventListener('click', () => {
    if (gameOver) { start(); } else { rotate(); }
});
document.getElementById('btn-pause').addEventListener('click', () => {
    isPaused = !isPaused;
    if(!isPaused) { lastTime = performance.now(); }
});
document.getElementById('btn-onoff').addEventListener('click', () => {
    if(confirm("Начать заново?")) { start(); }
});

function start() {
  score = 0; 
  level = 1; 
  gameOver = false; isPaused = false; 
  dropInterval = 1000; 
  dropCounter = 0; lastTime = 0;
  nextPieceType = null; // Сбрасываем подсказку
  
  generateLevelBoard(level); 
  newPiece(); 
  update();
}

// Запуск
start();