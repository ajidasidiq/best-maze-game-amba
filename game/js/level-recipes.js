// How each maze grows: bigger, loopier, darker, wetter, better guarded.

const NAMED_LEVELS = [
  {
    name: "The Drowned Steps",
    cols: 15, rows: 11, braid: 0.06, oilSeconds: 150,
    wardens: 0, wardenSpeed: 0, floodRatio: 0, lantern: 1.0,
    lesson: "Find the bronze key, then unlock the golden sun-gate.",
  },
  {
    name: "Warden's Gallery",
    cols: 19, rows: 13, braid: 0.12, oilSeconds: 175,
    wardens: 1, wardenSpeed: 3.1, floodRatio: 0, lantern: 0.94,
    lesson: "A warden patrols. Caught means back to the dock, +8 seconds.",
  },
  {
    name: "The Flooded Choir",
    cols: 23, rows: 15, braid: 0.18, oilSeconds: 205,
    wardens: 1, wardenSpeed: 3.35, floodRatio: 0.16, lantern: 0.88,
    lesson: "Flooded corridors slow your wading. Loops offer dry detours.",
  },
  {
    name: "Thornlight Deep",
    cols: 27, rows: 17, braid: 0.24, oilSeconds: 235,
    wardens: 1, wardenSpeed: 3.6, floodRatio: 0.2, lantern: 0.8,
    lesson: "Dead ends bite: thorn snares cost oil and seconds.",
  },
  {
    name: "The Sunken Heart",
    cols: 31, rows: 19, braid: 0.3, oilSeconds: 270,
    wardens: 2, wardenSpeed: 3.7, floodRatio: 0.24, lantern: 0.74,
    lesson: "Two wardens, one lantern. Spend chalk, hammer and scrolls well.",
  },
];

export function recipeForLevel(level) {
  if (level <= NAMED_LEVELS.length) {
    return { level, ...NAMED_LEVELS[level - 1] };
  }
  const extra = level - NAMED_LEVELS.length;
  const last = NAMED_LEVELS[NAMED_LEVELS.length - 1];
  return {
    level,
    name: `Below the Heart ${extra}`,
    cols: Math.min(41, last.cols + extra * 2),
    rows: Math.min(25, last.rows + extra),
    braid: Math.min(0.42, last.braid + extra * 0.03),
    oilSeconds: last.oilSeconds + extra * 25,
    wardens: 2,
    wardenSpeed: Math.min(4.15, last.wardenSpeed + extra * 0.08),
    floodRatio: Math.min(0.32, last.floodRatio + extra * 0.02),
    lantern: Math.max(0.62, last.lantern - extra * 0.03),
    lesson: "Deeper still. The sun-gate is the only way up.",
  };
}

export function parSecondsFor(recipe, solutionSteps) {
  return Math.round(solutionSteps * 1.15 + recipe.cols * 0.7);
}
