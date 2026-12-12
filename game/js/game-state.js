// The run itself: movement, the fading lantern, tools that change the
// route, the warden, wrong-turn costs, scoring and level flow.

import { recipeForLevel, parSecondsFor } from "./level-recipes.js";
import {
  DIRS, cellAt, cellKey, edgeMatches, findPath, generateMaze, openNeighbours,
} from "./maze-generator.js";
import { sounds } from "./audio-synth.js";

export const VIEW = { width: 1280, height: 720 };
export const WORLD_RECT = { x: 16, y: 78, w: 884, h: 626 };
export const PANEL_RECT = { x: 916, y: 78, w: 348, h: 626 };
export const CELL = 58;

const WALK_SPEED = 5.4;
const SPRINT_SPEED = 7.9;

export function createGame(seedBase) {
  return {
    seedBase: seedBase || `emberwick-${Date.now()}`,
    screen: "title",
    level: 1,
    totalScore: 0,
    bestLevel: 1,
    timeNow: 0,
    shake: 0,
    redPulse: 0,
    goldFlash: 0,
    toasts: [],
    particles: [],
    buttons: [],
    hoverCell: null,
    run: null,
  };
}

export function startLevel(game, level, keepScore) {
  const recipe = recipeForLevel(level);
  const maze = generateMaze(recipe, `${game.seedBase}-level-${level}`);
  const run = {
    recipe,
    maze,
    parSeconds: parSecondsFor(recipe, maze.parSteps),
    player: {
      cx: maze.start.x, cy: maze.start.y,
      px: maze.start.x, py: maze.start.y,
      tx: maze.start.x, ty: maze.start.y,
      dir: "east", facing: "east", moving: false, bob: 0, invulnerable: 0,
    },
    heldDirs: [],
    bufferedDir: null,
    clickPath: [],
    explored: new Set(),
    seen: new Set(),
    chalkMarks: new Set(),
    timer: 0,
    steps: 0,
    deadEndsHit: new Set(),
    gems: 0,
    score: 0,
    oil: 100,
    keys: 0,
    chalk: 3,
    hammers: 1,
    scrolls: level >= 2 ? 1 : 0,
    gateOpen: false,
    finished: null,
    wardens: maze.wardenPosts.map((post, i) => ({
      px: post.x, py: post.y, cx: post.x, cy: post.y,
      home: post, path: [], pathIndex: 0, repathIn: i * 0.3,
      mode: "patrol", stun: 0, phase: i * 2.1,
    })),
  };
  game.level = level;
  game.bestLevel = Math.max(game.bestLevel, level);
  game.run = run;
  game.screen = "playing";
  game.toasts = [];
  game.particles = [];
  if (!keepScore) game.totalScore = 0;
  revealAround(game, run.player.cx, run.player.cy, 2.6);
  toast(game, recipe.lesson, 4.2);
  return run;
}

export function toast(game, text, seconds) {
  game.toasts.push({ text, until: game.timeNow + (seconds || 2.4) });
  if (game.toasts.length > 2) game.toasts.shift();
}

export function burst(game, cellX, cellY, colour, count, spread) {
  for (let i = 0; i < (count || 18); i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (spread || 1.6) * (0.35 + Math.random());
    game.particles.push({
      x: cellX + 0.5, y: cellY + 0.5,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      life: 0.55 + Math.random() * 0.6, maxLife: 1.15,
      colour, size: 2 + Math.random() * 3.5,
    });
  }
}

function revealAround(game, cx, cy, radius) {
  const run = game.run;
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      if (!cellAt(run.maze, x, y)) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d <= radius) run.seen.add(cellKey(x, y));
      if (d <= 1.45) run.explored.add(cellKey(x, y));
    }
  }
  run.explored.add(cellKey(cx, cy));
}

export function objectiveOf(game) {
  const run = game.run;
  if (!run) return { label: "", steps: null };
  const here = { x: run.player.cx, y: run.player.cy };
  if (run.keys === 0 && !run.gateOpen) {
    const path = findPath(run.maze, here, run.maze.keyCell, run.maze.gate);
    return { label: "Find the bronze key", steps: path ? path.length - 1 : null, target: run.maze.keyCell, icon: "key" };
  }
  if (!run.gateOpen) {
    const gateNear = { x: run.maze.gate.ax, y: run.maze.gate.ay };
    const path = findPath(run.maze, here, gateNear, run.maze.gate);
    return { label: "Unlock the sun-gate", steps: path ? path.length - 1 : null, target: gateNear, icon: "gate" };
  }
  const path = findPath(run.maze, here, run.maze.exit, null);
  return { label: "Escape through the sun-gate", steps: path ? path.length - 1 : null, target: run.maze.exit, icon: "exit" };
}

