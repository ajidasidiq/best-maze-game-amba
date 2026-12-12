// Draws the sunken maze itself: stone corridors, the golden sun-gate,
// pickups, chalk, flood water, the keeper, the warden and lantern light.

import { CELL, WORLD_RECT } from "./game-state.js";
import { DIRS, cellAt, cellKey } from "./maze-generator.js";

export const PALETTE = {
  ink: "#0b1c26",
  deep: "#102a38",
  floorA: "#1d4250",
  floorB: "#193845",
  trail: "#2c5a52",
  wall: "#0e2f42",
  wallTop: "#2e6b7a",
  wallEdge: "#79b5ad",
  parchment: "#f0dcb2",
  amber: "#ffb042",
  gold: "#ffd166",
  bronze: "#d98e4a",
  danger: "#e4572e",
  gem: "#7bf1d3",
  water: "#2e8fb8",
};

export function cameraFor(game) {
  // The keeper stays centred; beyond the outer wall is deep water, so the
  // exit arch and the player are never clipped by the panel at the edges.
  const run = game.run;
  const margin = CELL * 2;
  const mazeW = run.maze.cols * CELL;
  const mazeH = run.maze.rows * CELL;
  let camX = (run.player.px + 0.5) * CELL - WORLD_RECT.w / 2;
  let camY = (run.player.py + 0.5) * CELL - WORLD_RECT.h / 2;
  camX = Math.max(-margin, Math.min(Math.max(-margin, mazeW - WORLD_RECT.w + margin), camX));
  camY = Math.max(-margin, Math.min(Math.max(-margin, mazeH - WORLD_RECT.h + margin), camY));
  if (game.shake > 0) {
    camX += (Math.random() - 0.5) * game.shake * 22;
    camY += (Math.random() - 0.5) * game.shake * 22;
  }
  return { x: camX, y: camY };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloors(ctx, game, cam) {
  const run = game.run;
  const x0 = Math.max(0, Math.floor(cam.x / CELL));
  const y0 = Math.max(0, Math.floor(cam.y / CELL));
  const x1 = Math.min(run.maze.cols - 1, Math.ceil((cam.x + WORLD_RECT.w) / CELL));
  const y1 = Math.min(run.maze.rows - 1, Math.ceil((cam.y + WORLD_RECT.h) / CELL));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const px = WORLD_RECT.x + x * CELL - cam.x;
      const py = WORLD_RECT.y + y * CELL - cam.y;
      const key = cellKey(x, y);
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px, py, CELL, CELL);
      if (run.explored.has(key)) {
        ctx.fillStyle = "rgba(255,176,66,0.13)";
        ctx.fillRect(px, py, CELL, CELL);
      }
      ctx.strokeStyle = "rgba(6,20,28,0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
      if (run.maze.flooded.has(key)) drawFloodCell(ctx, game, px, py, x, y);
      if (run.chalkMarks.has(key)) drawChalkMark(ctx, px, py);
    }
  }
}

function drawFloodCell(ctx, game, px, py, x, y) {
  const wave = Math.sin(game.timeNow * 2.4 + x * 1.3 + y * 0.9) * 3;
  ctx.fillStyle = "rgba(46,143,184,0.55)";
  ctx.fillRect(px + 3, py + 8 + wave * 0.3, CELL - 6, CELL - 13);
  ctx.strokeStyle = "rgba(190,240,255,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 4; i += 1) {
    const wx = px + 7 + i * ((CELL - 14) / 4);
    const wy = py + CELL * 0.42 + Math.sin(game.timeNow * 3 + x + i * 1.7) * 3;
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();
}

function drawChalkMark(ctx, px, py) {
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  const m = CELL * 0.28;
  ctx.beginPath();
  ctx.moveTo(px + m, py + m);
  ctx.lineTo(px + CELL - m, py + CELL - m);
  ctx.moveTo(px + CELL - m, py + m);
  ctx.lineTo(px + m, py + CELL - m);
  ctx.stroke();
}

function wallSegment(ctx, x1, y1, x2, y2) {
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.42)";
  ctx.lineWidth = CELL * 0.4;
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 5);
  ctx.lineTo(x2, y2 + 5);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wall;
  ctx.lineWidth = CELL * 0.38;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wallTop;
  ctx.lineWidth = CELL * 0.27;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - 3);
  ctx.lineTo(x2, y2 - 3);
  ctx.stroke();
  ctx.strokeStyle = "rgba(160,225,210,0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - CELL * 0.16);
  ctx.lineTo(x2, y2 - CELL * 0.16);
  ctx.stroke();
}

