#!/usr/bin/env python3
"""
Generates an original, 100% royalty-free 26.0-second stereo 48kHz 16-bit PCM
cinematic orchestral-synth soundtrack tailored to PRATIBHA's 3D Earth intro.

Timeline cues (seconds) synced directly to scripts/render-intro-video/scene.html:
- 0.00 - 4.50s: Deep space awakening (warm E-minor cosmic pad & sub drone)
- 4.50 - 10.50s: Earth reveal swell + steady 96 BPM cinematic pulse
- 10.60 - 18.74s: P -> R -> A -> T -> I -> B -> H -> A crystalline rising chimes
- 18.75 - 20.45s: Wordmark assembly tension riser
- 20.45s: Full PRATIBHA wordmark lock (sub boom + E-major-9th triumphant chord)
- 21.35 - 24.50s: Final brand reveal + delicate sparkling harmonic motif
- 24.50 - 26.00s: Smooth studio fade-out

No copyrighted samples or external audio are used.
"""

import math
import os
import random
import struct
import wave

SAMPLE_RATE = 48000
DURATION_SEC = 26.0
NUM_SAMPLES = int(SAMPLE_RATE * DURATION_SEC)
TWO_PI = 2.0 * math.pi

OUT_WAV = "/tmp/pratibha-intro-music-raw.wav"

# Exact cue sheet synced to scene.html
EARTH_REVEAL_SEC = 4.50
PULSE_START_SEC = 5.00
PULSE_BPM = 96.0
BEAT_SEC = 60.0 / PULSE_BPM  # 0.625s per beat
LETTER_TIMES = [10.60 + i * 1.02 for i in range(8)]  # P, R, A, T, I, B, H, A
ASSEMBLY_START_SEC = 18.75
ASSEMBLY_LOCK_SEC = 20.45
TAGLINE_SEC = 21.35
FADE_OUT_START = 24.40

# Rising E-minor -> Lydian -> E-major crystalline pitches for P R A T I B H A
LETTER_FREQS = [
    329.63,  # P -> E4
    392.00,  # R -> G4
    440.00,  # A -> A4
    493.88,  # T -> B4
    587.33,  # I -> D5
    659.25,  # B -> E5
    739.99,  # H -> F#5
    987.77,  # A -> B5
]
LETTER_PANS = [-0.66, -0.47, -0.28, -0.09, 0.09, 0.28, 0.47, 0.66]


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def soft_limit(x: float) -> float:
    return math.tanh(x * 0.90) / 0.90


def rich_saw(phase: float, harmonics: int = 5) -> float:
    """Band-limited warm analog sawtooth approximation for brass/string swells."""
    acc = 0.0
    for k in range(1, harmonics + 1):
        acc += (math.sin(phase * k) / k) * (0.85 ** (k - 1))
    return acc * 0.56


def add_stereo_note(left, right, t0, dur, freq, amp, pan=0.0, attack=0.02, decay=2.2, bright=0.35):
    g_l = math.cos((pan + 1.0) * math.pi * 0.25)
    g_r = math.sin((pan + 1.0) * math.pi * 0.25)
    start = max(0, int(t0 * SAMPLE_RATE))
    end = min(NUM_SAMPLES, int((t0 + dur) * SAMPLE_RATE))
    dt = 1.0 / SAMPLE_RATE
    p1 = p2 = p3 = 0.0
    for i in range(start, end):
        rel = i * dt - t0
        env = smoothstep(0.0, attack, rel) * math.exp(-rel * decay)
        p1 += TWO_PI * freq * dt
        p2 += TWO_PI * (freq * 2.002) * dt
        p3 += TWO_PI * (freq * 3.0) * dt
        mod = bright * math.exp(-rel * 5.2) * math.sin(p2)
        tone = (
            0.72 * math.sin(p1 + mod)
            + 0.22 * math.sin(p2) * math.exp(-rel * 1.1)
            + 0.08 * math.sin(p3) * math.exp(-rel * 2.4)
        ) * env * amp
        left[i] += tone * g_l
        right[i] += tone * g_r