function blockedEdgeFor(game) {
  const run = game.run;
  return run.gateOpen ? null : run.maze.gate;
}

export function planClickPath(game, target) {
  const run = game.run;
  if (!run || game.screen !== "playing") return false;
  if (!cellAt(run.maze, target.x, target.y)) return false;
  // With the key in hand you may plan through the gate; you will unlock it
  // as you reach it. Without the key the gate blocks the plan.
  const blocked = run.gateOpen || run.keys > 0 ? null : run.maze.gate;
  const path = findPath(run.maze, { x: run.player.cx, y: run.player.cy }, target, blocked);
  if (!path || path.length < 2) return false;
  run.clickPath = path.slice(1);
  run.bufferedDir = null;
  return true;
}

function tryUnlockGate(game) {
  const run = game.run;
  if (run.gateOpen) return false;
  if (run.keys <= 0) {
    sounds.lockedGate();
    game.shake = Math.max(game.shake, 0.14);
    toast(game, "Locked. The bronze key is somewhere in a dead end.", 2.6);
    return false;
  }
  run.keys -= 1;
  run.gateOpen = true;
  run.score += 150;
  game.goldFlash = 0.7;
  sounds.gateOpens();
  burst(game, run.maze.gate.ax, run.maze.gate.ay, "#ffd166", 30, 2.2);
  toast(game, "The sun-gate swings open. Run for the light!", 3);
  return true;
}

function stepIntoCell(game, x, y) {
  const run = game.run;
  const player = run.player;
  player.cx = x;
  player.cy = y;
  run.steps += 1;
  revealAround(game, x, y, 2.6 * run.recipe.lantern + 0.7);
  const flooded = run.maze.flooded.has(cellKey(x, y));
  sounds.step(flooded);
  if (flooded && Math.random() < 0.5) sounds.splash();

  const item = run.maze.items.get(cellKey(x, y));
  if (item && !item.taken) collectItem(game, item);

  const key = cellKey(x, y);
  const isExit = x === run.maze.exit.x && y === run.maze.exit.y;
  if (!isExit && run.maze.deadEnds.has(key) && !run.deadEndsHit.has(key)
      && !(x === run.maze.start.x && y === run.maze.start.y)) {
    run.deadEndsHit.add(key);
    run.timer += 3;
    run.oil = Math.max(1, run.oil - 4);
    run.score = Math.max(0, run.score - 40);
    game.redPulse = 0.85;
    game.shake = Math.max(game.shake, 0.22);
    sounds.deadEnd();
    burst(game, x, y, "#e4572e", 12, 1.1);
    toast(game, "Thorn snare — dead end! +3s, oil spilled. Chalk it (C).", 2.8);
  }
  if (isExit && run.gateOpen) finishLevel(game);
}

function collectItem(game, item) {
  const run = game.run;
  item.taken = true;
  const names = {
    key: "Bronze key! Now find the locked sun-gate.",
    oil: "Lantern oil +35.",
    gem: "Sun-gem +150.",
    chalk: "Chalk +2. Mark dead ends with C.",
    hammer: "Hammer +1. Face a wall and press H to break through.",
    scroll: "Map scroll +1. Press R to ink the map around you.",
  };
  if (item.type === "key") { run.keys += 1; run.score += 100; sounds.key(); }
  if (item.type === "oil") { run.oil = Math.min(100, run.oil + 35); sounds.pickup(); }
  if (item.type === "gem") { run.gems += 1; run.score += 150; sounds.pickup(); }
  if (item.type === "chalk") { run.chalk += 2; sounds.pickup(); }
  if (item.type === "hammer") { run.hammers += 1; sounds.pickup(); }
  if (item.type === "scroll") { run.scrolls += 1; sounds.scroll(); }
  burst(game, item.x, item.y, item.type === "gem" ? "#7bf1d3" : "#ffd166", 16, 1.5);
  toast(game, names[item.type], 2.8);
}

