#!/usr/bin/env python3
"""
TomTOEIC Studio Acoustic Asset Generator (v6)
Synthesizes matched 48 kHz, 16-bit stereo PCM WAV feedback assets using
physical-modeled rosewood marimba bars, felt mallet transients, intimate
wood-room early reflections, anti-harshness mastering EQ, and TPDF dithering.

Outputs:
  - public/sounds/answer-correct.wav
  - public/sounds/answer-incorrect.wav
"""

import math
import os
import struct
import wave
import numpy as np

SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "sounds")


def biquad_filter(x: np.ndarray, b0: float, b1: float, b2: float, a0: float, a1: float, a2: float) -> np.ndarray:
    """Direct Form II Transposed biquad filter (works on 1D or 2D [N, C] arrays)."""
    b0 /= a0
    b1 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0
    if x.ndim == 1:
        y = np.empty_like(x, dtype=np.float64)
        z1 = 0.0
        z2 = 0.0
        for i in range(len(x)):
            xi = float(x[i])
            yi = b0 * xi + z1
            z1 = b1 * xi - a1 * yi + z2
            z2 = b2 * xi - a2 * yi
            y[i] = yi
        return y
    out = np.empty_like(x, dtype=np.float64)
    for ch in range(x.shape[1]):
        out[:, ch] = biquad_filter(x[:, ch], b0, b1, b2, 1.0, a1, a2)
    return out


def lowpass(x: np.ndarray, fc: float, q: float = 0.70710678) -> np.ndarray:
    w0 = 2.0 * math.pi * fc / SR
    cw = math.cos(w0)
    alpha = math.sin(w0) / (2.0 * q)
    b0 = (1.0 - cw) / 2.0
    b1 = 1.0 - cw
    b2 = (1.0 - cw) / 2.0
    a0 = 1.0 + alpha
    a1 = -2.0 * cw
    a2 = 1.0 - alpha
    return biquad_filter(x, b0, b1, b2, a0, a1, a2)


def highpass(x: np.ndarray, fc: float, q: float = 0.70710678) -> np.ndarray:
    w0 = 2.0 * math.pi * fc / SR
    cw = math.cos(w0)
    alpha = math.sin(w0) / (2.0 * q)
    b0 = (1.0 + cw) / 2.0
    b1 = -(1.0 + cw)
    b2 = (1.0 + cw) / 2.0
    a0 = 1.0 + alpha
    a1 = -2.0 * cw
    a2 = 1.0 - alpha
    return biquad_filter(x, b0, b1, b2, a0, a1, a2)


def peaking_eq(x: np.ndarray, fc: float, gain_db: float, q: float = 1.0) -> np.ndarray:
    a = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * fc / SR
    cw = math.cos(w0)
    alpha = math.sin(w0) / (2.0 * q)
    b0 = 1.0 + alpha * a
    b1 = -2.0 * cw
    b2 = 1.0 - alpha * a
    a0 = 1.0 + alpha / a
    a1 = -2.0 * cw
    a2 = 1.0 - alpha / a
    return biquad_filter(x, b0, b1, b2, a0, a1, a2)


def bandpass(x: np.ndarray, fc: float, q: float = 1.2) -> np.ndarray:
    w0 = 2.0 * math.pi * fc / SR
    cw = math.cos(w0)
    alpha = math.sin(w0) / (2.0 * q)
    b0 = alpha
    b1 = 0.0
    b2 = -alpha
    a0 = 1.0 + alpha
    a1 = -2.0 * cw
    a2 = 1.0 - alpha
    return biquad_filter(x, b0, b1, b2, a0, a1, a2)


def stereo_pan(mono: np.ndarray, pan: float) -> np.ndarray:
    """Constant-power stereo panning (-1.0 left to +1.0 right)."""
    angle = (pan + 1.0) * math.pi / 4.0
    return np.column_stack((mono * math.cos(angle), mono * math.sin(angle)))


