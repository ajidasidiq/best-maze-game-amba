// Everything around the maze: the timed, counted run across the top,
// objective and tools at the side, toasts, and the title / escape panels.

import { PANEL_RECT, VIEW, exploredPercent, formatTime } from "./game-state.js";
import { isMuted } from "./audio-synth.js";
import { drawMinimap } from "./minimap-renderer.js";
import { PALETTE, drawItemIcon, roundedRect } from "./world-renderer.js";

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || "rgba(13,34,48,0.92)";
  roundedRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,205,130,0.35)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function statBlock(ctx, x, y, label, value, colour) {
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(240,220,178,0.72)";
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour || "#fff3cf";
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillText(value, x, y + 27);
}

export function drawTopBar(ctx, game) {
  const run = game.run;
  panel(ctx, 16, 12, VIEW.width - 32, 56);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText("EMBERWICK", 32, 48);
  ctx.fillStyle = "rgba(240,220,178,0.85)";
  ctx.font = "italic 14px Georgia, serif";
  ctx.fillText(`Level ${game.level} · ${run.recipe.name}`, 196, 48);

  statBlock(ctx, 520, 30, "TIME", formatTime(run.timer), run.timer > run.parSeconds ? "#ffb59d" : "#fff3cf");
  ctx.fillStyle = "rgba(240,220,178,0.6)";
  ctx.font = "12px Georgia, serif";
  ctx.fillText(`par ${formatTime(run.parSeconds)}`, 592, 57);
  statBlock(ctx, 660, 30, "STEPS", String(run.steps));
  ctx.fillStyle = "rgba(240,220,178,0.6)";
  ctx.font = "12px Georgia, serif";
  ctx.fillText(`par ${run.maze.parSteps}`, 742, 57);
  statBlock(ctx, 800, 30, "SCORE", String(game.totalScore + (game.screen === "finished" ? 0 : run.score)));
  statBlock(ctx, 940, 30, "MAP", `${exploredPercent(game)}%`);

  // Lantern oil gauge.
  const oilX = 1046;
  ctx.fillStyle = "rgba(240,220,178,0.72)";
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText("LANTERN OIL", oilX, 30);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  roundedRect(ctx, oilX, 38, 150, 14, 7);
  ctx.fill();
  const oilColour = run.oil > 45 ? PALETTE.amber : run.oil > 20 ? "#ff8a3d" : PALETTE.danger;
  ctx.fillStyle = oilColour;
  if (run.oil > 0) {
    roundedRect(ctx, oilX, 38, Math.max(14, 150 * (run.oil / 100)), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillText(`${Math.ceil(run.oil)}%`, oilX + 62, 49);
  ctx.fillStyle = "rgba(240,220,178,0.72)";
  ctx.font = "12px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(isMuted() ? "M: sound off" : "M: sound on", VIEW.width - 30, 30);
}

function toolButton(ctx, game, id, x, y, w, icon, label, count, hint, enabled) {
  ctx.fillStyle = enabled ? "rgba(255,209,102,0.16)" : "rgba(255,255,255,0.05)";
  roundedRect(ctx, x, y, w, 52, 12);
  ctx.fill();
  ctx.strokeStyle = enabled ? "rgba(255,209,102,0.65)" : "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawItemIcon(ctx, icon, x + 28, y + 26, 30, 0);
  ctx.textAlign = "left";
  ctx.fillStyle = enabled ? "#fff3cf" : "rgba(240,220,178,0.45)";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(`${label} ×${count}`, x + 52, y + 24);
  ctx.fillStyle = "rgba(240,220,178,0.66)";
  ctx.font = "12px Georgia, serif";
  ctx.fillText(hint, x + 52, y + 42);
  game.buttons.push({ id, x, y, w, h: 52 });
}

export function drawSidePanel(ctx, game, objective) {
  const run = game.run;
  panel(ctx, PANEL_RECT.x, PANEL_RECT.y, PANEL_RECT.w, PANEL_RECT.h);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText("OBJECTIVE", PANEL_RECT.x + 18, PANEL_RECT.y + 28);
  ctx.fillStyle = "#fff3cf";
  ctx.font = "bold 19px Georgia, serif";
  const stepsText = objective.steps === null ? "" : ` · ${objective.steps} steps`;
  ctx.fillText(`${objective.label}${stepsText}`, PANEL_RECT.x + 18, PANEL_RECT.y + 54);
  drawMinimap(ctx, game);

  const toolsY = 386;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("TOOLS — they change your route", PANEL_RECT.x + 18, toolsY);
  const bx = PANEL_RECT.x + 18;
  const bw = PANEL_RECT.w - 36;
  toolButton(ctx, game, "chalk", bx, toolsY + 12, bw, "chalk", "Chalk X", run.chalk,
    "C — mark a dead end so you never re-enter it", run.chalk > 0);
  toolButton(ctx, game, "hammer", bx, toolsY + 72, bw, "hammer", "Hammer", run.hammers,
    "H — break the wall you face, open a shortcut", run.hammers > 0);
  toolButton(ctx, game, "scroll", bx, toolsY + 132, bw, "scroll", "Map scroll", run.scrolls,
    "R — ink the map in a wide ring around you", run.scrolls > 0);

  const invY = toolsY + 204;
  ctx.fillStyle = "#fff3cf";
  ctx.font = "bold 15px Georgia, serif";
  drawItemIcon(ctx, "key", bx + 14, invY, 24, 0);
  ctx.fillText(run.gateOpen ? "Gate open" : run.keys > 0 ? "Bronze key in hand" : "No key yet", bx + 34, invY + 5);
  drawItemIcon(ctx, "gem", bx + 196, invY, 24, 0);
  ctx.fillText(`Gems ×${run.gems}`, bx + 216, invY + 5);
  ctx.fillStyle = "rgba(240,220,178,0.78)";
  ctx.font = "13px Georgia, serif";
  ctx.fillText(`Dead ends hit: ${run.deadEndsHit.size}  ·  Wrong turns cost +3s and oil`, bx, invY + 30);
  ctx.fillText("Move: WASD / arrows / click a corridor · Shift: sprint", bx, invY + 52);
}

export function drawToasts(ctx, game) {
  let y = 668;
  for (let i = game.toasts.length - 1; i >= 0; i -= 1) {
    const toast = game.toasts[i];
    ctx.font = "bold 16px Georgia, serif";
    const w = Math.min(820, ctx.measureText(toast.text).width + 44);
    const x = 16 + (884 - w) / 2;
    ctx.fillStyle = "rgba(8,24,34,0.9)";
    roundedRect(ctx, x, y - 24, w, 36, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,0.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fff3cf";
    ctx.textAlign = "center";
    ctx.fillText(toast.text, x + w / 2, y);
    y -= 44;
  }
}

function centrePanel(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = "rgba(4,13,20,0.58)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, x, y, w, h, "rgba(13,34,48,0.97)");
  return { x, y, w, h };
}

function bigButton(ctx, game, id, cx, y, label) {
  const w = 300;
  const h = 56;
  const x = cx - w / 2;
  ctx.fillStyle = PALETTE.gold;
  roundedRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "bold 21px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, y + 36);
  game.buttons.push({ id, x, y, w, h });
}

export function drawTitle(ctx, game) {
  const box = centrePanel(ctx, 700, 470);
  const cx = VIEW.width / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 58px Georgia, serif";
  ctx.fillText("EMBERWICK", cx, box.y + 84);
  ctx.fillStyle = "#f0dcb2";
  ctx.font = "italic 21px Georgia, serif";
  ctx.fillText("Lantern of the Sunken Maze", cx, box.y + 118);
  ctx.fillStyle = "#fff3cf";
  ctx.font = "17px Georgia, serif";
  const lines = [
    "The tide took the old maze. You keep its lantern.",
    "Find the bronze key, unlock the golden sun-gate,",
    "and escape before your oil runs dry.",
    "",
    "Your map fills in as you explore. Chalk marks dead ends,",
    "a hammer breaks one wall, a scroll inks the map —",
    "and every wrong turn costs oil and seconds.",
    "",
    "WASD / arrows / click to walk · Shift sprint · C chalk · H hammer · R scroll",
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, box.y + 162 + i * 25));
  bigButton(ctx, game, "start", cx, box.y + 392, "▶  Light the lantern");
}

export function drawFinished(ctx, game) {
  const run = game.run;
  const done = run.finished;
  const box = centrePanel(ctx, 620, 470);
  const cx = VIEW.width / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.gold;
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("YOU ESCAPED!", cx, box.y + 72);
  ctx.font = "40px Georgia, serif";
  ctx.fillText("★★★".slice(0, done.stars) + "☆☆☆".slice(0, 3 - done.stars), cx, box.y + 122);
  ctx.fillStyle = "#fff3cf";
  ctx.font = "19px Georgia, serif";
  const rows = [
    `Time ${formatTime(done.time)}  (par ${formatTime(done.parSeconds)})`,
    `Steps ${done.steps}  (par ${done.parSteps})  ·  Dead ends ${done.deadEnds}  ·  Gems ${done.gems}`,
    `Escape +${done.escapeBonus}   Time bonus +${done.timeBonus}   Route bonus +${done.stepBonus}`,
    `Level score ${done.levelScore}   ·   Total ${game.totalScore}`,
  ];
  rows.forEach((line, i) => ctx.fillText(line, cx, box.y + 172 + i * 34));
  ctx.fillStyle = "rgba(240,220,178,0.85)";
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillText("The next maze is bigger, darker and better guarded.", cx, box.y + 330);
  bigButton(ctx, game, "next", cx, box.y + 362, `▶  Level ${game.level + 1} — deeper`);
}

export function drawLanternOut(ctx, game) {
  const box = centrePanel(ctx, 600, 380);
  const cx = VIEW.width / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb59d";
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillText("THE LANTERN DIED", cx, box.y + 84);
  ctx.fillStyle = "#fff3cf";
  ctx.font = "18px Georgia, serif";
  const lines = [
    "Darkness, dripping water, and a long walk home.",
    `You inked ${exploredPercent(game)}% of the map in ${formatTime(game.run.timer)}.`,
    "Grab oil flasks, chalk your dead ends,",
    "and do not let the warden spill your oil.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, box.y + 140 + i * 30));
  bigButton(ctx, game, "retry", cx, box.y + 286, "↻  Relight and retry");
}
