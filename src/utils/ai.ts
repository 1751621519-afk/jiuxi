import { Board, Stone, BOARD_SIZE, checkWin, getNearbyEmptyCells, getEmptyCells } from './rules';

// ========== 阶段判断 ==========

/** 统计棋盘上的棋子总数 */
function countStones(board: Board): number {
  let count = 0;
  for (let r = 0; r < BOARD_SIZE; r++)
    for (let c = 0; c < BOARD_SIZE; c++)
      if (board[r][c]) count++;
  return count;
}

/** 开局固定策略：优先占天元附近、防守活三、否则5x5区域随机 */
function getOpeningMove(board: Board, aiStone: Stone, playerStone: Stone): AIMoveResult {
  const center = 7;
  const cells = getEmptyCells(board);

  // 1. 优先占天元
  if (board[center][center] === null) return { row: center, col: center };

  // 2. 防守对方活三
  for (const [r, c] of cells) {
    board[r][c] = playerStone;
    const threatens = checkWin(board, r, c);
    // 检测潜在的活三（对方下这里后有很大威胁）
    let threatScore = 0;
    if (!threatens) {
      threatScore = quickScore(board, r, c, playerStone, aiStone);
    }
    board[r][c] = null;
    if (threatScore >= 5000) {
      // 尝试防守：在威胁位置附近空位落子
      const nearby: [number, number][] = [];
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === null) {
            nearby.push([nr, nc]);
          }
        }
      if (nearby.length > 0) {
        const [nr, nc] = nearby[Math.floor(Math.random() * nearby.length)];
        return { row: nr, col: nc };
      }
    }
  }

  // 3. 在天元周围5x5区域随机落子
  const zone5x5: [number, number][] = [];
  for (const [r, c] of cells) {
    if (Math.abs(r - center) <= 2 && Math.abs(c - center) <= 2) {
      zone5x5.push([r, c]);
    }
  }
  if (zone5x5.length > 0) {
    const [r, c] = zone5x5[Math.floor(Math.random() * zone5x5.length)];
    return { row: r, col: c };
  }

  // fallback
  const [r, c] = cells[Math.floor(Math.random() * cells.length)];
  return { row: r, col: c };
}

// ========== 评估函数 ==========

/** 对单个窗口（5个连续位置）评分 */
function evaluateWindow(window: (Stone | null)[], aiStone: Stone, playerStone: Stone): number {
  let aiCount = 0;
  let playerCount = 0;
  for (const cell of window) {
    if (cell === aiStone) aiCount++;
    else if (cell === playerStone) playerCount++;
  }

  if (aiCount > 0 && playerCount > 0) return 0;
  if (aiCount === 0 && playerCount === 0) return 0;

  const count = aiCount > 0 ? aiCount : playerCount;
  const sign = aiCount > 0 ? 1 : -1;

  if (count === 5) return sign * 1000000;
  if (count === 4) return sign * 50000;
  if (count === 3) return sign * 5000;
  if (count === 2) return sign * 500;
  if (count === 1) return sign * 50;
  return 0;
}

/** 完整棋盘评估，正数对AI有利，负数对玩家有利 */
function evaluateBoard(board: Board, aiStone: Stone, playerStone: Stone): number {
  let score = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c <= BOARD_SIZE - 5; c++) {
      const window: (Stone | null)[] = [board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3], board[r][c + 4]];
      score += evaluateWindow(window, aiStone, playerStone);
    }
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    for (let r = 0; r <= BOARD_SIZE - 5; r++) {
      const window: (Stone | null)[] = [board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c], board[r + 4][c]];
      score += evaluateWindow(window, aiStone, playerStone);
    }
  }

  for (let r = 0; r <= BOARD_SIZE - 5; r++) {
    for (let c = 0; c <= BOARD_SIZE - 5; c++) {
      const window: (Stone | null)[] = [board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3], board[r + 4][c + 4]];
      score += evaluateWindow(window, aiStone, playerStone);
    }
  }

  for (let r = 0; r <= BOARD_SIZE - 5; r++) {
    for (let c = 4; c < BOARD_SIZE; c++) {
      const window: (Stone | null)[] = [board[r][c], board[r + 1][c - 1], board[r + 2][c - 2], board[r + 3][c - 3], board[r + 4][c - 4]];
      score += evaluateWindow(window, aiStone, playerStone);
    }
  }

  return score;
}

