// Suno-generated music and effects, played through Web Audio for tight timing.
const V = "20261222a";
const VOLUME = { flip: 0.7, match: 0.8, mismatch: 0.7, start: 0.7, win: 1, timeup: 0.8, tick: 0.75 };
const MUSIC_VOLUME = 0.45;
const MUSIC_LOOP_START = 4.03; // bar lines at 120 BPM
const MUSIC_LOOP_END = 44.03;

let context;
let master;
let music = null;
const encoded = {};
const buffers = {};

// Fetch up front; decoding has to wait for the first tap that unlocks audio.
for (const name of ["music", ...Object.keys(VOLUME)]) {
  encoded[name] = fetch(`./assets/audio/${name}.mp3?v=${V}`)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(response.status)))
    .catch((error) => {
      console.warn(`Audio "${name}" unavailable`, error);
      return null;
    });
}

export function unlockAudio() {
  if (!context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    context = new AudioContextClass();
    master = context.createDynamicsCompressor();
    master.connect(context.destination);
    for (const [name, data] of Object.entries(encoded)) {
      buffers[name] = data.then((bytes) => bytes && context.decodeAudioData(bytes)).catch(() => null);
    }
  }
  if (context.state === "suspended") context.resume().catch(() => {});
}

export async function playSound(name, { rate = 1, volume = 1 } = {}) {
  if (!context) return;
  const requestedAt = performance.now();
  const buffer = await buffers[name];
  if (!buffer || performance.now() - requestedAt > 600) return;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.value = VOLUME[name] * volume;
  source.connect(gain).connect(master);
  source.start();
}

export async function startMusic() {
  if (!context) return;
  stopMusic(0.05);
  const track = { stopped: false, rate: 1 };
  music = track;
  const buffer = await buffers.music;
  if (!buffer || track.stopped) return;
  track.source = context.createBufferSource();
  track.gain = context.createGain();
  track.source.buffer = buffer;
  track.source.loop = true;
  track.source.loopStart = MUSIC_LOOP_START;
  track.source.loopEnd = MUSIC_LOOP_END;
  track.source.playbackRate.value = track.rate;
  track.gain.gain.value = MUSIC_VOLUME;
  track.source.connect(track.gain).connect(master);
  track.source.start();
}

// Final seconds: nudge tempo and pitch up for urgency.
export function setMusicUrgent() {
  if (!music) return;
  music.rate = 1.12;
  music.source?.playbackRate.linearRampToValueAtTime(music.rate, context.currentTime + 0.4);
}

export function stopMusic(fade = 0.5) {
  if (!music) return;
  music.stopped = true;
  if (music.source) {
    const now = context.currentTime;
    music.gain.gain.setValueAtTime(music.gain.gain.value, now);
    music.gain.gain.linearRampToValueAtTime(0, now + fade);
    music.source.stop(now + fade + 0.05);
  }
  music = null;
}