def rosewood_note(
    freq: float,
    duration_s: float,
    *,
    attack_ms: float = 5.5,
    decay_tau: float = 0.16,
    sub_gain: float = 0.14,
    h2_gain: float = 0.16,
    h2_tau: float = 0.072,
    h3_gain: float = 0.035,
    h3_tau: float = 0.030,
    bar_mode_gain: float = 0.045,
    mallet_gain: float = 0.11,
    mallet_fc: float = 680.0,
    seed: int = 42,
) -> np.ndarray:
    """Synthesize a warm felt-mallet rosewood marimba note."""
    n = int(SR * duration_s)
    t = np.arange(n, dtype=np.float64) / SR

    # Smooth cosine-squared attack eliminates harsh transient clicks.
    att_s = max(0.001, attack_ms / 1000.0)
    attack = np.where(t < att_s, 0.5 * (1.0 - np.cos(math.pi * t / att_s)), 1.0)

    # Subtle physical pitch settle (+0.32% falling exponentially in 11ms).
    pitch_mod = 1.0 + 0.0032 * np.exp(-t / 0.011)
    phase = 2.0 * math.pi * np.cumsum(freq * pitch_mod) / SR

    # Resonator fundamental + gentle sub-octave body warmth.
    fund = np.sin(phase) * np.exp(-t / decay_tau)
    sub = sub_gain * np.sin(0.5 * phase) * np.exp(-t / (decay_tau * 0.55))

    # Warm second & third partials (decay rapidly so tail stays velvet-smooth).
    h2 = h2_gain * np.sin(2.0 * phase + 0.15) * np.exp(-t / h2_tau)
    h3 = h3_gain * np.sin(3.0 * phase + 0.4) * np.exp(-t / h3_tau)

    # Marimba bar 4th overtone (~3.98x) heavily damped -> authentic rosewood knock.
    bar_freq = min(freq * 3.98, 2200.0)
    bar_mode = bar_mode_gain * np.sin(2.0 * math.pi * bar_freq * t) * np.exp(-t / 0.013)

    # Soft felt mallet strike transient (band-limited noise burst).
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(n)
    mallet_env = np.exp(-t / 0.009) * np.where(t < 0.002, t / 0.002, 1.0)
    mallet = bandpass(noise * mallet_env, mallet_fc, q=1.4) * mallet_gain

    sig = (fund + sub + h2 + h3 + bar_mode) * attack + mallet

    # Gentle tail fade-out over the last 35ms to guarantee zero end click.
    fade_n = min(int(0.035 * SR), n // 4)
    if fade_n > 0:
        sig[-fade_n:] *= 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, fade_n)))
    return sig


def velvet_bloom_note(freq: float, duration_s: float, attack_ms: float = 28.0, decay_tau: float = 0.20) -> np.ndarray:
    """Soft felt-piano / warm celesta shimmer harmonic bloom (zero piercing highs)."""
    n = int(SR * duration_s)
    t = np.arange(n, dtype=np.float64) / SR
    att_s = attack_ms / 1000.0
    attack = np.where(t < att_s, 0.5 * (1.0 - np.cos(math.pi * t / att_s)), 1.0)
    # Slight warm detuned pair (organic chorus)
    w = 0.55 * np.sin(2.0 * math.pi * freq * t) + 0.45 * np.sin(2.0 * math.pi * (freq * 1.0018) * t + 0.3)
    sig = w * attack * np.exp(-t / decay_tau)
    fade_n = min(int(0.045 * SR), n // 4)
    if fade_n > 0:
        sig[-fade_n:] *= 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, fade_n)))
    return sig


def wood_room_reverb(stereo: np.ndarray, wet_mix: float = 0.24, lpf_hz: float = 2000.0) -> np.ndarray:
    """Intimate stereo wood-room early reflections + smooth diffuse tail."""
    n = stereo.shape[0]
    wet = np.zeros_like(stereo)
    taps = [
        # (delay_ms, gain_L, gain_R, cross_feed)
        (8.8, 0.36, 0.28, 0.15),
        (14.3, 0.26, 0.34, 0.20),
        (21.7, 0.22, 0.18, 0.25),
        (29.4, 0.15, 0.20, 0.30),
        (41.2, 0.12, 0.10, 0.35),
        (56.8, 0.08, 0.09, 0.40),
        (74.5, 0.05, 0.06, 0.45),
        (96.0, 0.03, 0.035, 0.50),
    ]
    for delay_ms, gl, gr, cross in taps:
        d = int(round(delay_ms * SR / 1000.0))
        if d >= n:
            continue
        src = stereo[:-d]
        l_in = src[:, 0] * (1.0 - cross) + src[:, 1] * cross
        r_in = src[:, 1] * (1.0 - cross) + src[:, 0] * cross
        wet[d:, 0] += l_in * gl
        wet[d:, 1] += r_in * gr

    wet = lowpass(wet, lpf_hz, q=0.68)
    wet = highpass(wet, 130.0, q=0.7)
    return stereo + wet * wet_mix


def soft_limit(stereo: np.ndarray, drive: float = 1.0, ceiling: float = 0.72) -> np.ndarray:
    """Transparent analog-style tanh soft limiter + ceiling scaling."""
    x = stereo * drive
    peak = float(np.max(np.abs(x))) + 1e-12
    if peak > 0.85:
        x = np.tanh(x * 0.95) / math.tanh(0.95)
    peak = float(np.max(np.abs(x))) + 1e-12
    return x * (ceiling / peak)


def mix_at(canvas: np.ndarray, clip: np.ndarray, offset_ms: float, gain: float = 1.0) -> None:
    start = int(round(offset_ms * SR / 1000.0))
    end = min(canvas.shape[0], start + clip.shape[0])
    if start < end:
        canvas[start:end] += clip[: end - start] * gain


