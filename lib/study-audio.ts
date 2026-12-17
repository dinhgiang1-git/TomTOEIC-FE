import { triggerHaptic, type CelebrationTier } from './study-feedback';

export type SoundProfile = 'warm' | 'crisp' | 'soft';
export type SoundVolume = 'low' | 'medium' | 'high';
export type StudySoundKind = 'correct' | 'incorrect' | 'partial' | 'redemption' | CelebrationTier;
export type StudySoundOptions = { profile?: SoundProfile; volume?: SoundVolume };

type ProfileSpec = {
  deHarshDb: number;
  lowpassHz: number;
  warmthShelfDb: number;
  profileGain: number;
  overtoneScale: number;
};

export const SOUND_PROFILES: Record<SoundProfile, ProfileSpec> = {
  warm: {
    deHarshDb: -4.5,
    lowpassHz: 3400,
    warmthShelfDb: 1.8,
    profileGain: 1.0,
    overtoneScale: 1.0,
  },
  crisp: {
    deHarshDb: -2.2,
    lowpassHz: 5200,
    warmthShelfDb: 0.5,
    profileGain: 0.96,
    overtoneScale: 1.22,
  },
  soft: {
    deHarshDb: -6.0,
    lowpassHz: 2200,
    warmthShelfDb: 1.2,
    profileGain: 0.72,
    overtoneScale: 0.65,
  },
};

export const SOUND_VOLUME_GAIN: Record<SoundVolume, number> = {
  low: 0.62,
  medium: 1.0,
  high: 1.28,
};

// Musical pitch curve (semitone steps up to +3 semitones = 1.189x) so high combos
// feel celebratory without pushing rosewood formants into the harsh 2.5-4 kHz band.
const COMBO_SEMITONES = [0, 0, 0, 0.75, 1.5, 2.0, 2.5, 3.0];

export function musicalComboRate(combo: number): number {
  const index = Math.max(0, Math.min(COMBO_SEMITONES.length - 1, Math.floor(combo)));
  return Math.pow(2, COMBO_SEMITONES[index] / 12);
}

// One shared bus: quick navigation fades out old SFX cleanly without clicks or overlap.
type ActiveVoice = { source: AudioScheduledSourceNode; envelope: GainNode; tail: AudioNode };
type MasterBus = {
  input: AudioNode;
  deHarsh?: BiquadFilterNode;
  ceiling?: BiquadFilterNode;
  warmth?: BiquadFilterNode;
  masterGain: GainNode;
};

let context: AudioContext | undefined;
let masterBus: MasterBus | undefined;
let generation = 0;
let hitCounter = 0;
let recentAnswerTimestamps: number[] = [];

const active = new Set<ActiveVoice>();
const files = new Map<string, Promise<ArrayBuffer>>();
const buffers = new Map<string, AudioBuffer>();

const ASSET_VERSION = 'v6';

export function preloadStudyAudio() {
  if (typeof fetch !== 'function') return;
  for (const kind of ['correct', 'incorrect']) {
    if (!files.has(kind)) {
      files.set(
        kind,
        fetch(`/sounds/answer-${kind}.wav?v=${ASSET_VERSION}`).then(r => {
          if (!r.ok) throw Error('SFX unavailable');
          return r.arrayBuffer();
        })
      );
    }
  }
  for (const pending of files.values()) void pending.catch(() => {});
}

export function stopStudyAudio() {
  generation++;
  const now = context?.currentTime;
  for (const voice of active) {
    try {
      const gainParam = voice.envelope?.gain;
      if (now !== undefined && gainParam && typeof gainParam.cancelScheduledValues === 'function') {
        // 12ms micro fade-out eliminates audible DC clicks during rapid question switching.
        gainParam.cancelScheduledValues(now);
        gainParam.setValueAtTime(Math.max(0.0001, gainParam.value || 0.2), now);
        gainParam.linearRampToValueAtTime(0.0001, now + 0.012);
        voice.source.stop(now + 0.014);
      } else {
        voice.source.stop();
      }
    } catch {
      try {
        voice.source.stop();
      } catch {
        // Source already stopped.
      }
    }
  }
  active.clear();
}

export function computeFatigueScale(nowMs = Date.now(), record = true): number {
  const windowMs = 8000;
  recentAnswerTimestamps = recentAnswerTimestamps.filter(ts => nowMs - ts <= windowMs);
  if (record) recentAnswerTimestamps.push(nowMs);
  const density = recentAnswerTimestamps.length;
  // Gently ease loudness up to -18% during rapid speed-drills to prevent headphone fatigue.
  if (density <= 3) return 1;
  return Math.max(0.82, 1 - (density - 3) * 0.036);
}