// ========== 快速启发式评分（用于落子排序） ==========

function quickScore(board: Board, row: number, col: number, stone: Stone, opponent: Stone): number {
  let score = 0;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];

  for (const [dr, dc] of dirs) {
    let count = 1;
    let openEnds = 0;

    for (let i = 1; i <= 4; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === stone) count++;
      else {
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === null) openEnds++;
        break;
      }
    }

    for (let i = 1; i <= 4; i++) {
      const r = row - dr * i;
      const c = col - dc * i;
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === stone) count++;
      else {
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === null) openEnds++;
        break;
      }
    }

    let blocked = false;
    const r1 = row + dr;
    const c1 = col + dc;
    const r2 = row - dr;
    const c2 = col - dc;
    if ((r1 < 0 || r1 >= BOARD_SIZE || c1 < 0 || c1 >= BOARD_SIZE || board[r1][c1] === opponent) &&
        (r2 < 0 || r2 >= BOARD_SIZE || c2 < 0 || c2 >= BOARD_SIZE || board[r2][c2] === opponent)) {
      blocked = true;
    }

    if (count >= 5) score += 100000;
    else if (count === 4 && openEnds >= 1) score += 10000;
    else if (count === 4) score += 1000;
    else if (count === 3 && openEnds >= 2) score += 5000;
    else if (count === 3 && openEnds === 1) score += 500;
    else if (count === 2 && openEnds >= 2) score += 200;
    else if (count === 2 && openEnds === 1) score += 50;
    else if (count === 1 && openEnds >= 2) score += 10;

    if (blocked && count < 5) score = Math.floor(score * 0.3);
  }

  return score;
}

// ========== Minimax + Alpha-Beta ==========

interface SearchResult {
  move: [number, number] | null;
  score: number;
}

function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  aiStone: Stone,
  playerStone: Stone,
  startTime: number,
  timeLimit: number
): SearchResult {
  if (performance.now() - startTime > timeLimit) {
    return { move: null, score: 0 };
  }

  if (depth === 0) {
    return { move: null, score: evaluateBoard(board, aiStone, playerStone) };
  }

  const candidates = getNearbyEmptyCells(board, 2);
  if (candidates.length === 0) {
    return { move: null, score: 0 };
  }

  const currentStone = isMaximizing ? aiStone : playerStone;
  const opponentStone = isMaximizing ? playerStone : aiStone;
  candidates.sort((a, b) => {
    return quickScore(board, b[0], b[1], currentStone, opponentStone) -
           quickScore(board, a[0], a[1], currentStone, opponentStone);
  });

  let bestMove: [number, number] | null = null;

  if (isMaximizing) {
    let maxScore = -Infinity;
    for (const [r, c] of candidates) {
      board[r][c] = aiStone;

      if (checkWin(board, r, c)) {
        board[r][c] = null;
        return { move: [r, c], score: 1000000 + depth };
      }

      const result = minimax(board, depth - 1, alpha, beta, false, aiStone, playerStone, startTime, timeLimit);
      board[r][c] = null;

      if (result.score > maxScore) {
        maxScore = result.score;
        bestMove = [r, c];
      }
      alpha = Math.max(alpha, maxScore);
      if (alpha >= beta) break;

      if (performance.now() - startTime > timeLimit) break;
    }
    return { move: bestMove, score: maxScore };
  } else {
    let minScore = Infinity;
    for (const [r, c] of candidates) {
      board[r][c] = playerStone;

      if (checkWin(board, r, c)) {
        board[r][c] = null;
        return { move: [r, c], score: -1000000 - depth };
      }

      const result = minimax(board, depth - 1, alpha, beta, true, aiStone, playerStone, startTime, timeLimit);
      board[r][c] = null;

      if (result.score < minScore) {
        minScore = result.score;
        bestMove = [r, c];
      }
      beta = Math.min(beta, minScore);
      if (alpha >= beta) break;

      if (performance.now() - startTime > timeLimit) break;
    }
    return { move: bestMove, score: minScore };
  }
}

// ========== 公开接口 ==========

export interface AIMoveResult {
  row: number;
  col: number;
}

/**
 * AI 计算最佳落子（玩家提示用）
 * 时间限制0.5秒
 */
