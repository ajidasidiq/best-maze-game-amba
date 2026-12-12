// Keyboard and mouse: held directions with buffering for instant cornering,
// click-to-walk, tool keys, and clickable buttons drawn by the HUD.

import { planClickPath, useChalk, useHammer, useScroll } from "./game-state.js";
import { toggleMuted, unlockAudio } from "./audio-synth.js";
import { cellFromWorldPoint } from "./world-renderer.js";

const KEY_DIRS = {
  ArrowUp: "north", KeyW: "north",
  ArrowRight: "east", KeyD: "east",
  ArrowDown: "south", KeyS: "south",
  ArrowLeft: "west", KeyA: "west",
};

export function createInput() {
  return { sprinting: false };
}

export function attachInput(canvas, game, input, actions) {
  function pressDirection(name) {
    const run = game.run;
    if (!run) return;
    if (!run.heldDirs.includes(name)) run.heldDirs.push(name);
    run.bufferedDir = name;
    run.clickPath = [];
    run.player.facing = name;
  }
  function releaseDirection(name) {
    const run = game.run;
    if (!run) return;
    run.heldDirs = run.heldDirs.filter((d) => d !== name);
  }

  window.addEventListener("keydown", (event) => {
    unlockAudio();
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!event.repeat) pressDirection(KEY_DIRS[event.code]);
      return;
    }
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") input.sprinting = true;
    if (event.repeat) return;
    if (event.code === "KeyC") useChalk(game);
    if (event.code === "KeyH") useHammer(game);
    if (event.code === "KeyR") {
      if (game.screen === "lantern-out") actions.retry();
      else useScroll(game);
    }
    if (event.code === "KeyM") toggleMuted();
    if (event.code === "Enter" || event.code === "Space") {
      event.preventDefault();
      actions.confirm();
    }
  });
  window.addEventListener("keyup", (event) => {
    if (KEY_DIRS[event.code]) releaseDirection(KEY_DIRS[event.code]);
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") input.sprinting = false;
  });
  window.addEventListener("blur", () => {
    if (game.run) game.run.heldDirs = [];
    input.sprinting = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener("pointermove", (event) => {
    if (!game.run || !actions.camera()) return;
    game.hoverCell = cellFromWorldPoint(game, actions.camera(), canvasPoint(event));
  });
  canvas.addEventListener("pointerdown", (event) => {
    unlockAudio();
    const point = canvasPoint(event);
    for (const button of game.buttons) {
      if (point.x >= button.x && point.x <= button.x + button.w
          && point.y >= button.y && point.y <= button.y + button.h) {
        actions.button(button.id);
        return;
      }
    }
    if (game.screen !== "playing" || !actions.camera()) return;
    const cell = cellFromWorldPoint(game, actions.camera(), point);
    if (cell) planClickPath(game, cell);
  });
}