function finishLevel(game) {
  const run = game.run;
  const timeBonus = Math.max(0, Math.round((run.parSeconds - run.timer) * 8));
  const stepBonus = Math.max(0, Math.round((run.maze.parSteps * 1.6 - run.steps) * 4));
  const escapeBonus = 1000;
  run.score += escapeBonus + timeBonus + stepBonus;
  const efficiency = run.maze.parSteps / Math.max(1, run.steps);
  const stars = efficiency > 0.62 && run.deadEndsHit.size <= 2 ? 3
    : efficiency > 0.42 ? 2 : 1;
  run.finished = {
    time: run.timer, steps: run.steps, parSteps: run.maze.parSteps,
    parSeconds: run.parSeconds, deadEnds: run.deadEndsHit.size,
    gems: run.gems, escapeBonus, timeBonus, stepBonus,
    levelScore: run.score, stars,
  };
  game.totalScore += run.score;
  game.screen = "finished";
  game.goldFlash = 1;
  sounds.win();
  burst(game, run.maze.exit.x, run.maze.exit.y, "#ffd166", 46, 2.8);
  burst(game, run.maze.exit.x, run.maze.exit.y, "#7bf1d3", 30, 2.1);
}

export function useChalk(game) {
  const run = game.run;
  if (!run || game.screen !== "playing") return;
  const key = cellKey(run.player.cx, run.player.cy);
  if (run.chalkMarks.has(key)) {
    toast(game, "Already chalked. The X means: not this way.", 2);
    return;
  }
  if (run.chalk <= 0) {
    toast(game, "No chalk left. Find a chalk bundle.", 2.2);
    return;
  }
  run.chalk -= 1;
  run.chalkMarks.add(key);
  run.seen.add(key);
  sounds.chalk();
  burst(game, run.player.cx, run.player.cy, "#ffffff", 8, 0.8);
  toast(game, `Chalk X dropped. ${run.chalk} left.`, 1.8);
}

export function useHammer(game) {
  const run = game.run;
  if (!run || game.screen !== "playing") return;
  const player = run.player;
  const dir = DIRS[player.facing];
  const here = cellAt(run.maze, player.cx, player.cy);
  const beyond = cellAt(run.maze, player.cx + dir.dx, player.cy + dir.dy);
  if (!beyond) {
    toast(game, "That is the outer wall. No hammer breaks the deep.", 2.4);
    return;
  }
  if (!here.walls[dir.wall]) {
    toast(game, "No wall that way — the corridor is already open.", 2);
    return;
  }
  if (run.hammers <= 0) {
    toast(game, "No hammer. Find one in a dead end.", 2.2);
    return;
  }
  run.hammers -= 1;
  here.walls[dir.wall] = false;
  beyond.walls[dir.opposite] = false;
  run.maze.deadEnds.delete(cellKey(player.cx, player.cy));
  run.maze.deadEnds.delete(cellKey(beyond.x, beyond.y));
  game.shake = Math.max(game.shake, 0.3);
  sounds.hammer();
  burst(game, beyond.x, beyond.y, "#c9b18c", 26, 2);
  toast(game, "Wall broken! A new route — the map redraws itself.", 2.8);
}

export function useScroll(game) {
  const run = game.run;
  if (!run || game.screen !== "playing") return;
  if (run.scrolls <= 0) {
    toast(game, "No map scroll. Dead ends hide them.", 2.2);
    return;
  }
  run.scrolls -= 1;
  const r = 7;
  for (let y = run.player.cy - r; y <= run.player.cy + r; y += 1) {
    for (let x = run.player.cx - r; x <= run.player.cx + r; x += 1) {
      if (cellAt(run.maze, x, y) && Math.hypot(x - run.player.cx, y - run.player.cy) <= r) {
        run.seen.add(cellKey(x, y));
        run.explored.add(cellKey(x, y));
      }
    }
  }
  sounds.scroll();
  game.goldFlash = Math.max(game.goldFlash, 0.35);
  toast(game, "The scroll inks the map around you.", 2.4);
}