export function getHintMove(
  board: Board,
  playerStone: Stone,
  aiStone: Stone,
  difficulty: 'easy' | 'medium' | 'hard'
): AIMoveResult {
  const emptyCells = getEmptyCells(board);

  if (emptyCells.length === BOARD_SIZE * BOARD_SIZE) {
    return { row: 7, col: 7 };
  }

  // 检查玩家是否有立即获胜的落子
  for (const [r, c] of emptyCells) {
    board[r][c] = playerStone;
    if (checkWin(board, r, c)) {
      board[r][c] = null;
      return { row: r, col: c };
    }
    board[r][c] = null;
  }

  // 检查AI是否有立即获胜的落子（提示玩家防守）
  for (const [r, c] of emptyCells) {
    board[r][c] = aiStone;
    if (checkWin(board, r, c)) {
      board[r][c] = null;
      return { row: r, col: c };
    }
    board[r][c] = null;
  }

  // 根据难度设置搜索深度
  let depth: number;
  switch (difficulty) {
    case 'easy': depth = 2; break;
    case 'medium': depth = 4; break;
    case 'hard': depth = 6; break;
  }

  const timeLimit = 480; // 提示时限0.5秒
  const startTime = performance.now();

  const candidates = getNearbyEmptyCells(board, 2);
  if (candidates.length === 0) {
    const fallback = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    return { row: fallback[0], col: fallback[1] };
  }

  // 按启发式评分排序（从玩家角度）
  candidates.sort((a, b) => {
    const scoreA = quickScore(board, a[0], a[1], playerStone, aiStone) + quickScore(board, a[0], a[1], aiStone, playerStone) * 0.5;
    const scoreB = quickScore(board, b[0], b[1], playerStone, aiStone) + quickScore(board, b[0], b[1], aiStone, playerStone) * 0.5;
    return scoreB - scoreA;
  });

  const topCandidates = candidates.slice(0, 15);

  let bestMove: [number, number] | null = null;

  // 用迭代加深但受时限约束
  for (let d = 2; d <= depth; d += 2) {
    if (performance.now() - startTime > timeLimit) break;

    let bestScore = -Infinity;
    let currentBest: [number, number] | null = topCandidates[0];

    for (const [r, c] of topCandidates) {
      if (performance.now() - startTime > timeLimit) break;
      if (board[r][c] !== null) continue;

      board[r][c] = playerStone;

      if (checkWin(board, r, c)) {
        board[r][c] = null;
        return { row: r, col: c };
      }

      // 从玩家视角搜索：玩家最大化 -> AI最小化 -> 玩家最大化 ...
      const result = minimax(board, d - 1, -Infinity, Infinity, false, playerStone, aiStone, startTime, timeLimit);
      board[r][c] = null;

      if (result.score > bestScore) {
        bestScore = result.score;
        currentBest = [r, c];
      }
    }

    if (currentBest) bestMove = currentBest;
  }

  if (bestMove) return { row: bestMove[0], col: bestMove[1] };

  const [r, c] = topCandidates[Math.floor(Math.random() * Math.min(5, topCandidates.length))];
  return { row: r, col: c };
}

/**
 * AI 计算最佳落子
 * @param depthReduction 移动端性能保险：降低搜索深度层数（每层=2，hard 6→4）
 */