function microHumanizeRatio(enabled: boolean): number {
  if (!enabled) return 1;
  hitCounter = (hitCounter + 1) % 7;
  // Deterministic subtle +-3.5 cent variation keeps repeated answers organic without sounding out of tune.
  const offsets = [0, 0.0018, -0.0016, 0.0022, -0.002, 0.0012, -0.0012];
  return 1 + offsets[hitCounter];
}

function track(source: AudioScheduledSourceNode, envelope: GainNode, tail: AudioNode) {
  const voice: ActiveVoice = { source, envelope, tail };
  active.add(voice);
  source.onended = () => {
    active.delete(voice);
    try {
      source.disconnect();
      if (envelope !== tail) envelope.disconnect();
      tail.disconnect();
    } catch {
      // Ignore disconnect errors on mock/closed contexts.
    }
  };
}

function ensureMasterBus(ctx: AudioContext, profile: SoundProfile, volume: SoundVolume): AudioNode {
  const spec = SOUND_PROFILES[profile] ?? SOUND_PROFILES.warm;
  const vol = SOUND_VOLUME_GAIN[volume] ?? SOUND_VOLUME_GAIN.medium;
  const targetGain = spec.profileGain * vol;

  if (!masterBus) {
    const masterGain = ctx.createGain();
    let head: AudioNode = masterGain;
    let deHarsh: BiquadFilterNode | undefined;
    let ceiling: BiquadFilterNode | undefined;
    let warmth: BiquadFilterNode | undefined;

    if (typeof ctx.createBiquadFilter === 'function') {
      warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 420;

      deHarsh = ctx.createBiquadFilter();
      deHarsh.type = 'peaking';
      deHarsh.frequency.value = 3000;
      deHarsh.Q.value = 1.1;

      ceiling = ctx.createBiquadFilter();
      ceiling.type = 'lowpass';
      ceiling.Q.value = 0.707;

      warmth.connect(deHarsh);
      deHarsh.connect(ceiling);
      ceiling.connect(masterGain);
      head = warmth;
    }

    if (typeof ctx.createDynamicsCompressor === 'function') {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 16;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.14;
      masterGain.connect(limiter);
      limiter.connect(ctx.destination);
    } else {
      masterGain.connect(ctx.destination);
    }

    masterBus = { input: head, deHarsh, ceiling, warmth, masterGain };
  }

  if (masterBus.warmth) masterBus.warmth.gain.value = spec.warmthShelfDb;
  if (masterBus.deHarsh) masterBus.deHarsh.gain.value = spec.deHarshDb;
  if (masterBus.ceiling) masterBus.ceiling.frequency.value = spec.lowpassHz;
  masterBus.masterGain.gain.value = targetGain;

  return masterBus.input;
}

function connectWithPan(
  ctx: AudioContext,
  node: AudioNode,
  destination: AudioNode,
  pan: number
): AudioNode {
  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.5, Math.min(0.5, pan));
    node.connect(panner);
    panner.connect(destination);
    return panner;
  }
  node.connect(destination);
  return node;
}

/**
 * Warm acoustic mallet voice: smooth felt attack (12ms), natural exponential decay,
 * optional stereo placement, and subtle low-passed woody overtone for low/mid notes.
 */
function warmNote(
  ctx: AudioContext,
  destination: AudioNode,
  frequency: number,
  offset: number,
  gain: number,
  duration = 0.28,
  options: { pan?: number; wave?: OscillatorType; attack?: number; overtone?: number } = {}
) {
  const { pan = 0, wave = 'sine', attack = 0.014, overtone = 0 } = options;
  const start = ctx.currentTime + offset;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = wave;
  osc.frequency.value = frequency;

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(env);
  const tail = connectWithPan(ctx, env, destination, pan);
  track(osc, env, tail);
  osc.start(start);
  osc.stop(start + duration + 0.025);

  // Subtle acoustic 2nd-harmonic wood body — only when 2*f stays safely below 2 kHz harsh band.
  if (overtone > 0 && frequency * 2 <= 1950) {
    const overOsc = ctx.createOscillator();
    const overEnv = ctx.createGain();
    overOsc.type = 'sine';
    overOsc.frequency.value = frequency * 2;
    const overDur = Math.max(0.08, duration * 0.44);
    overEnv.gain.setValueAtTime(0.0001, start);
    overEnv.gain.linearRampToValueAtTime(gain * overtone, start + attack * 0.8);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, start + overDur);

    overOsc.connect(overEnv);
    const overTail = connectWithPan(ctx, overEnv, destination, pan * 0.7);
    track(overOsc, overEnv, overTail);
    overOsc.start(start);
    overOsc.stop(start + overDur + 0.02);
  }
}

