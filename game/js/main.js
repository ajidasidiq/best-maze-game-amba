// Boots Emberwick, runs the frame loop, and sets up the screenshot scenes
// (?shot=cover|tools|flood|finish) as genuine mid-run states.

import {
  createGame, objectiveOf, placeWardenOnRoute, startLevel, toast,
  updateGame, useChalk, useHammer, useScroll, walkRouteInstantly,
} from "./game-state.js";
import { cellKey, findPath } from "./maze-generator.js";
import { attachInput, createInput } from "./input-controls.js";
import { drawWorld } from "./world-renderer.js";
import {
  drawFinished, drawLanternOut, drawSidePanel, drawTitle, drawToasts, drawTopBar,
} from "./hud-renderer.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
const seedBase = params.get("seed") || (shot ? "emberwick-shots" : `emberwick-${Date.now()}`);

const game = createGame(seedBase);
const input = createInput();
let lastCamera = null;

startLevel(game, 1, false);
game.screen = "title";

function routeToKeyThenExit() {
  const run = game.run;
  const toKey = findPath(run.maze, run.maze.start, run.maze.keyCell, run.maze.gate);
  const toExit = findPath(run.maze, run.maze.keyCell, run.maze.exit, null);
  return [...toKey.slice(1), ...toExit.slice(1)];
}

function walkFraction(route, fraction) {
  const count = Math.max(1, Math.floor(route.length * fraction));
  walkRouteInstantly(game, route.slice(0, count));
  return count;
}

function settleShotState(timer, oil) {
  game.run.timer = timer;
  game.run.oil = oil;
  game.toasts = [];
  game.particles = [];
  game.redPulse = 0;
  game.shake = 0;
}

function setupCoverShot() {
  // At the locked sun-gate, key in hand, warden closing in behind.
  startLevel(game, 3, false);
  const route = routeToKeyThenExit();
  walkRouteInstantly(game, route.slice(0, -3));
  placeWardenOnRoute(game, route[route.length - 9], "chase");
  settleShotState(83, 64);
  toast(game, "Bronze key in hand — unlock the sun-gate. The Warden is behind you!", 30);
}

function setupToolsShot() {
  // Key collected, dead end chalked, walking back out past the X.
  startLevel(game, 2, false);
  const toKey = findPath(game.run.maze, game.run.maze.start, game.run.maze.keyCell, game.run.maze.gate);
  walkRouteInstantly(game, toKey.slice(1));
  useChalk(game);
  const backOut = toKey.slice(0, -1).reverse().slice(0, 9);
  walkRouteInstantly(game, backOut);
  placeWardenOnRoute(game, toKey[Math.max(0, toKey.length - 11)], "chase");
  settleShotState(79, 76);
  toast(game, "Bronze key found. Chalk X marks that dead end — now the gate.", 30);
}

function setupFloodShot() {
  startLevel(game, 4, false);
  const route = routeToKeyThenExit();
  const walked = walkFraction(route, 0.38);
  const here = { x: game.run.player.cx, y: game.run.player.cy };
  const gemRoutes = [...game.run.maze.items.values()]
    .filter((item) => item.type === "gem" && !item.taken)
    .map((item) => findPath(game.run.maze, here, item, game.run.maze.gate))
    .filter((path) => path && path.length <= 16)
    .sort((a, b) => a.length - b.length);
  if (gemRoutes.length > 0) walkRouteInstantly(game, gemRoutes[0].slice(1));
  useScroll(game);
  placeWardenOnRoute(game, route[Math.min(route.length - 1, walked + 4)], "patrol");
  settleShotState(71, 43);
  toast(game, "Flooded corridors slow you. The scroll inks your map.", 30);
}

function setupFinishShot() {
  startLevel(game, 2, false);
  const route = routeToKeyThenExit();
  walkRouteInstantly(game, route.slice(0, -1));
  game.run.timer = 96;
  game.run.oil = 58;
  walkRouteInstantly(game, route.slice(-1));
  game.toasts = [];
}

const SHOTS = {
  cover: setupCoverShot,
  tools: setupToolsShot,
  flood: setupFloodShot,
  finish: setupFinishShot,
};
if (shot && SHOTS[shot]) SHOTS[shot]();

const actions = {
  camera() {
    return lastCamera;
  },
  confirm() {
    if (game.screen === "title") startLevel(game, 1, false);
    else if (game.screen === "finished") startLevel(game, game.level + 1, true);
    else if (game.screen === "lantern-out") startLevel(game, game.level, true);
  },
  retry() {
    if (game.screen === "lantern-out") startLevel(game, game.level, true);
  },
  button(id) {
    if (id === "start") startLevel(game, 1, false);
    else if (id === "next") startLevel(game, game.level + 1, true);
    else if (id === "retry") startLevel(game, game.level, true);
    else if (id === "chalk") useChalk(game);
    else if (id === "scroll") useScroll(game);
    else if (id === "hammer") useHammer(game);
  },
};

attachInput(canvas, game, input, actions);

function draw() {
  game.buttons = [];
  ctx.fillStyle = "#07131d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const objective = objectiveOf(game);
  lastCamera = drawWorld(ctx, game, objective);
  drawTopBar(ctx, game);
  drawSidePanel(ctx, game, objective);
  drawToasts(ctx, game);
  if (game.screen === "title") drawTitle(ctx, game);
  if (game.screen === "finished") drawFinished(ctx, game);
  if (game.screen === "lantern-out") drawLanternOut(ctx, game);
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!shot) updateGame(game, dt, input);
  else game.timeNow += dt;
  draw();
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);

// A tiny handle for play-testing in the console; not used by the game.
window.emberwick = { game, startLevel, cellKey };