function nextStepDirection(game) {
  const run = game.run;
  const player = run.player;
  const candidates = [];
  if (run.bufferedDir) candidates.push(run.bufferedDir);
  for (let i = run.heldDirs.length - 1; i >= 0; i -= 1) candidates.push(run.heldDirs[i]);
  for (const name of candidates) {
    const dir = DIRS[name];
    const cell = cellAt(run.maze, player.cx, player.cy);
    if (cell.walls[dir.wall]) {
      if (name === run.bufferedDir || name === run.heldDirs[run.heldDirs.length - 1]) {
        player.facing = name;
      }
      continue;
    }
    const nx = player.cx + dir.dx;
    const ny = player.cy + dir.dy;
    if (!run.gateOpen && edgeMatches(run.maze.gate, player.cx, player.cy, nx, ny)) {
      player.facing = name;
      if (tryUnlockGate(game)) return name;
      run.bufferedDir = null;
      return null;
    }
    return name;
  }
  if (run.clickPath.length > 0) {
    const target = run.clickPath[0];
    const dx = target.x - player.cx;
    const dy = target.y - player.cy;
    if (Math.abs(dx) + Math.abs(dy) !== 1) {
      run.clickPath = [];
      return null;
    }
    const name = Object.keys(DIRS).find((n) => DIRS[n].dx === dx && DIRS[n].dy === dy);
    if (!run.gateOpen && edgeMatches(run.maze.gate, player.cx, player.cy, target.x, target.y)) {
      player.facing = name;
      if (!tryUnlockGate(game)) {
        run.clickPath = [];
        return null;
      }
    }
    run.clickPath.shift();
    return name;
  }
  return null;
}

function updatePlayer(game, dt, sprinting) {
  const run = game.run;
  const player = run.player;
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  if (!player.moving) {
    const name = nextStepDirection(game);
    if (name) {
      const dir = DIRS[name];
      player.dir = name;
      player.facing = name;
      player.tx = player.cx + dir.dx;
      player.ty = player.cy + dir.dy;
      player.moving = true;
    }
  }
  if (!player.moving) return;
  const flooded = run.maze.flooded.has(cellKey(player.cx, player.cy))
    || run.maze.flooded.has(cellKey(player.tx, player.ty));
  let speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (flooded) speed *= 0.55;
  const dx = player.tx - player.px;
  const dy = player.ty - player.py;
  const distance = Math.hypot(dx, dy);
  const step = speed * dt;
  player.bob += dt * (sprinting ? 13 : 10);
  if (step >= distance) {
    player.px = player.tx;
    player.py = player.ty;
    player.moving = false;
    stepIntoCell(game, player.tx, player.ty);
    // Instant cornering: if a direction is already held, keep flowing.
    if (game.screen === "playing") updatePlayer(game, Math.max(0, dt - distance / speed), sprinting);
  } else {
    player.px += (dx / distance) * step;
    player.py += (dy / distance) * step;
  }
}

function updateWarden(game, warden, dt) {
  const run = game.run;
  if (warden.stun > 0) {
    warden.stun -= dt;
    return;
  }
  warden.repathIn -= dt;
  const playerCell = { x: run.player.cx, y: run.player.cy };
  const wardenCell = { x: Math.round(warden.px), y: Math.round(warden.py) };
  if (warden.repathIn <= 0) {
    warden.repathIn = 0.45;
    const toPlayer = findPath(run.maze, wardenCell, playerCell, blockedEdgeFor(game));
    if (toPlayer && toPlayer.length - 1 <= 7) {
      warden.mode = "chase";
      warden.path = toPlayer.slice(1);
    } else {
      warden.mode = "patrol";
      if (warden.path.length === 0) {
        const neighbours = openNeighbours(run.maze, wardenCell.x, wardenCell.y, blockedEdgeFor(game));
        const far = neighbours.length ? neighbours[Math.floor(Math.random() * neighbours.length)] : null;
        const goal = far && Math.random() < 0.7
          ? { x: far.x + Math.round((Math.random() - 0.5) * 8), y: far.y + Math.round((Math.random() - 0.5) * 8) }
          : warden.home;
        const clamped = {
          x: Math.max(0, Math.min(run.maze.cols - 1, goal.x)),
          y: Math.max(0, Math.min(run.maze.rows - 1, goal.y)),
        };
        const path = findPath(run.maze, wardenCell, clamped, blockedEdgeFor(game));
        warden.path = path ? path.slice(1) : [];
      }
    }
  }
  if (warden.path.length === 0) return;
  const target = warden.path[0];
  const dx = target.x - warden.px;
  const dy = target.y - warden.py;
  const distance = Math.hypot(dx, dy);
  const speed = run.recipe.wardenSpeed * (warden.mode === "chase" ? 1.12 : 0.78);
  const step = speed * dt;
  if (step >= distance) {
    warden.px = target.x;
    warden.py = target.y;
    warden.cx = target.x;
    warden.cy = target.y;
    warden.path.shift();
  } else {
    warden.px += (dx / distance) * step;
    warden.py += (dy / distance) * step;
  }
  const gap = Math.hypot(warden.px - run.player.px, warden.py - run.player.py);
  if (gap < 0.46 && run.player.invulnerable <= 0 && game.screen === "playing") {
    catchPlayer(game, warden);
  }
}

