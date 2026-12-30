#!/usr/bin/env python3
"""
Generates a 26.0-second stereo 48kHz 16-bit PCM cinematic soundtrack WAV
for the PRATIBHA 3D brand intro video. Uses only Python stdlib (no numpy).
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

OUT_PATH = "/tmp/pratibha-intro-audio.wav"

# Timeline cues (seconds) — synced exactly to scene.html
EARTH_REVEAL_SEC = 4.5
LETTER_TIMES = [10.60 + i * 1.02 for i in range(8)]  # P, R, A, T, I, B, H, A
ASSEMBLY_LOCK_SEC = 20.45
TAGLINE_SEC = 21.35
FADE_OUT_START = 24.5

# E minor / lydian-inspired rising crystalline scale for the 8 letters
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
LETTER_PANS = [-0.62, -0.44, -0.26, -0.09, 0.08, 0.25, 0.44, 0.62]


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else (hi if x > hi else x)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def soft_limit(x: float) -> float:
    return math.tanh(x * 0.92) / 0.92


def main():
    rng = random.Random(42)

    # Pre-allocate float buffers (stereo)
    left = [0.0] * NUM_SAMPLES
    right = [0.0] * NUM_SAMPLES

    # Simple 1-pole lowpass state for cosmic atmospheric noise
    lp_l = 0.0
    lp_r = 0.0
    lp2_l = 0.0
    lp2_r = 0.0

    # Ambient drone oscillators (phase accumulators)
    # Deep E1 + B1 + E2 + shimmering B3/F#4/G#4 (resolved in Scene 4)
    p_e1 = p_b1 = p_e2 = p_e2b = 0.0
    p_g2 = p_d3 = p_b3 = p_fs4 = p_gs4 = p_b4 = 0.0

    dt = 1.0 / SAMPLE_RATE

    for i in range(NUM_SAMPLES):
        t = i * dt

        # Global fade-in & fade-out envelope
        master_env = smoothstep(0.0, 1.6, t) * (1.0 - smoothstep(FADE_OUT_START, DURATION_SEC - 0.08, t))

        # Scene intensity curves
        space_pad = smoothstep(0.0, 3.0, t) * (1.0 - 0.25 * smoothstep(23.5, 26.0, t))
        earth_swell = smoothstep(3.8, 6.2, t) * (1.0 - 0.35 * smoothstep(19.5, 24.5, t))
        resolve_env = smoothstep(ASSEMBLY_LOCK_SEC - 0.1, ASSEMBLY_LOCK_SEC + 1.4, t) * (
            1.0 - smoothstep(23.6, 25.9, t)
        )

        # Gentle breathing LFO
        lfo = 0.5 + 0.5 * math.sin(TWO_PI * 0.11 * t)
        pan_lfo = 0.18 * math.sin(TWO_PI * 0.09 * t)

        # Phase updates with subtle analog drift
        p_e1 += TWO_PI * 41.20 * dt
        p_b1 += TWO_PI * 61.74 * dt
        p_e2 += TWO_PI * 82.41 * dt
        p_e2b += TWO_PI * 82.78 * dt
        p_g2 += TWO_PI * 98.00 * dt
        p_d3 += TWO_PI * 146.83 * dt
        p_b3 += TWO_PI * 246.94 * dt
        p_fs4 += TWO_PI * 369.99 * dt
        p_gs4 += TWO_PI * 415.30 * dt
        p_b4 += TWO_PI * 493.88 * dt

        # Deep warm sub drone
        sub = (
            0.22 * math.sin(p_e1)
            + 0.11 * math.sin(p_b1)
            + 0.07 * math.sin(p_e2 + 0.2 * math.sin(p_e1 * 0.5))
        ) * space_pad

        # Evolving minor-9th cosmic pad (shifts smoothly toward warm major-9th resolve on PRATIBHA!)
        pad_minor_l = (
            0.095 * math.sin(p_e2)
            + 0.075 * math.sin(p_g2)
            + 0.060 * math.sin(p_d3 + 0.15)
            + 0.040 * math.sin(p_b3)
        )
        pad_minor_r = (
            0.095 * math.sin(p_e2b + 0.35)
            + 0.075 * math.sin(p_g2 * 1.002 + 0.5)
            + 0.060 * math.sin(p_d3 * 0.998)
            + 0.040 * math.sin(p_b3 * 1.003 + 0.2)
        )
        minor_mix = (0.35 + 0.65 * earth_swell) * (1.0 - 0.85 * resolve_env)

        # Warm shimmering resolving chord (E major 9: E + B + F# + G# + B4)
        res_l = (
            0.12 * math.sin(p_e2)
            + 0.09 * math.sin(p_b3)
            + 0.07 * math.sin(p_fs4)
            + 0.06 * math.sin(p_gs4 + 0.25)
            + 0.035 * math.sin(p_b4)
        ) * resolve_env
        res_r = (
            0.12 * math.sin(p_e2b + 0.2)
            + 0.09 * math.sin(p_b3 * 1.002 + 0.3)
            + 0.07 * math.sin(p_fs4 * 0.998)
            + 0.06 * math.sin(p_gs4 * 1.003 + 0.1)
            + 0.035 * math.sin(p_b4 * 0.997 + 0.4)
        ) * resolve_env

        # Filtered pink-ish cosmic air noise for space atmosphere & Earth reveal swell
        wn_l = rng.uniform(-1.0, 1.0)
        wn_r = rng.uniform(-1.0, 1.0)
        alpha = 0.015 + 0.05 * earth_swell * (0.6 + 0.4 * lfo)
        lp_l += alpha * (wn_l - lp_l)
        lp_r += alpha * (wn_r - lp_r)
        lp2_l += alpha * (lp_l - lp2_l)
        lp2_r += alpha * (lp_r - lp2_r)

        air_gain = 0.18 * (0.28 + 0.72 * earth_swell)
        # Rising whoosh leading into Earth reveal (3.2 -> 5.1s)
        if 2.8 <= t <= 5.8:
            wt = (t - 2.8) / 3.0
            whoosh = math.sin(math.pi * wt) ** 2
            air_gain += 0.26 * whoosh

        # Stereo pan blend on pad
        l_mix = (sub + pad_minor_l * minor_mix + res_l + lp2_l * air_gain) * (1.0 - pan_lfo * 0.3)
        r_mix = (sub + pad_minor_r * minor_mix + res_r + lp2_r * air_gain) * (1.0 + pan_lfo * 0.3)

        left[i] = l_mix * master_env
        right[i] = r_mix * master_env

    # Helper to add stereo metallic-crystalline chime + soft air sweep for each letter
    for idx, t0 in enumerate(LETTER_TIMES):
        freq = LETTER_FREQS[idx]
        pan = LETTER_PANS[idx]
        g_l = math.cos((pan + 1.0) * math.pi * 0.25)
        g_r = math.sin((pan + 1.0) * math.pi * 0.25)

        start = int((t0 - 0.18) * SAMPLE_RATE)
        end = min(NUM_SAMPLES, int((t0 + 2.4) * SAMPLE_RATE))
        ph1 = ph2 = ph3 = 0.0
        wlp = 0.0

        for i in range(max(0, start), end):
            rel = i * dt - t0
            if rel < 0.0:
                # Subtle short pre-whoosh into arrival
                u = (rel + 0.18) / 0.18
                w = (u * u) * 0.07
                wn = rng.uniform(-1.0, 1.0)
                wlp += 0.14 * (wn - wlp)
                left[i] += wlp * w * g_l
                right[i] += wlp * w * g_r
            else:
                # Crystalline FM-touched bell tone (pure metallic shimmer)
                attack = smoothstep(0.0, 0.025, rel)
                decay1 = math.exp(-rel * 1.95)
                decay2 = math.exp(-rel * 3.8)
                ph1 += TWO_PI * freq * dt
                ph2 += TWO_PI * (freq * 2.003) * dt
                ph3 += TWO_PI * (freq * 3.0) * dt
                tone = (
                    0.115 * math.sin(ph1 + 0.35 * math.exp(-rel * 6.0) * math.sin(ph2))
                    + 0.042 * math.sin(ph2) * decay2
                    + 0.018 * math.sin(ph3) * math.exp(-rel * 5.2)
                ) * attack * decay1
                left[i] += tone * g_l
                right[i] += tone * g_r

    # Deep cinematic sub-bass impact + metallic shimmer wash at assembly lock
    imp_start = int((ASSEMBLY_LOCK_SEC - 0.65) * SAMPLE_RATE)
    imp_end = min(NUM_SAMPLES, int((ASSEMBLY_LOCK_SEC + 4.4) * SAMPLE_RATE))
    imp_phase = 0.0
    sh_lp = 0.0
    for i in range(max(0, imp_start), imp_end):
        rel = i * dt - ASSEMBLY_LOCK_SEC
        if rel < 0.0:
            # Reverse riser into lock
            u = (rel + 0.65) / 0.65
            wn = rng.uniform(-1.0, 1.0)
            sh_lp += (0.04 + 0.22 * u * u) * (wn - sh_lp)
            riser = (u ** 3) * 0.28
            left[i] += sh_lp * riser
            right[i] += sh_lp * riser * 0.96
        else:
            # Pitch-dropping cinematic boom (108 Hz -> 36 Hz)
            inst_f = 36.0 + 72.0 * math.exp(-rel * 6.5)
            imp_phase += TWO_PI * inst_f * dt
            boom = 0.42 * math.sin(imp_phase) * smoothstep(0.0, 0.012, rel) * math.exp(-rel * 1.15)
            # Crisp harmonic impact shimmer
            sparkle = (
                0.08 * math.sin(TWO_PI * 659.25 * rel)
                + 0.06 * math.sin(TWO_PI * 987.77 * rel)
                + 0.05 * math.sin(TWO_PI * 1318.5 * rel)
            ) * smoothstep(0.0, 0.02, rel) * math.exp(-rel * 1.4)
            # Tail air wash
            wn = rng.uniform(-1.0, 1.0)
            sh_lp += 0.08 * (wn - sh_lp)
            wash = sh_lp * 0.16 * math.exp(-rel * 1.55)
            left[i] += boom + sparkle * 0.92 + wash
            right[i] += boom + sparkle * 1.08 + wash * 0.92

    # Gentle crystalline double-ping as tagline settles
    t_tag_start = int(TAGLINE_SEC * SAMPLE_RATE)
    t_tag_end = min(NUM_SAMPLES, int((TAGLINE_SEC + 3.2) * SAMPLE_RATE))
    for i in range(max(0, t_tag_start), t_tag_end):
        rel = i * dt - TAGLINE_SEC
        env = smoothstep(0.0, 0.04, rel) * math.exp(-rel * 1.2)
        glint = (
            0.052 * math.sin(TWO_PI * 830.61 * rel)   # G#5
            + 0.044 * math.sin(TWO_PI * 987.77 * rel) # B5
            + 0.028 * math.sin(TWO_PI * 1318.51 * rel) # E6
        ) * env
        left[i] += glint * 0.85
        right[i] += glint * 1.0

    # Normalize & soft-limit to -1.5 dBFS peak
    peak = 0.0
    for i in range(NUM_SAMPLES):
        a = abs(left[i])
        b = abs(right[i])
        if a > peak:
            peak = a
        if b > peak:
            peak = b
    target_peak = 0.84
    gain = target_peak / peak if peak > 1e-6 else 1.0

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    pcm = bytearray(NUM_SAMPLES * 4)
    for i in range(NUM_SAMPLES):
        sl = soft_limit(left[i] * gain)
        sr = soft_limit(right[i] * gain)
        il = int(clamp(sl, -1.0, 1.0) * 32767.0)
        ir = int(clamp(sr, -1.0, 1.0) * 32767.0)
        struct.pack_into("<hh", pcm, i * 4, il, ir)

    with wave.open(OUT_PATH, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm)

    print(f"Wrote soundtrack: {OUT_PATH} ({DURATION_SEC:.1f}s, 48kHz stereo, raw peak={peak:.3f})")


if __name__ == "__main__":
    main()
