// Builds one maze: carved passages, braided loops, a locked sun-gate on the
// true route, a bronze key you must detour for, pickups in the dead ends,
// flooded corridors and warden patrol posts.

import { makeRng } from "./seeded-rng.js";

export const DIRS = {
  north: { dx: 0, dy: -1, wall: "n", opposite: "s" },
  east: { dx: 1, dy: 0, wall: "e", opposite: "w" },
  south: { dx: 0, dy: 1, wall: "s", opposite: "n" },
  west: { dx: -1, dy: 0, wall: "w", opposite: "e" },
};
export const DIR_NAMES = Object.keys(DIRS);

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function parseKey(key) {
  const [x, y] = key.split(",").map(Number);
  return { x, y };
}

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
    }
  }
  return cells;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

function carveBetween(maze, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const name of DIR_NAMES) {
    const dir = DIRS[name];
    if (dir.dx === dx && dir.dy === dy) {
      a.walls[dir.wall] = false;
      b.walls[dir.opposite] = false;
    }
  }
}

function carvePassages(maze, rng) {
  const seen = new Set([cellKey(0, 0)]);
  const stack = [cellAt(maze, 0, 0)];
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = [];
    for (const name of DIR_NAMES) {
      const dir = DIRS[name];
      const next = cellAt(maze, here.x + dir.dx, here.y + dir.dy);
      if (next && !seen.has(cellKey(next.x, next.y))) options.push(next);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = rng.pick(options);
    carveBetween(maze, here, next);
    seen.add(cellKey(next.x, next.y));
    stack.push(next);
  }
}

function braidLoops(maze, rng, ratio) {
  // Knock out some remaining interior walls so wrong turns can loop back
  // instead of always ending in a dead end. More braid, more route choice.
  let knocked = 0;
  for (const cell of maze.cells) {
    for (const name of ["east", "south"]) {
      const dir = DIRS[name];
      const next = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
      if (next && cell.walls[dir.wall] && rng.chance(ratio)) {
        carveBetween(maze, cell, next);
        knocked += 1;
      }
    }
  }
  return knocked;
}

export function openNeighbours(maze, x, y, blockedEdge) {
  const cell = cellAt(maze, x, y);
  if (!cell) return [];
  const out = [];
  for (const name of DIR_NAMES) {
    const dir = DIRS[name];
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!cellAt(maze, nx, ny)) continue;
    if (blockedEdge && edgeMatches(blockedEdge, x, y, nx, ny)) continue;
    out.push({ x: nx, y: ny, dir: name });
  }
  return out;
}

export function edgeMatches(edge, ax, ay, bx, by) {
  return (
    (edge.ax === ax && edge.ay === ay && edge.bx === bx && edge.by === by) ||
    (edge.ax === bx && edge.ay === by && edge.bx === ax && edge.by === ay)
  );
}

export function breadthFirst(maze, start, blockedEdge) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const parent = new Map();
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const d = dist.get(cellKey(here.x, here.y));
    for (const next of openNeighbours(maze, here.x, here.y, blockedEdge)) {
      const key = cellKey(next.x, next.y);
      if (dist.has(key)) continue;
      dist.set(key, d + 1);
      parent.set(key, { x: here.x, y: here.y });
      queue.push(next);
    }
  }
  return { dist, parent };
}

export function findPath(maze, start, goal, blockedEdge) {
  const { dist, parent } = breadthFirst(maze, start, blockedEdge);
  const goalKey = cellKey(goal.x, goal.y);
  if (!dist.has(goalKey)) return null;
  const path = [{ x: goal.x, y: goal.y }];
  let cursor = goalKey;
  while (parent.has(cursor)) {
    const prev = parent.get(cursor);
    path.push({ x: prev.x, y: prev.y });
    cursor = cellKey(prev.x, prev.y);
  }
  path.reverse();
  return path;
}

function farthestCell(maze, dist, avoid) {
  let best = null;
  let bestDist = -1;
  for (const [key, d] of dist) {
    if (avoid && avoid.has(key)) continue;
    if (d > bestDist) {
      bestDist = d;
      best = parseKey(key);
    }
  }
  return { cell: best, distance: bestDist };
}

function deadEndCells(maze) {
  return maze.cells.filter((cell) => {
    const open = DIR_NAMES.filter((name) => !cell.walls[DIRS[name].wall]);
    return open.length === 1;
  });
}

function sealExitBehindGate(maze, start, exitCandidates) {
  // The sun-gate bars the exit itself: every other entrance to the exit
  // cell is walled up, so no braided loop can slip past the lock. A
  // candidate is only used if sealing it strands no other cell.
  for (const exit of exitCandidates) {
    const entrances = openNeighbours(maze, exit.x, exit.y, null);
    for (const entrance of entrances) {
      const gate = { ax: entrance.x, ay: entrance.y, bx: exit.x, by: exit.y, locked: true };
      const closed = [];
      for (const other of entrances) {
        if (other.x === entrance.x && other.y === entrance.y) continue;
        const exitCell = cellAt(maze, exit.x, exit.y);
        const otherCell = cellAt(maze, other.x, other.y);
        const dir = DIRS[other.dir];
        exitCell.walls[dir.wall] = true;
        otherCell.walls[dir.opposite] = true;
        closed.push({ exitCell, otherCell, dir });
      }
      const reachable = breadthFirst(maze, start, gate).dist;
      const stranded = maze.cells.some(
        (c) => !(c.x === exit.x && c.y === exit.y) && !reachable.has(cellKey(c.x, c.y)),
      );
      if (!stranded) return { exit, gate };
      for (const { exitCell, otherCell, dir } of closed) {
        exitCell.walls[dir.wall] = false;
        otherCell.walls[dir.opposite] = false;
      }
    }
  }
  return null;
}