def write_wav_16bit_tpdf(path: str, stereo: np.ndarray, seed: int = 1234) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # Subtle 1-LSB TPDF dither before 16-bit quantization.
    rng = np.random.default_rng(seed)
    dither = (rng.uniform(-0.5, 0.5, stereo.shape) + rng.uniform(-0.5, 0.5, stereo.shape)) / 32768.0
    quantized = np.clip(np.round((stereo + dither) * 32767.0), -32768, 32767).astype("<i2")
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(quantized.tobytes())


def build_correct_wav() -> np.ndarray:
    """
    Warm Rosewood Marimba + Soft Felt Bloom: D5 (587.33 Hz) -> A5 (880.00 Hz)
    - Harmonic mirror of answer-incorrect.wav (D4 -> A3): one unified D-A acoustic identity.
    - Perfect 5th upward motion: instant warm affirmation with clear mobile-speaker presence.
    - Fundamental sweet spot (587-880 Hz): still ~1 octave below harsh Material chime (D6/D7).
    - Controlled 2-5 kHz (<1% energy): zero ear fatigue even at high combo playback rates.
    """
    total_s = 0.56
    canvas = np.zeros((int(SR * total_s), 2), dtype=np.float64)

    # Note 1: D5 (587.33 Hz), warm woody base, slightly left
    n1 = rosewood_note(
        587.33,
        0.34,
        attack_ms=5.2,
        decay_tau=0.145,
        sub_gain=0.22,      # D4 (293.7 Hz) warm rosewood body links directly to incorrect.wav
        h2_gain=0.18,       # D6 (1175 Hz) gentle clarity, rapid decay
        h2_tau=0.064,
        h3_gain=0.024,      # A6 (1760 Hz) subtle wooden sparkle
        h3_tau=0.024,
        bar_mode_gain=0.028,
        mallet_gain=0.10,
        mallet_fc=700.0,
        seed=101,
    )
    mix_at(canvas, stereo_pan(n1, -0.09), 2.0, gain=0.84)

    # Note 2: A5 (880.00 Hz), radiant warm affirmation, slightly right
    n2 = rosewood_note(
        880.00,
        0.44,
        attack_ms=5.8,
        decay_tau=0.180,
        sub_gain=0.26,      # A4 (440 Hz) lush warm undertone — zero thinness
        h2_gain=0.13,       # A6 (1760 Hz) brief clean chime below 2 kHz harsh band
        h2_tau=0.052,
        h3_gain=0.012,
        h3_tau=0.018,
        bar_mode_gain=0.018,
        mallet_gain=0.085,
        mallet_fc=780.0,
        seed=202,
    )
    mix_at(canvas, stereo_pan(n2, +0.11), 74.0, gain=0.98)

    # Warm felt-piano major-3rd cushion (F#5 = 739.99 Hz, very soft) gives subtle D-major glow
    cushion = velvet_bloom_note(739.99, 0.34, attack_ms=26.0, decay_tau=0.145)
    mix_at(canvas, stereo_pan(cushion, 0.0), 70.0, gain=0.15)

    # Gentle velvet halo at D6 (1174.66 Hz) — soft bloom, never piercing
    halo_d6 = velvet_bloom_note(1174.66, 0.32, attack_ms=28.0, decay_tau=0.14)
    mix_at(canvas, stereo_pan(halo_d6, +0.05), 84.0, gain=0.13)

    # Shared intimate wood-room stereo ambience
    stereo = wood_room_reverb(canvas, wet_mix=0.25, lpf_hz=2000.0)

    # Studio Mastering EQ: clean low end, carve 3 kHz ear-fatigue zone, velvet roll-off
    stereo = highpass(stereo, 85.0, q=0.707)
    stereo = peaking_eq(stereo, 460.0, +2.0, q=0.85)    # lush rosewood warmth
    stereo = peaking_eq(stereo, 2900.0, -6.0, q=1.0)    # carve ear-canal harshness
    stereo = lowpass(stereo, 2350.0, q=0.707)           # velvet top-end ceiling

    # Fade end cleanly
    tail = int(0.030 * SR)
    stereo[-tail:] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, tail))))[:, None]

    # Balanced ceiling (-4.1 dBFS) so A-weighted perceived loudness matches answer-incorrect.wav
    return soft_limit(stereo, drive=1.0, ceiling=0.62)