function drawWalls(ctx, game, cam) {
  const run = game.run;
  for (const cell of run.maze.cells) {
    const px = WORLD_RECT.x + cell.x * CELL - cam.x;
    const py = WORLD_RECT.y + cell.y * CELL - cam.y;
    if (px < WORLD_RECT.x - CELL || py < WORLD_RECT.y - CELL
        || px > WORLD_RECT.x + WORLD_RECT.w || py > WORLD_RECT.y + WORLD_RECT.h) continue;
    if (cell.walls.n) wallSegment(ctx, px, py, px + CELL, py);
    if (cell.walls.w) wallSegment(ctx, px, py, px, py + CELL);
    if (cell.x === run.maze.cols - 1 && cell.walls.e) wallSegment(ctx, px + CELL, py, px + CELL, py + CELL);
    if (cell.y === run.maze.rows - 1 && cell.walls.s) wallSegment(ctx, px, py + CELL, px + CELL, py + CELL);
  }
}

export function drawItemIcon(ctx, type, cx, cy, size, timeNow) {
  const bob = Math.sin((timeNow || 0) * 3 + cx * 0.05) * size * 0.06;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  const s = size;
  if (type === "key") {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = s * 0.16;
    ctx.beginPath();
    ctx.arc(-s * 0.22, -s * 0.12, s * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.02, s * 0.04);
    ctx.lineTo(s * 0.42, s * 0.4);
    ctx.moveTo(s * 0.24, s * 0.24);
    ctx.lineTo(s * 0.42, s * 0.1);
    ctx.moveTo(s * 0.38, s * 0.36);
    ctx.lineTo(s * 0.52, s * 0.22);
    ctx.stroke();
  } else if (type === "oil") {
    ctx.fillStyle = "#8a5a24";
    roundedRect(ctx, -s * 0.24, -s * 0.28, s * 0.48, s * 0.68, s * 0.14);
    ctx.fill();
    ctx.fillStyle = PALETTE.amber;
    roundedRect(ctx, -s * 0.17, -s * 0.02, s * 0.34, s * 0.32, s * 0.08);
    ctx.fill();
    ctx.fillStyle = "#5b3a14";
    ctx.fillRect(-s * 0.1, -s * 0.44, s * 0.2, s * 0.18);
  } else if (type === "gem") {
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.44);
    ctx.lineTo(s * 0.34, -s * 0.08);
    ctx.lineTo(0, s * 0.46);
    ctx.lineTo(-s * 0.34, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.08);
    ctx.lineTo(s * 0.34, -s * 0.08);
    ctx.moveTo(0, -s * 0.44);
    ctx.lineTo(0, s * 0.46);
    ctx.stroke();
  } else if (type === "chalk") {
    ctx.fillStyle = "#ffffff";
    ctx.save();
    ctx.rotate(-0.6);
    roundedRect(ctx, -s * 0.42, -s * 0.13, s * 0.84, s * 0.26, s * 0.1);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.34);
    ctx.lineTo(s * 0.3, s * 0.34);
    ctx.stroke();
  } else if (type === "hammer") {
    ctx.strokeStyle = "#9a6a35";
    ctx.lineWidth = s * 0.16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, s * 0.42);
    ctx.lineTo(s * 0.18, -s * 0.1);
    ctx.stroke();
    ctx.fillStyle = "#b9c6cc";
    ctx.save();
    ctx.translate(s * 0.24, -s * 0.22);
    ctx.rotate(0.7);
    roundedRect(ctx, -s * 0.42, -s * 0.18, s * 0.84, s * 0.36, s * 0.08);
    ctx.fill();
    ctx.restore();
  } else if (type === "scroll") {
    ctx.fillStyle = PALETTE.parchment;
    roundedRect(ctx, -s * 0.36, -s * 0.3, s * 0.72, s * 0.6, s * 0.1);
    ctx.fill();
    ctx.strokeStyle = "#a67c3d";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.14 + i * s * 0.16);
      ctx.lineTo(s * 0.24, -s * 0.14 + i * s * 0.16);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(s * 0.2, s * 0.2, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPickups(ctx, game, cam) {
  const run = game.run;
  for (const item of run.maze.items.values()) {
    if (item.taken) continue;
    const px = WORLD_RECT.x + (item.x + 0.5) * CELL - cam.x;
    const py = WORLD_RECT.y + (item.y + 0.5) * CELL - cam.y;
    if (px < WORLD_RECT.x - CELL || py < WORLD_RECT.y - CELL
        || px > WORLD_RECT.x + WORLD_RECT.w + CELL || py > WORLD_RECT.y + WORLD_RECT.h + CELL) continue;
    const glow = ctx.createRadialGradient(px, py, 2, px, py, CELL * 0.55);
    glow.addColorStop(0, item.type === "key" ? "rgba(255,209,102,0.5)" : "rgba(255,255,255,0.2)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(px - CELL * 0.55, py - CELL * 0.55, CELL * 1.1, CELL * 1.1);
    drawItemIcon(ctx, item.type, px, py, item.type === "key" ? 34 : 30, game.timeNow);
    if (item.type === "key") {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = "bold 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("KEY", px, py - 24);
    }
  }
}

function drawGateAndExit(ctx, game, cam) {
  const run = game.run;
  const exit = run.maze.exit;
  const ex = WORLD_RECT.x + (exit.x + 0.5) * CELL - cam.x;
  const ey = WORLD_RECT.y + (exit.y + 0.5) * CELL - cam.y;
  const pulse = 0.75 + Math.sin(game.timeNow * 3.2) * 0.25;
  // Light beam so the way out is worth finding from across the maze.
  const beam = ctx.createLinearGradient(ex, ey - 190, ex, ey);
  beam.addColorStop(0, "rgba(255,209,102,0)");
  beam.addColorStop(1, `rgba(255,209,102,${0.34 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - 13, ey);
  ctx.lineTo(ex - 34, ey - 190);
  ctx.lineTo(ex + 34, ey - 190);
  ctx.lineTo(ex + 13, ey);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(ex, ey, 4, ex, ey, CELL * 1.25);
  glow.addColorStop(0, `rgba(255,224,150,${0.85 * pulse})`);
  glow.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(ex - CELL * 1.25, ey - CELL * 1.25, CELL * 2.5, CELL * 2.5);
  // Golden arch.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(ex, ey + 12, 21, Math.PI, 0);
  ctx.moveTo(ex - 21, ey + 12);
  ctx.lineTo(ex - 21, ey + 24);
  ctx.moveTo(ex + 21, ey + 12);
  ctx.lineTo(ex + 21, ey + 24);
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath();
  ctx.arc(ex, ey - 4, 9 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "center";
  const labelW = 52;
  ctx.fillStyle = PALETTE.gold;
  roundedRect(ctx, ex - labelW / 2, ey - 48, labelW, 20, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("EXIT", ex, ey - 34);

  // The locked gate bars across its passage.
  const gate = run.maze.gate;
  const gx = WORLD_RECT.x + ((gate.ax + gate.bx) / 2 + 0.5) * CELL - cam.x;
  const gy = WORLD_RECT.y + ((gate.ay + gate.by) / 2 + 0.5) * CELL - cam.y;
  const vertical = gate.ax === gate.bx;
  ctx.save();
  ctx.translate(gx, gy);
  if (!vertical) ctx.rotate(Math.PI / 2);
  if (run.gateOpen) {
    ctx.fillStyle = "rgba(217,142,74,0.85)";
    roundedRect(ctx, -CELL * 0.52, -7, 12, CELL * 0.62, 5);
    ctx.fill();
    roundedRect(ctx, CELL * 0.52 - 12, -7, 12, CELL * 0.62, 5);
    ctx.fill();
  } else {
    ctx.fillStyle = "#6e4520";
    roundedRect(ctx, -CELL * 0.54, -9, CELL * 1.08, 18, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.bronze;
    for (let i = -2; i <= 2; i += 1) {
      roundedRect(ctx, i * 15 - 4, -CELL * 0.34, 8, CELL * 0.68, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-2, -1, 4, 8);
  }
  ctx.restore();
  if (!run.gateOpen) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "center";
    if (vertical) ctx.fillText("LOCKED GATE", gx - CELL * 0.95, gy + 4);
    else ctx.fillText("LOCKED GATE", gx, gy - CELL * 0.52);
  }

  // Start dock.
  const sx = WORLD_RECT.x + (run.maze.start.x + 0.5) * CELL - cam.x;
  const sy = WORLD_RECT.y + (run.maze.start.y + 0.5) * CELL - cam.y;
  ctx.strokeStyle = "rgba(240,220,178,0.65)";
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(sx, sy, 19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(240,220,178,0.8)";
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("DOCK", sx, sy + 32);
}

function drawKeeper(ctx, game, cam) {
  const run = game.run;
  const player = run.player;
  const px = WORLD_RECT.x + (player.px + 0.5) * CELL - cam.x;
  const py = WORLD_RECT.y + (player.py + 0.5) * CELL - cam.y;
  const bob = player.moving ? Math.abs(Math.sin(player.bob)) * 4 : Math.sin(game.timeNow * 2.2) * 1.4;
  const blink = player.invulnerable > 0 && Math.floor(game.timeNow * 10) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(px, py + 20, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const flip = player.facing === "west" ? -1 : 1;
  ctx.translate(px, py - bob);
  ctx.scale(flip, 1);
  // Cloak.
  ctx.fillStyle = "#b5442c";
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.quadraticCurveTo(17, -14, 15, 14);
  ctx.quadraticCurveTo(8, 20, 0, 18);
  ctx.quadraticCurveTo(-10, 20, -15, 13);
  ctx.quadraticCurveTo(-16, -13, 0, -22);
  ctx.fill();
  ctx.fillStyle = "#8f3120";
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.quadraticCurveTo(17, -14, 15, 14);
  ctx.quadraticCurveTo(6, 18, 2, 10);
  ctx.quadraticCurveTo(4, -8, 0, -22);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(1, -17, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe3b3";
  ctx.beginPath();
  ctx.arc(3, -15, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(6.5, -16, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(5, -11.5, 3.2, 0.15 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // Scarf.
  ctx.fillStyle = "#2e8f86";
  roundedRect(ctx, -9, -8, 20, 7, 3.5);
  ctx.fill();
  // Arm and swinging lantern.
  const swing = Math.sin(player.bob * 0.9 + game.timeNow * 1.6) * 4;
  ctx.strokeStyle = "#8f3120";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(19, 7 + swing * 0.4);
  ctx.stroke();
  const lx = 21 + swing * 0.5;
  const ly = 12 + swing * 0.4;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
  glow.addColorStop(0, "rgba(255,205,110,0.95)");
  glow.addColorStop(1, "rgba(255,176,66,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 34, ly - 34, 68, 68);
  ctx.strokeStyle = "#5b3a14";
  ctx.lineWidth = 2.5;
  roundedRect(ctx, lx - 7, ly - 9, 14, 18, 4);
  ctx.stroke();
  ctx.fillStyle = "#ffd98a";
  roundedRect(ctx, lx - 5, ly - 6, 10, 12, 3);
  ctx.fill();
  ctx.fillStyle = "#fff7dd";
  ctx.beginPath();
  ctx.ellipse(lx, ly, 3, 5 + Math.sin(game.timeNow * 11) * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWarden(ctx, game, cam, warden) {
  const px = WORLD_RECT.x + (warden.px + 0.5) * CELL - cam.x;
  const py = WORLD_RECT.y + (warden.py + 0.5) * CELL - cam.y;
  if (px < WORLD_RECT.x - CELL || py < WORLD_RECT.y - CELL
      || px > WORLD_RECT.x + WORLD_RECT.w + CELL || py > WORLD_RECT.y + WORLD_RECT.h + CELL) return;
  const sway = Math.sin(game.timeNow * 3.4 + warden.phase) * 3;
  ctx.save();
  ctx.translate(px + sway * 0.4, py);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 23, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17222e";
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(16, -20, 13, 20);
  ctx.quadraticCurveTo(6, 15, 2, 22);
  ctx.quadraticCurveTo(-3, 15, -8, 21);
  ctx.quadraticCurveTo(-15, 12, -13, -18);
  ctx.quadraticCurveTo(-9, -28, 0, -30);
  ctx.fill();
  ctx.fillStyle = "#e8e3d3";
  ctx.beginPath();
  ctx.ellipse(0, -20, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const chasing = warden.mode === "chase" && warden.stun <= 0;
  ctx.fillStyle = chasing ? PALETTE.danger : "#24313d";
  ctx.beginPath();
  ctx.arc(-3.4, -21, 1.9, 0, Math.PI * 2);
  ctx.arc(3.4, -21, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#24313d";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, -13.5, 3.6, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = chasing ? PALETTE.danger : "#7a2e35";
  roundedRect(ctx, -10, -10, 20, 6, 3);
  ctx.fill();
  if (chasing) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = "bold 17px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 0, -40 + Math.sin(game.timeNow * 8) * 2);
  }
  if (warden.stun > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("✦ ✦", 0, -38);
  }
  ctx.restore();
}

function drawCompassArrow(ctx, game, cam, objective) {
  if (!objective || !objective.target) return;
  const run = game.run;
  const px = WORLD_RECT.x + (run.player.px + 0.5) * CELL - cam.x;
  const py = WORLD_RECT.y + (run.player.py + 0.5) * CELL - cam.y;
  const angle = Math.atan2(objective.target.y - run.player.py, objective.target.x - run.player.px);
  const orbit = 34 + Math.sin(game.timeNow * 3) * 2.5;
  const ax = px + Math.cos(angle) * orbit;
  const ay = py + Math.sin(angle) * orbit;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = "rgba(11,28,38,0.8)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-2.5, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, game, cam) {
  for (const particle of game.particles) {
    const px = WORLD_RECT.x + particle.x * CELL - cam.x;
    const py = WORLD_RECT.y + particle.y * CELL - cam.y;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(px, py, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLanternLight(ctx, game, cam) {
  const run = game.run;
  const px = WORLD_RECT.x + (run.player.px + 0.5) * CELL - cam.x;
  const py = WORLD_RECT.y + (run.player.py + 0.5) * CELL - cam.y;
  const oilFactor = 0.55 + (run.oil / 100) * 0.45;
  const radius = CELL * 6.4 * run.recipe.lantern * oilFactor;
  const darkness = ctx.createRadialGradient(px, py, radius * 0.32, px, py, radius);
  darkness.addColorStop(0, "rgba(4,12,20,0)");
  darkness.addColorStop(0.72, "rgba(4,12,20,0.18)");
  darkness.addColorStop(1, "rgba(3,10,18,0.62)");
  ctx.fillStyle = darkness;
  ctx.fillRect(WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h);
  const warmth = ctx.createRadialGradient(px, py, 4, px, py, radius * 0.62);
  warmth.addColorStop(0, "rgba(255,190,90,0.20)");
  warmth.addColorStop(1, "rgba(255,176,66,0)");
  ctx.fillStyle = warmth;
  ctx.fillRect(WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h);
  if (game.redPulse > 0) {
    const red = ctx.createRadialGradient(px, py, WORLD_RECT.h * 0.28, px, py, WORLD_RECT.h * 0.78);
    red.addColorStop(0, "rgba(228,87,46,0)");
    red.addColorStop(1, `rgba(228,87,46,${0.42 * game.redPulse})`);
    ctx.fillStyle = red;
    ctx.fillRect(WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h);
  }
  if (game.goldFlash > 0) {
    ctx.fillStyle = `rgba(255,209,102,${0.16 * game.goldFlash})`;
    ctx.fillRect(WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h);
  }
}

export function drawWorld(ctx, game, objective) {
  const cam = cameraFor(game);
  ctx.save();
  roundedRect(ctx, WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h, 16);
  ctx.clip();
  ctx.fillStyle = "#0a2233";
  ctx.fillRect(WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h);
  drawFloors(ctx, game, cam);
  ctx.strokeStyle = "rgba(121,181,173,0.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(
    WORLD_RECT.x - cam.x, WORLD_RECT.y - cam.y,
    game.run.maze.cols * CELL, game.run.maze.rows * CELL,
  );
  drawWalls(ctx, game, cam);
  drawGateAndExit(ctx, game, cam);
  drawPickups(ctx, game, cam);
  for (const warden of game.run.wardens) drawWarden(ctx, game, cam, warden);
  drawKeeper(ctx, game, cam);
  drawCompassArrow(ctx, game, cam, objective);
  drawParticles(ctx, game, cam);
  drawLanternLight(ctx, game, cam);
  // Hover target marker for click-to-walk.
  if (game.hoverCell && game.screen === "playing") {
    const hx = WORLD_RECT.x + game.hoverCell.x * CELL - cam.x;
    const hy = WORLD_RECT.y + game.hoverCell.y * CELL - cam.y;
    ctx.strokeStyle = "rgba(255,209,102,0.75)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    roundedRect(ctx, hx + 5, hy + 5, CELL - 10, CELL - 10, 9);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,205,130,0.4)";
  ctx.lineWidth = 2;
  roundedRect(ctx, WORLD_RECT.x, WORLD_RECT.y, WORLD_RECT.w, WORLD_RECT.h, 16);
  ctx.stroke();
  return cam;
}

export function cellFromWorldPoint(game, cam, point) {
  if (point.x < WORLD_RECT.x || point.y < WORLD_RECT.y
      || point.x > WORLD_RECT.x + WORLD_RECT.w || point.y > WORLD_RECT.y + WORLD_RECT.h) {
    return null;
  }
  const x = Math.floor((point.x - WORLD_RECT.x + cam.x) / CELL);
  const y = Math.floor((point.y - WORLD_RECT.y + cam.y) / CELL);
  return cellAt(game.run.maze, x, y) ? { x, y } : null;
}

export { roundedRect };