function placeKey(maze, rng, start, gate) {
  // The bronze key hides in a far dead end, so reaching the gate always
  // means a real detour through the maze first.
  const reachable = breadthFirst(maze, start, gate);
  const ends = deadEndCells(maze)
    .filter((c) => reachable.dist.has(cellKey(c.x, c.y)))
    .filter((c) => !(c.x === start.x && c.y === start.y))
    .sort((p, q) => (reachable.dist.get(cellKey(q.x, q.y)) || 0) - (reachable.dist.get(cellKey(p.x, p.y)) || 0));
  if (ends.length > 0) {
    const farthest = reachable.dist.get(cellKey(ends[0].x, ends[0].y)) || 1;
    const farEnds = ends.filter(
      (c) => (reachable.dist.get(cellKey(c.x, c.y)) || 0) >= farthest * 0.68,
    );
    return rng.pick(farEnds);
  }
  return farthestCell(maze, reachable.dist, new Set([cellKey(start.x, start.y)])).cell;
}

function scatterPickups(maze, rng, recipe, reserved) {
  const items = new Map();
  const ends = rng.shuffle(
    deadEndCells(maze).filter((c) => !reserved.has(cellKey(c.x, c.y))),
  );
  const open = rng.shuffle(
    maze.cells.filter((c) => !reserved.has(cellKey(c.x, c.y))),
  );
  function takeFrom(pool) {
    while (pool.length > 0) {
      const cell = pool.pop();
      const key = cellKey(cell.x, cell.y);
      if (!items.has(key) && !reserved.has(key)) return cell;
    }
    return null;
  }
  function put(type, count, preferEnds) {
    for (let i = 0; i < count; i += 1) {
      const cell = (preferEnds && takeFrom(ends)) || takeFrom(open) || takeFrom(ends);
      if (cell) items.set(cellKey(cell.x, cell.y), { type, x: cell.x, y: cell.y, taken: false });
    }
  }
  const area = recipe.cols * recipe.rows;
  put("oil", Math.max(2, Math.round(area / 90)), true);
  put("gem", Math.max(3, Math.round(area / 55)), true);
  put("chalk", 2, false);
  put("hammer", recipe.level >= 2 ? 1 : 1, true);
  put("scroll", recipe.level >= 2 ? 1 : 0, true);
  return items;
}

function floodCorridors(maze, rng, ratio, reserved) {
  const flooded = new Set();
  if (ratio <= 0) return flooded;
  for (const cell of maze.cells) {
    const key = cellKey(cell.x, cell.y);
    if (reserved.has(key)) continue;
    if (rng.chance(ratio)) flooded.add(key);
  }
  return flooded;
}

function wardenPosts(maze, start, exit, count) {
  if (count <= 0) return [];
  const fromStart = breadthFirst(maze, start, null).dist;
  const ranked = maze.cells
    .map((c) => ({ x: c.x, y: c.y, d: fromStart.get(cellKey(c.x, c.y)) || 0 }))
    .filter((c) => c.d > 8 && !(c.x === exit.x && c.y === exit.y))
    .sort((a, b) => b.d - a.d);
  const posts = [];
  for (const candidate of ranked) {
    if (posts.length >= count) break;
    if (posts.every((p) => Math.abs(p.x - candidate.x) + Math.abs(p.y - candidate.y) > 9)) {
      posts.push({ x: candidate.x, y: candidate.y });
    }
  }
  return posts;
}

export function generateMaze(recipe, seedText) {
  const rng = makeRng(seedText);
  const maze = {
    cols: recipe.cols,
    rows: recipe.rows,
    cells: blankCells(recipe.cols, recipe.rows),
  };
  carvePassages(maze, rng);
  maze.loopsKnocked = braidLoops(maze, rng, recipe.braid);

  const start = { x: 0, y: recipe.rows - 1 };
  const fromStart = breadthFirst(maze, start, null);
  const exitCandidates = maze.cells
    .filter((c) => !(c.x === start.x && c.y === start.y))
    .sort((a, b) => (fromStart.dist.get(cellKey(b.x, b.y)) || 0) - (fromStart.dist.get(cellKey(a.x, a.y)) || 0))
    .slice(0, 24)
    .map((c) => ({ x: c.x, y: c.y }));
  const sealed = sealExitBehindGate(maze, start, exitCandidates);
  const exit = sealed.exit;
  const gate = sealed.gate;
  const keyCell = placeKey(maze, rng, start, gate);
  // Par is the honest required route: dock to key, then key to sun-gate.
  const toKey = findPath(maze, start, keyCell, gate);
  const keyToExit = findPath(maze, keyCell, exit, null);
  const solution = [...toKey, ...keyToExit.slice(1)];

  const reserved = new Set([
    cellKey(start.x, start.y),
    cellKey(exit.x, exit.y),
    cellKey(keyCell.x, keyCell.y),
  ]);
  const items = scatterPickups(maze, rng, recipe, reserved);
  items.set(cellKey(keyCell.x, keyCell.y), { type: "key", x: keyCell.x, y: keyCell.y, taken: false });
  const flooded = floodCorridors(maze, rng, recipe.floodRatio, reserved);
  const deadEnds = new Set(deadEndCells(maze).map((c) => cellKey(c.x, c.y)));

  return {
    ...maze,
    start,
    exit,
    gate,
    keyCell,
    solution,
    parSteps: solution.length - 1,
    items,
    flooded,
    deadEnds,
    wardenPosts: wardenPosts(maze, start, exit, recipe.wardens),
    seedText,
  };
}
