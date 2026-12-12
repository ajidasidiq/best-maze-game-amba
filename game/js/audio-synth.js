// Tiny synthesized sound: footsteps, thuds, chimes, the gate, the win.
// No audio files; everything is oscillators and filtered noise.

let context = null;
let master = null;
let muted = false;

export function unlockAudio() {
  if (context) {
    if (context.state === "suspended") context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = 0.5;
  master.connect(context.destination);
}

export function toggleMuted() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type, volume, slideTo, delay) {
  if (!context || muted) return;
  const start = context.currentTime + (delay || 0);
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume || 0.16, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, volume, filterFreq, delay) {
  if (!context || muted) return;
  const start = context.currentTime + (delay || 0);
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq || 700;
  const gain = context.createGain();
  gain.gain.value = volume || 0.2;
  source.connect(filter).connect(gain).connect(master);
  source.start(start);
}

export const sounds = {
  step(wet) {
    if (wet) noiseBurst(0.09, 0.1, 900);
    else tone(150 + Math.random() * 40, 0.05, "triangle", 0.045, 90);
  },
  bump() {
    tone(82, 0.13, "sine", 0.24, 48);
    noiseBurst(0.06, 0.08, 420);
  },
  lockedGate() {
    tone(196, 0.1, "square", 0.07, 147);
    tone(147, 0.14, "square", 0.07, 110, 0.09);
  },
  pickup() {
    tone(740, 0.09, "sine", 0.14, 1180);
  },
  key() {
    tone(880, 0.12, "triangle", 0.16);
    tone(1318, 0.18, "triangle", 0.16, null, 0.1);
  },
  gateOpens() {
    noiseBurst(0.45, 0.16, 320);
    tone(262, 0.4, "triangle", 0.14, 392);
    tone(784, 0.3, "sine", 0.12, null, 0.22);
  },
  deadEnd() {
    tone(220, 0.22, "sawtooth", 0.07, 138);
    tone(110, 0.3, "triangle", 0.12, 82, 0.05);
  },
  chalk() {
    noiseBurst(0.12, 0.12, 2600);
  },
  hammer() {
    noiseBurst(0.22, 0.3, 500);
    tone(64, 0.28, "sine", 0.3, 38);
  },
  scroll() {
    tone(523, 0.14, "sine", 0.12, 784);
    tone(1046, 0.2, "sine", 0.1, null, 0.12);
  },
  caught() {
    tone(392, 0.16, "sawtooth", 0.1, 196);
    tone(196, 0.34, "sawtooth", 0.1, 98, 0.14);
  },
  splash() {
    noiseBurst(0.16, 0.14, 1100);
  },
  win() {
    [523, 659, 784, 1046, 1318].forEach((freq, i) => {
      tone(freq, 0.34, "triangle", 0.16, null, i * 0.11);
    });
  },
  lanternOut() {
    tone(330, 0.7, "sine", 0.14, 55);
  },
};