function catchPlayer(game, warden) {
  const run = game.run;
  run.timer += 8;
  run.oil = Math.max(1, run.oil - 12);
  run.score = Math.max(0, run.score - 100);
  game.redPulse = 1;
  game.shake = Math.max(game.shake, 0.4);
  sounds.caught();
  burst(game, run.player.cx, run.player.cy, "#e4572e", 24, 2);
  toast(game, "The Warden caught you! +8s, oil spilled, back to the dock.", 3.4);
  run.player.cx = run.maze.start.x;
  run.player.cy = run.maze.start.y;
  run.player.px = run.maze.start.x;
  run.player.py = run.maze.start.y;
  run.player.tx = run.maze.start.x;
  run.player.ty = run.maze.start.y;
  run.player.moving = false;
  run.player.invulnerable = 2.5;
  run.clickPath = [];
  warden.stun = 2.2;
  warden.path = [];
  revealAround(game, run.player.cx, run.player.cy, 2.6);
}

export function updateGame(game, dt, input) {
  game.timeNow += dt;
  game.shake = Math.max(0, game.shake - dt * 1.8);
  game.redPulse = Math.max(0, game.redPulse - dt * 1.4);
  game.goldFlash = Math.max(0, game.goldFlash - dt * 1.2);
  game.toasts = game.toasts.filter((t) => t.until > game.timeNow);
  for (const particle of game.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 2.4 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.screen !== "playing" || !game.run) return;
  const run = game.run;
  run.timer += dt;
  const drain = (100 / run.recipe.oilSeconds) * (input.sprinting && run.player.moving ? 1.7 : 1);
  run.oil -= drain * dt;
  if (run.oil <= 0) {
    run.oil = 0;
    game.screen = "lantern-out";
    sounds.lanternOut();
    return;
  }
  updatePlayer(game, dt, input.sprinting);
  for (const warden of run.wardens) updateWarden(game, warden, dt);
}

// Walks a planned route cell by cell without animation. Used by the
// screenshot scenes so they show a genuine mid-run state: explored map,
// collected pickups, an unlocked gate, counted steps.
export function walkRouteInstantly(game, cells) {
  const run = game.run;
  for (const cell of cells) {
    if (!run.gateOpen && edgeMatches(run.maze.gate, run.player.cx, run.player.cy, cell.x, cell.y)) {
      tryUnlockGate(game);
    }
    run.player.px = cell.x;
    run.player.py = cell.y;
    run.player.tx = cell.x;
    run.player.ty = cell.y;
    run.player.moving = false;
    stepIntoCell(game, cell.x, cell.y);
    if (game.screen !== "playing") break;
  }
  game.redPulse = 0;
  game.shake = 0;
}

export function placeWardenOnRoute(game, cell, mode) {
  const warden = game.run.wardens[0];
  if (!warden || !cell) return;
  warden.px = cell.x;
  warden.py = cell.y;
  warden.cx = cell.x;
  warden.cy = cell.y;
  warden.path = [];
  warden.mode = mode || "chase";
  warden.stun = 0;
  game.run.seen.add(cellKey(cell.x, cell.y));
}

export function exploredPercent(game) {
  const run = game.run;
  if (!run) return 0;
  return Math.round((run.explored.size / (run.maze.cols * run.maze.rows)) * 100);
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