def main():
    rng = random.Random(2026)
    left = [0.0] * NUM_SAMPLES
    right = [0.0] * NUM_SAMPLES
    dt = 1.0 / SAMPLE_RATE

    # Cosmic pad filter state
    lp_l = lp_r = lp2_l = lp2_r = 0.0

    # Oscillator phase accumulators
    p_e1 = p_b1 = p_e2 = p_e2b = p_g2 = p_b2 = p_d3 = p_fs3 = 0.0
    p_b3 = p_e4 = p_fs4 = p_gs4 = p_b4 = 0.0

    for i in range(NUM_SAMPLES):
        t = i * dt
        master_env = smoothstep(0.0, 1.4, t) * (1.0 - smoothstep(FADE_OUT_START, DURATION_SEC - 0.08, t))

        space_env = smoothstep(0.0, 2.8, t) * (1.0 - 0.22 * smoothstep(23.5, 25.9, t))
        earth_env = smoothstep(3.6, 6.0, t) * (1.0 - 0.30 * smoothstep(19.6, 24.0, t))
        letter_build = smoothstep(9.8, 18.8, t) * (1.0 - smoothstep(20.1, 20.5, t))
        resolve_env = smoothstep(ASSEMBLY_LOCK_SEC - 0.08, ASSEMBLY_LOCK_SEC + 1.0, t) * (
            1.0 - smoothstep(23.8, 25.9, t)
        )

        # Warm breathing modulation
        lfo = 0.5 + 0.5 * math.sin(TWO_PI * 0.12 * t)
        pan_lfo = 0.16 * math.sin(TWO_PI * 0.085 * t)

        p_e1 += TWO_PI * 41.20 * dt
        p_b1 += TWO_PI * 61.74 * dt
        p_e2 += TWO_PI * 82.41 * dt
        p_e2b += TWO_PI * 82.72 * dt
        p_g2 += TWO_PI * 98.00 * dt
        p_b2 += TWO_PI * 123.47 * dt
        p_d3 += TWO_PI * 146.83 * dt
        p_fs3 += TWO_PI * 185.00 * dt
        p_b3 += TWO_PI * 246.94 * dt
        p_e4 += TWO_PI * 329.63 * dt
        p_fs4 += TWO_PI * 369.99 * dt
        p_gs4 += TWO_PI * 415.30 * dt
        p_b4 += TWO_PI * 493.88 * dt

        # Deep warm bass foundation
        sub = (
            0.22 * math.sin(p_e1)
            + 0.10 * math.sin(p_b1)
            + 0.065 * math.sin(p_e2)
        ) * (0.75 * space_env + 0.35 * letter_build)

        # Lush minor-9th string/brass swell during Space -> Earth -> Letters
        minor_mix = (0.36 + 0.64 * earth_env + 0.25 * letter_build) * (1.0 - 0.88 * resolve_env)
        brass_harmonics = 2 + int(2.5 * (earth_env + 0.5 * letter_build))
        pad_minor_l = (
            0.085 * rich_saw(p_e2, brass_harmonics)
            + 0.068 * math.sin(p_g2)
            + 0.062 * math.sin(p_b2)
            + 0.048 * math.sin(p_d3 + 0.12)
            + 0.036 * math.sin(p_fs3)
            + 0.028 * math.sin(p_b3)
        ) * minor_mix
        pad_minor_r = (
            0.085 * rich_saw(p_e2b + 0.32, brass_harmonics)
            + 0.068 * math.sin(p_g2 * 1.002 + 0.45)
            + 0.062 * math.sin(p_b2 * 0.998 + 0.20)
            + 0.048 * math.sin(p_d3 * 1.001)
            + 0.036 * math.sin(p_fs3 * 0.999 + 0.30)
            + 0.028 * math.sin(p_b3 * 1.002 + 0.15)
        ) * minor_mix

        # Soaring E-major-9th finale chord when PRATIBHA locks together
        res_l = (
            0.125 * rich_saw(p_e2, 4)
            + 0.095 * math.sin(p_b2)
            + 0.085 * rich_saw(p_b3, 3)
            + 0.068 * math.sin(p_e4)
            + 0.060 * math.sin(p_fs4)
            + 0.056 * math.sin(p_gs4 + 0.22)
            + 0.038 * math.sin(p_b4)
        ) * resolve_env
        res_r = (
            0.125 * rich_saw(p_e2b + 0.18, 4)
            + 0.095 * math.sin(p_b2 * 1.002 + 0.25)
            + 0.085 * rich_saw(p_b3 * 1.002 + 0.25, 3)
            + 0.068 * math.sin(p_e4 * 0.999 + 0.1)
            + 0.060 * math.sin(p_fs4 * 1.001)
            + 0.056 * math.sin(p_gs4 * 0.998 + 0.1)
            + 0.038 * math.sin(p_b4 * 1.002 + 0.35)
        ) * resolve_env

        # Filtered atmospheric cosmic air + Earth reveal whoosh
        wn_l = rng.uniform(-1.0, 1.0)
        wn_r = rng.uniform(-1.0, 1.0)
        alpha = 0.016 + 0.055 * (earth_env * 0.7 + letter_build * 0.5) * (0.65 + 0.35 * lfo)
        lp_l += alpha * (wn_l - lp_l)
        lp_r += alpha * (wn_r - lp_r)
        lp2_l += alpha * (lp_l - lp2_l)
        lp2_r += alpha * (lp_r - lp2_r)

        air_gain = 0.15 * (0.28 + 0.72 * earth_env)
        if 2.8 <= t <= 5.9:
            wt = (t - 2.8) / 3.1
            air_gain += 0.28 * (math.sin(math.pi * wt) ** 2)

        l_mix = (sub + pad_minor_l + res_l + lp2_l * air_gain) * (1.0 - pan_lfo * 0.25)
        r_mix = (sub + pad_minor_r + res_r + lp2_r * air_gain) * (1.0 + pan_lfo * 0.25)

        left[i] = l_mix * master_env
        right[i] = r_mix * master_env

    # Cinematic 96 BPM heartbeat sub-pulse & soft shimmer ticks (Earth -> Assembly Build)
    beat_idx = 0
    while True:
        tb = PULSE_START_SEC + beat_idx * BEAT_SEC
        if tb >= ASSEMBLY_LOCK_SEC - 0.15:
            break
        intensity = smoothstep(PULSE_START_SEC, 13.5, tb)
        # Soft deep tom/kick every beat; slightly stronger on downbeats (1, 3)
        downbeat = 1.18 if (beat_idx % 4 == 0) else (0.95 if beat_idx % 2 == 0 else 0.72)
        kick_amp = (0.095 + 0.125 * intensity) * downbeat
        k_start = int(tb * SAMPLE_RATE)
        k_end = min(NUM_SAMPLES, int((tb + 0.34) * SAMPLE_RATE))
        kp = 0.0
        for i in range(k_start, k_end):
            rel = i * dt - tb
            freq = 44.0 + 78.0 * math.exp(-rel * 19.0)
            kp += TWO_PI * freq * dt
            k = math.sin(kp) * smoothstep(0.0, 0.006, rel) * math.exp(-rel * 8.5) * kick_amp
            left[i] += k
            right[i] += k

        # Subtle rhythmic eighth-note harmonic arpeggio pulse during letter section
        if tb >= 9.35 and tb < ASSEMBLY_LOCK_SEC - 0.4:
            arp_notes = [164.81, 246.94, 329.63, 293.66, 369.99, 246.94]  # E3, B3, E4, D4, F#4, B3
            f_arp = arp_notes[beat_idx % len(arp_notes)]
            add_stereo_note(
                left,
                right,
                tb + BEAT_SEC * 0.5,
                0.55,
                f_arp,
                0.042 * (0.4 + 0.6 * intensity),
                pan=0.35 if (beat_idx % 2 == 0) else -0.35,
                attack=0.012,
                decay=4.2,
                bright=0.22,
            )
        beat_idx += 1

    # Synced crystalline-metallic chimes + subtle pre-whoosh for each PRATIBHA letter
    for idx, t0 in enumerate(LETTER_TIMES):
        freq = LETTER_FREQS[idx]
        pan = LETTER_PANS[idx]
        g_l = math.cos((pan + 1.0) * math.pi * 0.25)
        g_r = math.sin((pan + 1.0) * math.pi * 0.25)

        w_start = max(0, int((t0 - 0.22) * SAMPLE_RATE))
        w_end = min(NUM_SAMPLES, int(t0 * SAMPLE_RATE))
        wlp = 0.0
        for i in range(w_start, w_end):
            u = (i * dt - (t0 - 0.22)) / 0.22
            w = (u * u) * 0.09
            wlp += 0.16 * (rng.uniform(-1.0, 1.0) - wlp)
            left[i] += wlp * w * g_l
            right[i] += wlp * w * g_r

        # Hero bell hit + subtle octave sparkle
        add_stereo_note(left, right, t0, 2.35, freq, 0.135, pan=pan, attack=0.018, decay=1.85, bright=0.45)
        add_stereo_note(left, right, t0 + 0.03, 1.65, freq * 2.0, 0.036, pan=-pan * 0.4, attack=0.025, decay=2.8, bright=0.15)

    # Assembly tension riser (18.75s -> 20.45s)
    r_start = int(ASSEMBLY_START_SEC * SAMPLE_RATE)
    r_end = int(ASSEMBLY_LOCK_SEC * SAMPLE_RATE)
    r_lp = 0.0
    r_ph = 0.0
    for i in range(max(0, r_start), min(NUM_SAMPLES, r_end)):
        u = (i * dt - ASSEMBLY_START_SEC) / (ASSEMBLY_LOCK_SEC - ASSEMBLY_START_SEC)
        wn = rng.uniform(-1.0, 1.0)
        r_lp += (0.035 + 0.25 * u * u) * (wn - r_lp)
        riser_noise = r_lp * (u ** 2.6) * 0.34
        r_freq = 164.81 * (2.0 ** (u * 1.45))  # rising harmonic sweep E3 -> ~E4#
        r_ph += TWO_PI * r_freq * dt
        riser_tone = math.sin(r_ph) * (u ** 2.4) * 0.095
        left[i] += riser_noise + riser_tone * 0.94
        right[i] += riser_noise * 0.96 + riser_tone * 1.06

    # Triumphant wordmark lock impact boom + shimmer wash (20.45s)
    imp_start = int(ASSEMBLY_LOCK_SEC * SAMPLE_RATE)
    imp_end = min(NUM_SAMPLES, int((ASSEMBLY_LOCK_SEC + 4.8) * SAMPLE_RATE))
    imp_phase = 0.0
    sh_lp = 0.0
    for i in range(imp_start, imp_end):
        rel = i * dt - ASSEMBLY_LOCK_SEC
        inst_f = 34.0 + 78.0 * math.exp(-rel * 6.2)
        imp_phase += TWO_PI * inst_f * dt
        boom = 0.44 * math.sin(imp_phase) * smoothstep(0.0, 0.01, rel) * math.exp(-rel * 1.05)
        sparkle = (
            0.075 * math.sin(TWO_PI * 659.25 * rel)   # E5
            + 0.062 * math.sin(TWO_PI * 987.77 * rel) # B5
            + 0.048 * math.sin(TWO_PI * 1318.5 * rel) # E6
        ) * smoothstep(0.0, 0.018, rel) * math.exp(-rel * 1.25)
        sh_lp += 0.08 * (rng.uniform(-1.0, 1.0) - sh_lp)
        wash = sh_lp * 0.16 * math.exp(-rel * 1.45)
        left[i] += boom + sparkle * 0.92 + wash
        right[i] += boom + sparkle * 1.08 + wash * 0.92

    # Delicate sparkling harmonic arpeggio on final brand reveal / tagline (21.35s)
    finale_notes = [(0.00, 659.25, -0.35), (0.14, 830.61, 0.15), (0.28, 987.77, -0.15), (0.44, 1318.51, 0.35)]
    for offset, f_note, pan in finale_notes:
        add_stereo_note(left, right, TAGLINE_SEC + offset, 3.0, f_note, 0.056, pan=pan, attack=0.03, decay=1.25, bright=0.18)

    # Normalize & soft-limit safely
    peak = 0.0
    for i in range(NUM_SAMPLES):
        a = abs(left[i])
        b = abs(right[i])
        if a > peak:
            peak = a
        if b > peak:
            peak = b
    gain = 0.85 / peak if peak > 1e-6 else 1.0

    os.makedirs(os.path.dirname(OUT_WAV), exist_ok=True)
    pcm = bytearray(NUM_SAMPLES * 4)
    for i in range(NUM_SAMPLES):
        sl = soft_limit(left[i] * gain)
        sr = soft_limit(right[i] * gain)
        il = int(clamp(sl, -1.0, 1.0) * 32767.0)
        ir = int(clamp(sr, -1.0, 1.0) * 32767.0)
        struct.pack_into("<hh", pcm, i * 4, il, ir)

    with wave.open(OUT_WAV, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm)

    print(f"Wrote raw cinematic score: {OUT_WAV} ({DURATION_SEC:.1f}s, 48kHz stereo, raw peak={peak:.3f})")


if __name__ == "__main__":
    main()
