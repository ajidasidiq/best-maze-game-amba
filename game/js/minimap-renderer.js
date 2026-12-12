// The parchment map: blank where you have not been, inked where you have.
// It fills in as you explore, and the exit is always marked in gold.

import { exploredPercent } from "./game-state.js";
import { DIRS, cellKey } from "./maze-generator.js";
import { PALETTE, roundedRect } from "./world-renderer.js";

export const MAP_RECT = { x: 934, y: 146, w: 312, h: 226 };

export function drawMinimap(ctx, game) {
  const run = game.run;
  const maze = run.maze;
  ctx.save();
  ctx.fillStyle = PALETTE.parchment;
  roundedRect(ctx, MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h, 14);
  ctx.fill();
  ctx.strokeStyle = "#a67c3d";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#5b3a14";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP — fills as you explore", MAP_RECT.x + 14, MAP_RECT.y + 24);
  ctx.textAlign = "right";
  ctx.fillStyle = "#8a5a24";
  ctx.fillText(`${exploredPercent(game)}% inked`, MAP_RECT.x + MAP_RECT.w - 14, MAP_RECT.y + 24);

  const gridX = MAP_RECT.x + 14;
  const gridY = MAP_RECT.y + 36;
  const gridW = MAP_RECT.w - 28;
  const gridH = MAP_RECT.h - 52;
  const cell = Math.min(gridW / maze.cols, gridH / maze.rows);
  const originX = gridX + (gridW - cell * maze.cols) / 2;
  const originY = gridY + (gridH - cell * maze.rows) / 2;

  ctx.fillStyle = "#22384a";
  roundedRect(ctx, originX - 4, originY - 4, cell * maze.cols + 8, cell * maze.rows + 8, 8);
  ctx.fill();

  for (const mazeCell of maze.cells) {
    const key = cellKey(mazeCell.x, mazeCell.y);
    const explored = run.explored.has(key);
    const seen = run.seen.has(key);
    if (!explored && !seen) continue;
    const px = originX + mazeCell.x * cell;
    const py = originY + mazeCell.y * cell;
    ctx.fillStyle = explored ? "#f7e8c3" : "rgba(214,192,148,0.55)";
    ctx.fillRect(px, py, cell, cell);
    if (maze.flooded.has(key) && explored) {
      ctx.fillStyle = "rgba(46,143,184,0.55)";
      ctx.fillRect(px, py + cell * 0.45, cell, cell * 0.55);
    }
    ctx.strokeStyle = explored ? "#31485c" : "rgba(49,72,92,0.55)";
    ctx.lineWidth = Math.max(1.4, cell * 0.16);
    ctx.lineCap = "round";
    for (const name of Object.keys(DIRS)) {
      const dir = DIRS[name];
      if (!mazeCell.walls[dir.wall]) continue;
      ctx.beginPath();
      if (name === "north") { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (name === "south") { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (name === "west") { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (name === "east") { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
    if (run.chalkMarks.has(key)) {
      ctx.strokeStyle = "#b5442c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 2);
      ctx.lineTo(px + cell - 2, py + cell - 2);
      ctx.moveTo(px + cell - 2, py + 2);
      ctx.lineTo(px + 2, py + cell - 2);
      ctx.stroke();
    }
  }

  function centre(x, y) {
    return { x: originX + (x + 0.5) * cell, y: originY + (y + 0.5) * cell };
  }

  // Locked gate bar.
  const gate = maze.gate;
  const gateMid = centre((gate.ax + gate.bx) / 2, (gate.ay + gate.by) / 2);
  ctx.strokeStyle = run.gateOpen ? "rgba(120,160,120,0.9)" : PALETTE.bronze;
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (gate.ax === gate.bx) {
    ctx.moveTo(gateMid.x - cell * 0.5, gateMid.y);
    ctx.lineTo(gateMid.x + cell * 0.5, gateMid.y);
  } else {
    ctx.moveTo(gateMid.x, gateMid.y - cell * 0.5);
    ctx.lineTo(gateMid.x, gateMid.y + cell * 0.5);
  }
  ctx.stroke();

  // Key, once glimpsed.
  const keyItem = maze.items.get(cellKey(maze.keyCell.x, maze.keyCell.y));
  if (keyItem && !keyItem.taken && run.seen.has(cellKey(maze.keyCell.x, maze.keyCell.y))) {
    const p = centre(maze.keyCell.x, maze.keyCell.y);
    ctx.fillStyle = "#b97a1e";
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3.4, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.font = `bold ${Math.max(8, cell * 0.62)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("K", p.x, p.y + cell * 0.22);
  }

  // Exit: always marked, gold, labelled.
  const exitP = centre(maze.exit.x, maze.exit.y);
  const pulse = 1 + Math.sin(game.timeNow * 4) * 0.16;
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = "#8a5a24";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(exitP.x, exitP.y, Math.max(6, cell * 0.52) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5b3a14";
  ctx.font = `bold ${Math.max(9, cell * 0.72)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText("★", exitP.x, exitP.y + cell * 0.26);
  ctx.font = "bold 10px Georgia, serif";
  ctx.fillStyle = "#5b3a14";
  const exitLabelX = Math.max(MAP_RECT.x + 30, Math.min(MAP_RECT.x + MAP_RECT.w - 30, exitP.x));
  const exitLabelY = exitP.y - cell * 0.75 < MAP_RECT.y + 48
    ? exitP.y + cell * 1.05
    : exitP.y - cell * 0.75;
  ctx.fillText("EXIT", exitLabelX, exitLabelY);

  // Wardens, once seen.
  for (const warden of run.wardens) {
    if (!run.seen.has(cellKey(Math.round(warden.px), Math.round(warden.py)))) continue;
    const p = centre(warden.px, warden.py);
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3.6, cell * 0.32), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // You.
  const you = centre(run.player.px, run.player.py);
  ctx.fillStyle = "#b5442c";
  ctx.beginPath();
  ctx.arc(you.x, you.y, Math.max(4.4, cell * 0.38), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#5b3a14";
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center";
  const youLabelX = Math.max(MAP_RECT.x + 24, Math.min(MAP_RECT.x + MAP_RECT.w - 24, you.x));
  ctx.fillText("YOU", youLabelX, Math.max(MAP_RECT.y + 46, you.y - Math.max(8, cell * 0.62)));

  ctx.restore();
}