export function getAIMove(
  board: Board,
  aiStone: Stone,
  playerStone: Stone,
  difficulty: 'easy' | 'medium' | 'hard',
  depthReduction: number = 0
): AIMoveResult {
  const totalStones = countStones(board);
  const emptyCells = getEmptyCells(board);

  // 空棋盘 → 占天元
  if (totalStones === 0) {
    return { row: 7, col: 7 };
  }

  // ===== 开局阶段：≤6颗棋子，所有难度统一固定策略 =====
  if (totalStones <= 6) {
    return getOpeningMove(board, aiStone, playerStone);
  }

  // ===== 过渡阶段：7~11颗棋子 =====
  if (totalStones <= 11) {
    if (difficulty === 'hard') {
      // 高难度：启用简化搜索，深度降为正常的60%~70%
      // hard原深度6 → 简化深度4（iterative: d=2,4 共2层，正好是原来的67%）
      const simplifiedDepth = 4;
      const timeLimit = 480; // ≤0.5秒
      const startTime = performance.now();

      // 先检查必胜/必防
      for (const [r, c] of emptyCells) {
        board[r][c] = aiStone;
        if (checkWin(board, r, c)) { board[r][c] = null; return { row: r, col: c }; }
        board[r][c] = null;
      }
      for (const [r, c] of emptyCells) {
        board[r][c] = playerStone;
        if (checkWin(board, r, c)) { board[r][c] = null; return { row: r, col: c }; }
        board[r][c] = null;
      }

      return iterativeDeepSearch(board, aiStone, playerStone, simplifiedDepth, timeLimit, startTime);
    }
    // 低/中难度：延续开局固定策略
    return getOpeningMove(board, aiStone, playerStone);
  }

  // ===== 深度搜索阶段：≥12颗棋子，所有难度完整搜索 =====

  if (difficulty === 'easy' && Math.random() < 0.3) {
    const candidates = getNearbyEmptyCells(board, 1);
    if (candidates.length > 0) {
      const [r, c] = candidates[Math.floor(Math.random() * candidates.length)];
      return { row: r, col: c };
    }
  }

  // 必赢检查
  for (const [r, c] of emptyCells) {
    board[r][c] = aiStone;
    if (checkWin(board, r, c)) { board[r][c] = null; return { row: r, col: c }; }
    board[r][c] = null;
  }

  // 必防检查
  for (const [r, c] of emptyCells) {
    board[r][c] = playerStone;
    if (checkWin(board, r, c)) { board[r][c] = null; return { row: r, col: c }; }
    board[r][c] = null;
  }

  let depth: number;
  let timeLimit: number;

  switch (difficulty) {
    case 'easy':
      depth = 2;
      timeLimit = 180;
      break;
    case 'medium':
      depth = 4;
      timeLimit = 180;
      break;
    case 'hard':
      depth = 6;
      timeLimit = 2800;
      break;
  }

  // 应用移动端性能保险降层
  depth = Math.max(2, depth - depthReduction);
  // hard降层后也收紧时间限制
  if (depthReduction > 0 && difficulty === 'hard') {
    timeLimit = 2000;
  }

  const startTime = performance.now();
  return iterativeDeepSearch(board, aiStone, playerStone, depth, timeLimit, startTime);
}

/** 迭代加深搜索（共享逻辑） */
function iterativeDeepSearch(
  board: Board,
  aiStone: Stone,
  playerStone: Stone,
  maxDepth: number,
  timeLimit: number,
  startTime: number
): AIMoveResult {
  const emptyCells = getEmptyCells(board);
  const candidates = getNearbyEmptyCells(board, 2);
  if (candidates.length === 0) {
    const [r, c] = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    return { row: r, col: c };
  }

  candidates.sort((a, b) => {
    const scoreA = quickScore(board, a[0], a[1], aiStone, playerStone) + quickScore(board, a[0], a[1], playerStone, aiStone) * 0.5;
    const scoreB = quickScore(board, b[0], b[1], aiStone, playerStone) + quickScore(board, b[0], b[1], playerStone, aiStone) * 0.5;
    return scoreB - scoreA;
  });

  const topCandidates = candidates.slice(0, 20);
  let bestMove: [number, number] | null = null;

  for (let d = 2; d <= maxDepth; d += 2) {
    if (performance.now() - startTime > timeLimit) break;

    let bestScore = -Infinity;
    let currentBest: [number, number] | null = topCandidates[0];

    for (const [r, c] of topCandidates) {
      if (performance.now() - startTime > timeLimit) break;

      if (board[r][c] !== null) continue;

      board[r][c] = aiStone;

      if (checkWin(board, r, c)) {
        board[r][c] = null;
        return { row: r, col: c };
      }

      const result = minimax(board, d - 1, -Infinity, Infinity, false, aiStone, playerStone, startTime, timeLimit);
      board[r][c] = null;

      if (result.score > bestScore) {
        bestScore = result.score;
        currentBest = [r, c];
      }
    }

    if (currentBest) bestMove = currentBest;
  }

  if (bestMove) return { row: bestMove[0], col: bestMove[1] };

  const [r, c] = topCandidates[Math.floor(Math.random() * Math.min(5, topCandidates.length))];
  return { row: r, col: c };
}
