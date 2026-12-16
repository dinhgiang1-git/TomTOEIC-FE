# Answer feedback sounds (v6 — TomAcoustic Studio Pair)

Both feedback assets are synthesized as a unified **D–A rosewood marimba & soft felt bloom** acoustic pair (48 kHz, 16-bit stereo PCM WAV with TPDF dithering) via `webapp/scripts/generate-study-sounds.py`:

- `answer-correct.wav`: Warm rosewood marimba ascending Perfect 5th (`D5 587.33 Hz -> A5 880.00 Hz`) with subtle `F#5`/`D6` velvet bloom, felt mallet transient, intimate wood-room stereo early reflections, `-6 dB` de-harshing dip at `2.9 kHz`, and `2.35 kHz` velvet low-pass (`<0.1%` energy in the `2-5 kHz` ear-fatigue band).
- `answer-incorrect.wav`: Matching warm rosewood marimba gentle double-tap (`D4 293.66 Hz -> A3 220.00 Hz`) with controlled 2nd-harmonic warmth (`440-587 Hz`) for clarity on mobile and laptop speakers, shared intimate wood-room reverb, and `1.55 kHz` low-pass (`0.0%` energy above `2 kHz`).

Files are bundled locally and routed through the Web Audio mastering & musical engine (`lib/study-audio.ts`) with anti-harshness EQ, soft-knee dynamics limiting, adaptive fatigue guard, and user-selectable sound profiles (`warm`, `crisp`, `soft`). Playback never delays grading or navigation.
