'use strict';

(function (root) {
  // 20 original compact Sokoban puzzles (# wall, @ player, $ box, . goal, * box on goal, + player on goal, space floor)
  const LEVELS = [
    { par: 6, map: ['#####', '#.@ #', '# $ #', '#   #', '#####'] },
    { par: 6, map: ['#######', '# . . #', '# $#$ #', '#  @  #', '# # # #', '#     #', '#######'] },
    { par: 8, map: ['######', '#.  .#', '# $$ #', '#  @ #', '######'] },
    { par: 12, map: ['########', '# . .  #', '#  $$  #', '# #@$  #', '#   .  #', '#      #', '########'] },
    { par: 13, map: ['#######', '#  .  #', '# #$$ #', '# .@  #', '#  $# #', '#  .  #', '#######'] },
    { par: 14, map: ['#######', '# . . #', '#  $  #', '# $@$ #', '#  .  #', '#     #', '#######'] },
    { par: 15, map: ['######', '#..  #', '# $$ #', '# #  #', '# @  #', '######'] },
    { par: 15, map: ['#######', '#...  #', '# $$$ #', '#  @  #', '#     #', '#######'] },
    { par: 15, map: ['########', '# .  . #', '# $  $ #', '#  #@  #', '# $  $ #', '# .  . #', '########'] },
    { par: 16, map: ['#######', '#..   #', '# $$# #', '# @ # #', '#     #', '#######'] },
    { par: 17, map: ['########', '# ..   #', '#  $$  #', '# #@ # #', '#  $ . #', '#      #', '########'] },
    { par: 18, map: ['#######', '# . . #', '# $$  #', '#  @# #', '#  $  #', '#   . #', '#######'] },
    { par: 19, map: ['########', '#.  .  #', '# $$ # #', '# #@ # #', '#  $ . #', '#      #', '########'] },
    { par: 19, map: ['########', '# .  . #', '#  $$  #', '# #@#  #', '#  $$  #', '# .  . #', '########'] },
    { par: 21, map: ['######', '# .  #', '# #$ #', '# @$ #', '#  . #', '######'] },
    { par: 23, map: ['#######', '#.   .#', '# $#$ #', '#  @  #', '#######'] },
    { par: 25, map: ['########', '#..    #', '# #$#$ #', '#  @   #', '#  $ . #', '########'] },
    { par: 25, map: ['########', '#   .  #', '# #$#$ #', '# . @  #', '#  #$  #', '#   .  #', '########'] },
    { par: 28, map: ['########', '#.  #  #', '# $ $  #', '#  #@# #', '#  $ . #', '#  .   #', '########'] },
    { par: 31, map: ['#######', '#  .  #', '# #$# #', '# $@$ #', '#  .  #', '#  .  #', '#######'] }
  ];

  const DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
  };

  function parseLevel(index) {
    const idx = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const def = LEVELS[idx];
    const rows = def.map.length;
    const cols = Math.max(...def.map.map(r => r.length));
    const walls = new Uint8Array(rows * cols);
    const goals = new Uint8Array(rows * cols);
    const boxes = [];
    let player = { x: 1, y: 1 };

    for (let y = 0; y < rows; y++) {
      const line = def.map[y];
      for (let x = 0; x < cols; x++) {
        const ch = line[x] || ' ';
        const k = y * cols + x;
        if (ch === '#') walls[k] = 1;
        else if (ch === '.') goals[k] = 1;
        else if (ch === '@') player = { x, y };
        else if (ch === '+') { player = { x, y }; goals[k] = 1; }
        else if (ch === '$') boxes.push({ x, y });
        else if (ch === '*') { boxes.push({ x, y }); goals[k] = 1; }
      }
    }

    return {
      levelIndex: idx,
      totalLevels: LEVELS.length,
      par: def.par,
      rows,
      cols,
      walls,
      goals,
      player,
      boxes,
      moves: 0,
      pushes: 0,
      history: [],
      status: 'playing' // 'playing' | 'cleared'
    };
  }

  function isWall(state, x, y) {
    if (x < 0 || x >= state.cols || y < 0 || y >= state.rows) return true;
    return state.walls[y * state.cols + x] === 1;
  }

  function isGoal(state, x, y) {
    if (x < 0 || x >= state.cols || y < 0 || y >= state.rows) return false;
    return state.goals[y * state.cols + x] === 1;
  }

  function boxAt(state, x, y) {
    return state.boxes.findIndex(b => b.x === x && b.y === y);
  }

  function isCornerDeadlock(state, box) {
    if (isGoal(state, box.x, box.y)) return false;
    const up = isWall(state, box.x, box.y - 1);
    const down = isWall(state, box.x, box.y + 1);
    const left = isWall(state, box.x - 1, box.y);
    const right = isWall(state, box.x + 1, box.y);
    return (up || down) && (left || right);
  }

  function isCleared(state) {
    return state.boxes.length > 0 && state.boxes.every(b => isGoal(state, b.x, b.y));
  }

  function move(state, dirName) {
    if (state.status !== 'playing') return { moved: false };
    const d = DIRS[dirName];
    if (!d) return { moved: false };

    const nx = state.player.x + d.dx;
    const ny = state.player.y + d.dy;
    if (isWall(state, nx, ny)) return { moved: false };

    const bIdx = boxAt(state, nx, ny);
    let pushed = false;
    let landedOnGoal = false;

    if (bIdx >= 0) {
      const bx = nx + d.dx;
      const by = ny + d.dy;
      if (isWall(state, bx, by) || boxAt(state, bx, by) >= 0) return { moved: false };
      state.history.push({
        player: { ...state.player },
        boxes: state.boxes.map(b => ({ ...b })),
        moves: state.moves,
        pushes: state.pushes
      });
      state.boxes[bIdx] = { x: bx, y: by };
      state.pushes += 1;
      pushed = true;
      landedOnGoal = isGoal(state, bx, by);
    } else {
      state.history.push({
        player: { ...state.player },
        boxes: state.boxes.map(b => ({ ...b })),
        moves: state.moves,
        pushes: state.pushes
      });
    }

    state.player = { x: nx, y: ny };
    state.moves += 1;

    const cleared = isCleared(state);
    if (cleared) state.status = 'cleared';

    const deadlock = !cleared && state.boxes.some(b => isCornerDeadlock(state, b));
    return { moved: true, pushed, landedOnGoal, cleared, deadlock };
  }

  function undo(state) {
    if (!state.history.length) return false;
    const snap = state.history.pop();
    state.player = snap.player;
    state.boxes = snap.boxes;
    state.moves = snap.moves;
    state.pushes = snap.pushes;
    state.status = 'playing';
    return true;
  }

  function restartUndoable(state) {
    if (state.moves === 0 && state.status === 'playing') return false;
    const fresh = parseLevel(state.levelIndex);
    state.history.push({
      player: { ...state.player },
      boxes: state.boxes.map(b => ({ ...b })),
      moves: state.moves,
      pushes: state.pushes
    });
    state.player = fresh.player;
    state.boxes = fresh.boxes;
    state.moves = 0;
    state.pushes = 0;
    state.status = 'playing';
    return true;
  }

  // BFS solver used in automated verification to guarantee every level is solvable
  function solveBfs(levelIndex, maxStates = 40000) {
    const start = parseLevel(levelIndex);
    const encode = (p, boxes) => {
      const sorted = boxes.map(b => b.y * start.cols + b.x).sort((a, b) => a - b);
      return `${p.x},${p.y}|${sorted.join(',')}`;
    };
    const visited = new Set([encode(start.player, start.boxes)]);
    const queue = [{ p: start.player, boxes: start.boxes, steps: 0 }];
    let head = 0;

    while (head < queue.length && visited.size < maxStates) {
      const cur = queue[head++];
      if (cur.boxes.every(b => isGoal(start, b.x, b.y))) return cur.steps;
      for (const d of Object.values(DIRS)) {
        const nx = cur.p.x + d.dx;
        const ny = cur.p.y + d.dy;
        if (isWall(start, nx, ny)) continue;
        const bIdx = cur.boxes.findIndex(b => b.x === nx && b.y === ny);
        let nextBoxes = cur.boxes;
        if (bIdx >= 0) {
          const bx = nx + d.dx;
          const by = ny + d.dy;
          if (isWall(start, bx, by) || cur.boxes.some(b => b.x === bx && b.y === by)) continue;
          if (isCornerDeadlock(start, { x: bx, y: by })) continue;
          nextBoxes = cur.boxes.map((b, i) => i === bIdx ? { x: bx, y: by } : b);
        }
        const key = encode({ x: nx, y: ny }, nextBoxes);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ p: { x: nx, y: ny }, boxes: nextBoxes, steps: cur.steps + 1 });
        }
      }
    }
    return -1;
  }

  const api = {
    LEVELS,
    parseLevel,
    isWall,
    isGoal,
    isCornerDeadlock,
    isCleared,
    move,
    undo,
    restartUndoable,
    solveBfs
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MiniSokobanEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
