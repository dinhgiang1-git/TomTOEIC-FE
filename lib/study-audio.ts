import { feedbackRate, triggerHaptic, type CelebrationTier } from './study-feedback';
// One shared bus: quick navigation never layers old SFX over a new answer.
let context: AudioContext | undefined;
let generation = 0;
const active = new Set<AudioScheduledSourceNode>();
const files = new Map<string, Promise<ArrayBuffer>>();
const buffers = new Map<string, AudioBuffer>();
export function preloadStudyAudio() {
  if (typeof fetch !== 'function') return;
  for (const kind of ['correct','incorrect']) if (!files.has(kind)) files.set(kind, fetch(`/sounds/answer-${kind}.wav`).then(r => { if (!r.ok) throw Error('SFX unavailable'); return r.arrayBuffer(); }));
  for (const pending of files.values()) void pending.catch(() => {});
}
export function stopStudyAudio() { generation++; for (const source of active) { try { source.stop(); } catch {} } active.clear(); }
function track(source: AudioScheduledSourceNode, tail:AudioNode) { active.add(source); source.onended = () => { active.delete(source); source.disconnect();tail.disconnect(); }; }
function tone(ctx: AudioContext, frequency: number, offset: number, gain: number, duration=.16, wave:OscillatorType='triangle') {
  const oscillator=ctx.createOscillator(), envelope=ctx.createGain(), start=ctx.currentTime+offset;
  oscillator.type=wave;oscillator.frequency.value=frequency;
  envelope.gain.setValueAtTime(0,start);envelope.gain.linearRampToValueAtTime(gain,start+.012);envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(envelope);envelope.connect(ctx.destination);track(oscillator,envelope);oscillator.start(start);oscillator.stop(start+duration+.015);
}
async function readyContext() {
  if (typeof window === 'undefined') return;
  const Constructor=window.AudioContext ?? (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Constructor) return;
  context ??= new Constructor();
  if (context.state === 'suspended') await context.resume();
  return context.state === 'running' ? context : undefined;
}
export async function playStudySound(kind: 'correct'|'incorrect'|'partial'|'redemption'|CelebrationTier, combo=1) {
  stopStudyAudio(); const operation=generation;
  const milestone=kind==='correct'&&[3,5,10].includes(combo);
  if(kind!=='partial')triggerHaptic(kind==='redemption'?'correct':kind==='correct' ? milestone?'comboMilestone':'correct' : kind==='incorrect'?'incorrect':'complete');
  try {
    const ctx=await readyContext();if (!ctx || operation!==generation || document.hidden) return;
    if(kind==='partial'){tone(ctx,587.33,0,.16,.12,'sine');tone(ctx,659.25,.06,.16,.12,'sine');return;}
    if (kind==='correct'||kind==='incorrect'||kind==='redemption') {
      const fileKind=kind==='redemption'?'correct':kind;
      preloadStudyAudio();let buffer=buffers.get(fileKind);
      if (!buffer) { const bytes=await files.get(fileKind); if (!bytes || operation!==generation) return;buffer=await ctx.decodeAudioData(bytes.slice(0));buffers.set(fileKind,buffer); }
      if (operation!==generation || document.hidden) return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.playbackRate.value=kind==='redemption'?1.14:kind==='correct'?feedbackRate(combo):.96;gain.gain.value=kind==='incorrect'?.28:.34;
      source.connect(gain);gain.connect(ctx.destination);track(source,gain);source.start();

      if(kind==='redemption')tone(ctx,1046.5,.11,.10,.12,'sine');
      if(milestone) {tone(ctx,783.99,.02,.07);tone(ctx,1174.66,.1,.07);}

    } else {
      const notes=kind==='perfect'?[523.25,659.25,783.99,1046.5]:kind==='great'?[523.25,659.25,783.99]:[440,523.25];
      const spacing=kind==='perfect'?.12:kind==='great'?.11:.08;
      notes.forEach((note,i)=>tone(ctx,note,i*spacing,.10,.16));
    }
  } catch { /* Autoplay, audio or vibration failure must never block study. */ }
}
