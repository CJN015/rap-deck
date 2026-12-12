// Bruitages synthétisés (Web Audio) – aucun fichier son, aucun extrait de musique.
let ctx = null, master = null;
let muted = false;
try { muted = localStorage.getItem('rapdeck-mute') === '1'; } catch (e) {}

function ac() {
  if (muted) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain(); master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; try { localStorage.setItem('rapdeck-mute', m ? '1' : '0'); } catch (e) {} if (m && ctx) ctx.suspend(); }
// iPhone : sans ça, le son est coupé quand le téléphone est en mode silencieux,
// et l'audio ne démarre qu'après un vrai geste de l'utilisateur.
let unlocked = false;
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
export function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  const c = ac(); if (!c) return;
  if (!unlocked) {
    unlocked = true;
    try { const a = new Audio(SILENT); a.setAttribute('playsinline', ''); a.play().catch(() => {}); } catch (e) {}
    try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
  }
  if (c.state !== 'running') c.resume();
}
['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { capture: true, passive: true }));

function tone(f, dur, { type = 'sine', vol = 0.3, at = 0, attack = 0.005, glide = null, filter = null } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filter; o.connect(fl); node = fl; }
  node.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(dur, { vol = 0.3, at = 0, type = 'bandpass', f = 2000, f2 = null, q = 1, attack = 0.005 } = {}) {
  const c = ac(); if (!c) return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = c.currentTime + at;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const buzz = (ms) => { try { if (!muted && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // note MIDI -> Hz

const rawSfx = {
  tap() { tone(1400, 0.05, { type: 'triangle', vol: 0.12 }); },
  select() { tone(880, 0.07, { type: 'triangle', vol: 0.18 }); tone(1320, 0.06, { type: 'sine', vol: 0.08, at: 0.03 }); },
  deselect() { tone(600, 0.07, { type: 'triangle', vol: 0.14 }); },
  cutGrain(p) { noise(0.06, { vol: 0.12, f: 2500 + p * 3000, q: 4 }); },
  tear() { noise(0.35, { vol: 0.5, f: 6000, f2: 900, q: 0.8 }); noise(0.15, { vol: 0.3, at: 0.05, type: 'highpass', f: 3000 }); tone(140, 0.3, { type: 'sine', vol: 0.3, at: 0.25, glide: 60 }); buzz(30); },
  flip() { noise(0.18, { vol: 0.18, f: 1500, f2: 4000, q: 1.5 }); },
  rumble(rare) {
    tone(rare === 'S' ? 45 : 55, 1.6, { type: 'sawtooth', vol: 0.12, attack: 0.4, filter: 180 });
    for (let i = 0; i < 6; i++) tone(N(72 + i * 2), 0.12, { type: 'sine', vol: 0.05, at: 0.2 + i * 0.18 });
    buzz([40, 60, 40]);
  },
  reveal(r) {
    if (r === 'C') { tone(N(72), 0.18, { type: 'triangle', vol: 0.2 }); return; }
    if (r === 'R') { [76, 83].forEach((n, i) => tone(N(n), 0.35, { type: 'triangle', vol: 0.2, at: i * 0.07 })); return; }
    if (r === 'E') {
      [72, 76, 79, 84].forEach((n, i) => tone(N(n), 0.4, { type: 'triangle', vol: 0.2, at: i * 0.07 }));
      noise(0.5, { vol: 0.08, type: 'highpass', f: 6000, at: 0.2 }); buzz(40); return;
    }
    // Légendaire / Secrète : impact + accord qui s'ouvre + scintillements
    tone(70, 0.8, { type: 'sine', vol: 0.55, glide: 35 });
    noise(0.6, { vol: 0.35, type: 'lowpass', f: 800, f2: 120 });
    const chord = r === 'S' ? [60, 67, 71, 74, 79, 83] : [60, 64, 67, 72, 76];
    chord.forEach((n, i) => { tone(N(n), 1.8, { type: 'sawtooth', vol: 0.06, at: 0.12 + i * 0.03, attack: 0.25, filter: 2400 }); tone(N(n + 12), 1.4, { type: 'sine', vol: 0.06, at: 0.15 + i * 0.03, attack: 0.2 }); });
    for (let i = 0; i < (r === 'S' ? 14 : 9); i++) tone(N(84 + ((i * 5) % 14)), 0.25, { type: 'sine', vol: 0.06, at: 0.35 + i * 0.09 });
    buzz(r === 'S' ? [80, 50, 120] : [60, 40, 90]);
  },
  summary() { [67, 72, 76].forEach((n, i) => tone(N(n), 0.3, { type: 'triangle', vol: 0.15, at: i * 0.08 })); },
  boss() { [0, 0.32, 0.64].forEach((t, i) => { tone(70 - i * 6, 0.5, { type: 'sine', vol: 0.5, at: t, glide: 38 }); noise(0.18, { vol: 0.22, at: t, type: 'lowpass', f: 900 }); }); [N(50), N(53), N(57)].forEach(f => tone(f, 0.9, { type: 'sawtooth', vol: 0.06, at: 1.0, filter: 1200 })); },
  stamp() { noise(0.12, { vol: 0.35, type: 'lowpass', f: 1200 }); tone(110, 0.25, { type: 'sine', vol: 0.4, glide: 55 }); },
  whoosh() { noise(0.35, { vol: 0.25, f: 600, f2: 3500, q: 1.2 }); },
  land(i) { tone(180 - i * 10, 0.12, { type: 'sine', vol: 0.3, glide: 70 }); noise(0.06, { vol: 0.12, type: 'lowpass', f: 1500 }); },
  combo(i) { tone(N(67 + i * 5), 0.22, { type: 'square', vol: 0.1, filter: 3000 }); tone(N(79 + i * 5), 0.25, { type: 'triangle', vol: 0.12, at: 0.04 }); },
  tick(k) { tone(1200 + k * 900, 0.03, { type: 'square', vol: 0.04, filter: 4000 }); },
  win(big) {
    [60, 64, 67, 72].forEach((n, i) => tone(N(n + (big ? 2 : 0)), 0.5, { type: 'triangle', vol: 0.18, at: i * 0.08 }));
    if (big) { tone(55, 0.5, { type: 'sine', vol: 0.4, glide: 40 }); for (let i = 0; i < 6; i++) tone(N(88 + (i % 3) * 3), 0.2, { type: 'sine', vol: 0.05, at: 0.3 + i * 0.07 }); }
    buzz(big ? [50, 40, 80] : 40);
  },
  lose() { [64, 60, 55].forEach((n, i) => tone(N(n), 0.35, { type: 'sawtooth', vol: 0.09, at: i * 0.16, filter: 1400 })); tone(80, 0.6, { type: 'sine', vol: 0.3, at: 0.3, glide: 40 }); buzz(120); },
  bonus() { [72, 79, 84].forEach((n, i) => tone(N(n), 0.25, { type: 'triangle', vol: 0.16, at: i * 0.06 })); },
  coins() { for (let i = 0; i < 5; i++) { tone(N(88), 0.08, { type: 'square', vol: 0.05, at: i * 0.07, filter: 5000 }); tone(N(95), 0.12, { type: 'triangle', vol: 0.08, at: i * 0.07 + 0.03 }); } },
  error() { tone(220, 0.15, { type: 'square', vol: 0.08, filter: 1200 }); tone(165, 0.2, { type: 'square', vol: 0.08, at: 0.12, filter: 1200 }); },
};

// Un son qui plante ne doit jamais bloquer le jeu.
export const sfx = Object.fromEntries(Object.entries(rawSfx).map(([k, f]) => [k, (...a) => { try { f(...a); } catch (e) {} }]));