async function readyContext() {
  if (typeof window === 'undefined') return;
  const Constructor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) return;
  context ??= new Constructor();
  if (context.state === 'suspended') await context.resume();
  return context.state === 'running' ? context : undefined;
}

export async function playStudySound(
  kind: StudySoundKind,
  combo = 1,
  options: StudySoundOptions = {}
) {
  stopStudyAudio();
  const operation = generation;
  const profile: SoundProfile = options.profile ?? 'warm';
  const volume: SoundVolume = options.volume ?? 'medium';
  const spec = SOUND_PROFILES[profile] ?? SOUND_PROFILES.warm;

  const isBigMilestone =
    kind === 'correct' &&
    (combo === 3 || combo === 5 || combo === 10 || (combo > 10 && combo % 5 === 0));
  if (kind !== 'partial') {
    triggerHaptic(
      kind === 'redemption'
        ? 'correct'
        : kind === 'correct'
          ? isBigMilestone
            ? 'comboMilestone'
            : 'correct'
          : kind === 'incorrect'
            ? 'incorrect'
            : 'complete'
    );
  }

  try {
    const ctx = await readyContext();
    if (!ctx || operation !== generation || document.hidden) return;
    const bus = ensureMasterBus(ctx, profile, volume);

    // Partial: gentle warm D5 -> E5 (sus2) acoustic chime — encouraging, never punitive.
    if (kind === 'partial') {
      warmNote(ctx, bus, 587.33, 0, 0.11, 0.22, { pan: -0.1, overtone: 0.12 * spec.overtoneScale });
      warmNote(ctx, bus, 659.25, 0.075, 0.115, 0.28, {
        pan: 0.1,
        overtone: 0.12 * spec.overtoneScale,
      });
      return;
    }

    if (kind === 'correct' || kind === 'incorrect' || kind === 'redemption') {
      const fileKind = kind === 'redemption' ? 'correct' : kind;
      preloadStudyAudio();
      let buffer = buffers.get(fileKind);
      if (!buffer) {
        const bytes = await files.get(fileKind);
        if (!bytes || operation !== generation) return;
        buffer = await ctx.decodeAudioData(bytes.slice(0));
        buffers.set(fileKind, buffer);
      }
      if (operation !== generation || document.hidden) return;

      const fatigue = computeFatigueScale(Date.now(), true);
      const baseRate =
        kind === 'redemption'
          ? 1.0595 // +1 warm semitone lift (never shrill 1.14x)
          : kind === 'correct'
            ? musicalComboRate(combo)
            : 1.0; // answer-incorrect.wav v6 is natively tuned at D4 -> A3
      const rate = kind === 'correct' && combo > 1 ? baseRate * microHumanizeRatio(true) : baseRate;

      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;

      // Balanced perceived loudness between warm correct (0.31) and woody incorrect (0.34).
      const baseGain = kind === 'incorrect' ? 0.34 : 0.31;
      gain.gain.value = baseGain * fatigue;

      // Dynamic Combo Brightness Compensation: as playbackRate climbs, trim high-end proportionally
      // so high combos feel musically uplifted without ever getting sharp or bright.
      const tail: AudioNode = gain;
      if (kind !== 'incorrect' && rate > 1.03 && typeof ctx.createBiquadFilter === 'function') {
        const comp = ctx.createBiquadFilter();
        comp.type = 'lowpass';
        comp.Q.value = 0.707;
        comp.frequency.value = Math.max(2100, spec.lowpassHz / Math.pow(rate, 1.35));
        source.connect(comp);
        comp.connect(gain);
        gain.connect(bus);
      } else {
        source.connect(gain);
        gain.connect(bus);
      }
      track(source, gain, tail);
      source.start();

      // Redemption: warm rising D-major resolution (F#5 -> A5 -> D6 soft halo).
      if (kind === 'redemption') {
        warmNote(ctx, bus, 739.99, 0.11, 0.068 * fatigue, 0.26, {
          pan: -0.14,
          overtone: 0.1 * spec.overtoneScale,
        });
        warmNote(ctx, bus, 1174.66, 0.18, 0.052 * fatigue, 0.34, { pan: 0.16, attack: 0.022 });
      }

      // Musical D-major combo milestones — rich acoustic bloom, zero piercing highs (>1.3 kHz).
      if (isBigMilestone) {
        if (combo >= 10) {
          // 10+ streak: lush D-major harp cascade (F#5 -> A5 -> B5 -> D6) spreading wide in stereo
          warmNote(ctx, bus, 739.99, 0.09, 0.055 * fatigue, 0.28, {
            pan: -0.22,
            overtone: 0.1 * spec.overtoneScale,
          });
          warmNote(ctx, bus, 880.0, 0.145, 0.058 * fatigue, 0.32, {
            pan: -0.06,
            overtone: 0.08 * spec.overtoneScale,
          });
          warmNote(ctx, bus, 987.77, 0.2, 0.05 * fatigue, 0.34, { pan: 0.1 });
          warmNote(ctx, bus, 1174.66, 0.255, 0.058 * fatigue, 0.42, { pan: 0.24, attack: 0.02 });
        } else if (combo >= 5) {
          // 5 streak: radiant D-major triad glow (F#5 -> A5 -> D6)
          warmNote(ctx, bus, 739.99, 0.1, 0.056 * fatigue, 0.26, {
            pan: -0.18,
            overtone: 0.1 * spec.overtoneScale,
          });
          warmNote(ctx, bus, 880.0, 0.165, 0.06 * fatigue, 0.3, {
            pan: 0.04,
            overtone: 0.08 * spec.overtoneScale,
          });
          warmNote(ctx, bus, 1174.66, 0.23, 0.052 * fatigue, 0.36, { pan: 0.2, attack: 0.02 });
        } else {
          // 3 streak: warm affirming major 3rd + 5th bloom (F#5 -> A5)
          warmNote(ctx, bus, 739.99, 0.105, 0.056 * fatigue, 0.25, {
            pan: -0.15,
            overtone: 0.1 * spec.overtoneScale,
          });
          warmNote(ctx, bus, 880.0, 0.18, 0.06 * fatigue, 0.31, {
            pan: 0.15,
            overtone: 0.08 * spec.overtoneScale,
          });
        }
      }
      return;
    }

    // Completion fanfares harmonized in D-Major with warm bass cushion and stereo bloom.
    if (kind === 'encourage') {
      warmNote(ctx, bus, 293.66, 0, 0.055, 0.42, { pan: 0, attack: 0.024 }); // Warm D4 bed
      warmNote(ctx, bus, 440.0, 0, 0.095, 0.28, {
        pan: -0.12,
        overtone: 0.14 * spec.overtoneScale,
      });
      warmNote(ctx, bus, 587.33, 0.105, 0.105, 0.44, {
        pan: 0.12,
        overtone: 0.12 * spec.overtoneScale,
      });
    } else if (kind === 'great') {
      warmNote(ctx, bus, 293.66, 0, 0.06, 0.56, { pan: -0.06, attack: 0.026 }); // Warm D4 bed
      const notes = [587.33, 739.99, 880.0]; // D5 -> F#5 -> A5
      const pans = [-0.18, 0, 0.18];
      notes.forEach((note, i) => {
        warmNote(ctx, bus, note, i * 0.105, 0.098, i === notes.length - 1 ? 0.48 : 0.3, {
          pan: pans[i],
          overtone: 0.12 * spec.overtoneScale,
        });
      });
    } else {
      // 'perfect': lush 4-step D-major 9th celebration with warm harmonic foundation
      warmNote(ctx, bus, 293.66, 0, 0.062, 0.72, { pan: -0.08, attack: 0.028 }); // D4 foundation
      warmNote(ctx, bus, 440.0, 0.11, 0.048, 0.62, { pan: 0.08, attack: 0.028 }); // A4 warmth pad
      const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 -> F#5 -> A5 -> D6
      const pans = [-0.24, -0.08, 0.1, 0.24];
      notes.forEach((note, i) => {
        warmNote(
          ctx,
          bus,
          note,
          i * 0.108,
          i === notes.length - 1 ? 0.092 : 0.098,
          i === notes.length - 1 ? 0.56 : 0.32,
          {
            pan: pans[i],
            attack: i === notes.length - 1 ? 0.02 : 0.014,
            overtone: i < 3 ? 0.12 * spec.overtoneScale : 0,
          }
        );
      });
    }
  } catch {
    /* Autoplay, audio or vibration failure must never block study. */
  }
}