def build_incorrect_wav() -> np.ndarray:
    """
    Warm Rosewood Marimba Gentle Double-Tap: D4 (293.66 Hz) -> A3 (220.00 Hz)
    - Preserves non-punitive warm wooden identity.
    - Adds controlled 2nd harmonic warmth (440-587 Hz) so phone & laptop speakers
      reproduce it clearly without losing softness (0% energy > 2 kHz).
    """
    total_s = 0.39
    canvas = np.zeros((int(SR * total_s), 2), dtype=np.float64)

    # Tap 1: D4 (293.66 Hz)
    t1 = rosewood_note(
        293.66,
        0.24,
        attack_ms=4.8,
        decay_tau=0.115,
        sub_gain=0.06,
        h2_gain=0.44,      # D5 (587 Hz) warmth for phone/laptop clarity
        h2_tau=0.075,
        h3_gain=0.10,      # A5 (881 Hz) brief woody body
        h3_tau=0.032,
        bar_mode_gain=0.048,
        mallet_gain=0.14,
        mallet_fc=580.0,
        seed=303,
    )
    mix_at(canvas, stereo_pan(t1, +0.06), 2.0, gain=0.92)

    # Tap 2: A3 (220.00 Hz) — gentle downward settle (Perfect 4th down)
    t2 = rosewood_note(
        220.00,
        0.28,
        attack_ms=5.2,
        decay_tau=0.135,
        sub_gain=0.05,
        h2_gain=0.52,      # A4 (440 Hz) ensures clear warm body on small speakers
        h2_tau=0.088,
        h3_gain=0.11,      # E5 (660 Hz) brief woody articulation
        h3_tau=0.036,
        bar_mode_gain=0.042,
        mallet_gain=0.13,
        mallet_fc=500.0,
        seed=404,
    )
    mix_at(canvas, stereo_pan(t2, -0.07), 90.0, gain=0.98)

    # Same intimate wood room as correct.wav for unified sonic identity
    stereo = wood_room_reverb(canvas, wet_mix=0.23, lpf_hz=1500.0)

    # Mastering EQ: keep warm body clear, strictly zero harshness
    stereo = highpass(stereo, 95.0, q=0.707)
    stereo = peaking_eq(stereo, 480.0, +3.2, q=0.9)     # boost mobile-speaker warmth band
    stereo = lowpass(stereo, 1550.0, q=0.707)           # silky smooth upper limit

    tail = int(0.028 * SR)
    stereo[-tail:] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, tail))))[:, None]

    # Slightly higher ceiling (-2.4 dBFS) to match A-weighted loudness with higher-pitched correct.wav
    return soft_limit(stereo, drive=1.0, ceiling=0.76)


def report_metrics(name: str, stereo: np.ndarray) -> None:
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1])
    peak = float(np.max(np.abs(mono)))
    rms = float(np.sqrt(np.mean(mono ** 2)))
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono))))
    freqs = np.fft.rfftfreq(len(mono), 1.0 / SR)
    power = spec ** 2
    total = float(np.sum(power)) + 1e-12
    centroid = float(np.sum(freqs * spec) / (np.sum(spec) + 1e-12))

    # Approximate A-weighted perceived RMS for loudness matching check
    f2 = freqs ** 2
    ra = (12194.0 ** 2 * f2 ** 2) / (
        (f2 + 20.6 ** 2)
        * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2))
        * (f2 + 12194.0 ** 2)
        + 1e-18
    )
    a_weight = ra / (np.max(ra) + 1e-18)
    a_rms = math.sqrt(float(np.sum(power * (a_weight ** 2)) / (len(mono) ** 2)) * 2.0)

    print(f"=== {name} ===")
    print(
        f"Duration: {len(mono)/SR*1000:.1f} ms | Peak: {20*math.log10(peak+1e-9):.2f} dBFS | "
        f"RMS: {20*math.log10(rms+1e-9):.2f} dBFS | A-Weighted RMS: {20*math.log10(a_rms+1e-9):.2f} dB"
    )
    print(f"Spectral Centroid: {centroid:.1f} Hz")
    for label, lo, hi in [
        ("Sub/Bass <250Hz", 0, 250),
        ("Warmth 250-800Hz", 250, 800),
        ("Mid 800-2kHz", 800, 2000),
        ("Presence/Harsh 2-5kHz", 2000, 5000),
        ("Brilliance/Piercing >5kHz", 5000, SR / 2),
    ]:
        pct = 100.0 * float(np.sum(power[(freqs >= lo) & (freqs < hi)])) / total
        print(f"  {label:28s}: {pct:5.2f}%")


def main() -> None:
    correct = build_correct_wav()
    incorrect = build_incorrect_wav()
    write_wav_16bit_tpdf(os.path.join(OUT_DIR, "answer-correct.wav"), correct, seed=11)
    write_wav_16bit_tpdf(os.path.join(OUT_DIR, "answer-incorrect.wav"), incorrect, seed=22)
    report_metrics("answer-correct.wav (v6)", correct)
    report_metrics("answer-incorrect.wav (v6)", incorrect)


if __name__ == "__main__":
    main()
